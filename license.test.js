"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { License } = require("./license.js"),
  config = require("./billing-config.json");
function context() {
  const values = new Map(),
    secrets = new Map();
  return {
    globalState: {
      get: (k) => values.get(k),
      update: async (k, v) => values.set(k, v),
    },
    secrets: {
      get: async (k) => secrets.get(k),
      store: async (k, v) => secrets.set(k, v),
      delete: async (k) => secrets.delete(k),
    },
  };
}
test("foreign product and expired licenses rejected", () => {
  const l = new License(context()),
    base = {
      status: "granted",
      organization_id: config.organizationId,
      benefit_id: config.benefitId,
      expires_at: null,
    };
  assert.equal(l.check(base), base);
  assert.throws(() => l.check({ ...base, benefit_id: "another-product" }));
  assert.throws(() => l.check({ ...base, status: "revoked" }));
  assert.throws(() => l.check({ ...base, expires_at: "2000-01-01T00:00:00Z" }));
});
test("expired cache does not grant Pro on connection failure", async () => {
  const c = context();
  await c.secrets.store("configSieve.licenseKey", "fixture-only");
  await c.globalState.update("configSieve.entitlement", {
    activationId: "fixture",
    verifiedAt: Date.now() - 13 * 3600000,
  });
  const l = new License(c);
  l.request = async () => {
    throw Error("offline");
  };
  assert.equal(await l.isPro(), false);
});
test("fresh valid cache permits offline use without network", async () => {
  const c = context();
  await c.secrets.store("configSieve.licenseKey", "fixture-only");
  await c.globalState.update("configSieve.entitlement", {
    activationId: "fixture",
    verifiedAt: Date.now(),
  });
  const l = new License(c);
  l.request = () => {
    throw Error("Network should not be called");
  };
  assert.equal(await l.isPro(), true);
});
test(
  "live Polar activation, refresh and deactivation",
  { skip: !process.env.CONFIG_SIEVE_LIVE_TEST },
  async () => {
    const fs = require("node:fs"),
      s = JSON.parse(fs.readFileSync(".private/polar-state.json")),
      c = context(),
      l = new License(c);
    try {
      await l.activate(s.reviewKey);
      assert.equal(await l.isPro(), true);
      const st = c.globalState.get("configSieve.entitlement");
      assert.ok(st.activationId);
      assert.ok(
        (await c.secrets.get("configSieve.licenseKey")) === s.reviewKey,
      );
      await c.globalState.update("configSieve.entitlement", {
        ...st,
        verifiedAt: 0,
      });
      assert.equal(await l.isPro(), true);
    } finally {
      await l.deactivate();
    }
    assert.equal(await l.isPro(), false);
  },
);
