"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { redactJson, MAX_BYTES } = require("./core");
test("nested arrays and secret objects are redacted without values in audit", () => {
  const original = JSON.stringify({
    name: "demo",
    api_key: "sensitive-value",
    users: [{ password: "hidden", count: 2 }],
    clientSecret: { entire: "object" },
    ok: true,
  });
  const r = redactJson(original),
    v = JSON.parse(r.output);
  assert.equal(v.api_key, "[REDACTED]");
  assert.equal(v.users[0].password, "[REDACTED]");
  assert.equal(v.users[0].count, 2);
  assert.equal(v.clientSecret, "[REDACTED]");
  assert.equal(v.ok, true);
  assert(!JSON.stringify(r).includes("sensitive-value"));
  assert.equal(r.redactions.length, 3);
  assert.equal(JSON.parse(original).api_key, "sensitive-value");
});
test("duplicate keys rejected even when nested or escaped", () => {
  for (const s of ['{"a":1,"a":2}', '{"nested":[{"x":1,"\\u0078":2}]}'])
    assert.throws(() => redactJson(s), /Duplicate JSON key/);
});
test("JSON pointer escaping and additional keys", () => {
  const r = redactJson('{"a/b~":{"My-Cred":"private"},"z":null}', {
    additionalKeys: ["my_cred"],
  });
  assert.equal(r.redactions[0].path, "/a~1b~0/My-Cred");
  assert.equal(JSON.parse(r.output).z, null);
});
test("prototype property preserved as own data", () => {
  const r = JSON.parse(
    redactJson('{"__proto__":{"safe":1},"constructor":2}').output,
  );
  assert(Object.hasOwn(r, "__proto__"));
  assert.equal(r.__proto__.safe, 1);
  assert.equal({}.safe, undefined);
});
test("invalid and oversized input rejected; primitives supported", () => {
  for (const s of ["", '{"x":}', '{"x":1,}', '{/*comment*/"x":1}'])
    assert.throws(() => redactJson(s));
  assert.throws(() => redactJson(" ".repeat(MAX_BYTES + 1)), /2 MB/);
  assert.equal(redactJson("42").output, "42\n");
});

test("numeric lexemes and escaped text preserved exactly", () => {
  const r = redactJson(
    '{"large":12345678901234567890,"exponent":1e500,"small":0.12345678901234567890,"password":"hide"}',
  );
  assert(r.output.includes("12345678901234567890"));
  assert(r.output.includes("1e500"));
  assert(r.output.includes("0.12345678901234567890"));
  assert(!r.output.includes("hide"));
});
