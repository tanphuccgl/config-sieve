"use strict";
const vscode = require("vscode"),
  { redactJson } = require("./core"),
  { License } = require("./license.js"),
  billing = require("./billing-config.json");
function activate(context) {
  const license = new License(context);
  let lastAudit = null;
  function options() {
    const c = vscode.workspace.getConfiguration("configSieve");
    return {
      additionalKeys: (c.get("additionalKeys", []) || []).filter(
        (k) => typeof k === "string",
      ),
      sortKeys: c.get("sortKeys", false),
    };
  }
  async function plans() {
    const items = [
      {
        label: "$1.99 / week",
        description: "Auto-renews until canceled",
        plan: "week",
      },
      {
        label: "$9.99 / year",
        description: "Auto-renews until canceled",
        plan: "year",
      },
      {
        label: "$19.99 lifetime",
        description: "One-time purchase",
        plan: "lifetime",
      },
      { label: "Activate an existing license", plan: "activate" },
    ];
    const item = await vscode.window.showQuickPick(items, {
      title:
        "Optional Config Sieve Pro: audit reports + 10 presets. Core redaction stays free.",
      placeHolder:
        "USD; tax may apply. Up to 3 installations. Purchases handled by Polar.",
    });
    if (!item) return;
    if (item.plan === "activate") return activatePro();
    await vscode.env.openExternal(
      vscode.Uri.parse(billing.plans[item.plan].url),
    );
  }
  async function requirePro() {
    if (await license.isPro()) return true;
    const choice = await vscode.window.showInformationMessage(
      "This optional feature needs Config Sieve Pro. JSON redaction and additional key settings are free.",
      "View plans",
      "Activate license",
    );
    if (choice === "View plans") await plans();
    else if (choice === "Activate license") await activatePro();
    return false;
  }
  async function preview() {
    const editor = vscode.window.activeTextEditor;
    if (!editor)
      throw Error("Open a JSON document or select valid JSON first.");
    const source = editor.document.getText(
        editor.selection.isEmpty ? undefined : editor.selection,
      ),
      result = redactJson(source, options());
    lastAudit = {
      createdAt: new Date().toISOString(),
      scope: editor.selection.isEmpty ? "document" : "selection",
      redactions: result.redactions,
    };
    const doc = await vscode.workspace.openTextDocument({
      language: "json",
      content: result.output,
    });
    await vscode.window.showTextDocument(doc, {
      preview: false,
      preserveFocus: false,
      viewColumn: vscode.ViewColumn.Beside,
    });
    vscode.window.showInformationMessage(
      "Config Sieve: " +
        result.redactions.length +
        " field(s) redacted in a NEW document. Original unchanged. Key-name matching cannot guarantee every secret is removed; review before sharing.",
    );
    return { document: doc.uri.toString(), count: result.redactions.length };
  }
  async function activatePro() {
    const consent = await vscode.window.showWarningMessage(
      "Activate optional Pro? Your license key, activation ID and random installation label will be sent to api.polar.sh. JSON content is never sent. The key is stored using VS Code SecretStorage; successful validation is cached for up to 12 hours.",
      { modal: true },
      "Agree and activate",
    );
    if (consent !== "Agree and activate") return;
    const key = await vscode.window.showInputBox({
      title: "Config Sieve Pro license",
      prompt:
        "Paste your Polar license key. Each key supports up to 3 installations.",
      password: true,
      ignoreFocusOut: true,
      validateInput: (v) =>
        v.trim().length < 6 ? "Enter a license key" : undefined,
    });
    if (!key) return;
    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: "Activating Config Sieve Pro",
      },
      () => license.activate(key.trim()),
    );
    vscode.window.showInformationMessage("Config Sieve Pro activated.");
  }
  async function audit() {
    if (!(await requirePro())) return;
    if (!lastAudit) throw Error("Preview redacted JSON first.");
    const doc = await vscode.workspace.openTextDocument({
      language: "json",
      content:
        JSON.stringify(
          {
            tool: "Config Sieve",
            ...lastAudit,
            notice:
              "Property paths and reasons only; no source values. Property names may themselves contain sensitive information.",
          },
          null,
          2,
        ) + "\n",
    });
    await vscode.window.showTextDocument(doc, {
      preview: false,
      preserveFocus: false,
      viewColumn: vscode.ViewColumn.Beside,
    });
    return doc.uri.toString();
  }
  async function savePreset() {
    if (!(await requirePro())) return;
    const presets = context.globalState.get("configSieve.presets", []),
      name = await vscode.window.showInputBox({
        title: "Save current redaction settings as a preset",
        prompt:
          "Up to 10 presets; a matching name replaces the existing preset.",
        validateInput: (v) =>
          !v.trim() || v.length > 60 ? "Use 1–60 characters" : undefined,
      });
    if (!name) return;
    const next = presets.filter((p) => p.name !== name.trim());
    if (next.length >= 10)
      throw Error(
        "Ten presets already saved. Reuse an existing name to replace it.",
      );
    next.push({ name: name.trim(), ...options() });
    await context.globalState.update("configSieve.presets", next);
    vscode.window.showInformationMessage("Redaction preset saved locally.");
  }
  async function usePreset() {
    if (!(await requirePro())) return;
    const presets = context.globalState.get("configSieve.presets", []);
    if (!presets.length) throw Error("Save a preset first.");
    const pick = await vscode.window.showQuickPick(
      presets.map((p) => ({ label: p.name, preset: p })),
      { title: "Apply a saved key preset to your user settings" },
    );
    if (!pick) return;
    const c = vscode.workspace.getConfiguration("configSieve");
    await c.update(
      "additionalKeys",
      pick.preset.additionalKeys,
      vscode.ConfigurationTarget.Global,
    );
    await c.update(
      "sortKeys",
      pick.preset.sortKeys,
      vscode.ConfigurationTarget.Global,
    );
    vscode.window.showInformationMessage(
      "Preset applied. Run Preview Redacted JSON to make a new copy.",
    );
  }
  const commands = {
    preview,
    audit,
    savePreset,
    usePreset,
    activatePro,
    plans,
    deactivatePro: async () => {
      await license.deactivate();
      vscode.window.showInformationMessage(
        "License deactivated and removed from this installation.",
      );
    },
  };
  for (const [name, fn] of Object.entries(commands))
    context.subscriptions.push(
      vscode.commands.registerCommand("configSieve." + name, async () => {
        try {
          return await fn();
        } catch (e) {
          vscode.window.showErrorMessage("Config Sieve: " + e.message);
          return { error: e.message };
        }
      }),
    );
  return { version: "1.0.0" };
}
module.exports = { activate };
