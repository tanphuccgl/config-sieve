"use strict";
const { parseTree, printParseErrorCode } = require("jsonc-parser");
const MAX_BYTES = 2 * 1024 * 1024;
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const sensitive =
  /password|passwd|passphrase|secret|token|authorization|apikey|privatekey|cookie|connectionstring/;
const pointer = (path, key) =>
  path + "/" + String(key).replace(/~/g, "~0").replace(/\//g, "~1");
function redactJson(text, options = {}) {
  if (Buffer.byteLength(text, "utf8") > MAX_BYTES)
    throw Error("Use at most 2 MB of JSON per preview.");
  const errors = [],
    tree = parseTree(text, errors, {
      allowTrailingComma: false,
      disallowComments: true,
    });
  if (errors.length || !tree)
    throw Error(
      "Use valid JSON without comments or trailing commas. " +
        (errors[0] ? printParseErrorCode(errors[0].error) : ""),
    );
  function duplicates(node, path = "", depth = 0) {
    if (depth > 150)
      throw Error("JSON nesting exceeds the supported 150 levels.");
    if (node.type === "object") {
      const keys = new Set();
      for (const property of node.children || []) {
        const key = property.children[0].value;
        if (keys.has(key))
          throw Error(
            "Duplicate JSON key at " +
              pointer(path, key) +
              ". Resolve duplicate keys before making a redacted copy.",
          );
        keys.add(key);
        duplicates(property.children[1], pointer(path, key), depth + 1);
      }
    } else if (node.type === "array")
      for (const [i, child] of (node.children || []).entries())
        duplicates(child, pointer(path, i), depth + 1);
  }
  duplicates(tree);
  const extras = new Set(
      (options.additionalKeys || []).map(normalize).filter(Boolean),
    ),
    redactions = [];
  function render(node, path = "", level = 0) {
    const pad = "  ".repeat(level),
      inner = pad + "  ";
    if (node.type === "object") {
      const properties = [...(node.children || [])];
      if (options.sortKeys)
        properties.sort((a, b) =>
          a.children[0].value < b.children[0].value
            ? -1
            : a.children[0].value > b.children[0].value
              ? 1
              : 0,
        );
      const rows = properties.map((property) => {
        const key = property.children[0].value,
          at = pointer(path, key),
          normalized = normalize(key);
        let value;
        if (sensitive.test(normalized) || extras.has(normalized)) {
          value = '"[REDACTED]"';
          redactions.push({
            path: at,
            reason: extras.has(normalized)
              ? "additional key"
              : "sensitive key name",
          });
        } else value = render(property.children[1], at, level + 1);
        return inner + JSON.stringify(key) + ": " + value;
      });
      return rows.length ? "{\n" + rows.join(",\n") + "\n" + pad + "}" : "{}";
    }
    if (node.type === "array") {
      const rows = (node.children || []).map(
        (child, i) => inner + render(child, pointer(path, i), level + 1),
      );
      return rows.length ? "[\n" + rows.join(",\n") + "\n" + pad + "]" : "[]";
    }
    return text.slice(node.offset, node.offset + node.length);
  }
  return { output: render(tree) + "\n", redactions };
}
module.exports = { redactJson, MAX_BYTES };
