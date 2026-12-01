# Config Sieve

Create a redacted JSON copy for sharing diagnostics or configuration examples. Your original editor document stays unchanged. All JSON processing runs locally.

![Original JSON and redacted copy in VS Code](assets/workspace.png)

## Free features

- Open JSON or select valid JSON, then run **Config Sieve: Preview Redacted JSON** from the Command Palette or JSON editor context menu.
- Redact property names containing password, passwd, passphrase, secret, token, authorization, API key, private key, cookie or connection string, ignoring case and punctuation.
- Arrays and nested objects are supported. A matched property’s entire value becomes `[REDACTED]`.
- Add exact key names using the `configSieve.additionalKeys` setting. Optionally sort object keys with `configSieve.sortKeys`.
- Preview opens a new untitled document beside the original. Save only if you choose to.
- Numeric literals are preserved exactly, including large integers. Duplicate keys, comments, trailing commas and input above 2 MB are rejected instead of silently changing their meaning. Maximum nesting: 150 levels.

Key-name matching can miss secrets in unrecognized fields and can mask innocent fields. **Review every output before sharing.** Property names can contain sensitive information too. This is a sharing aid, not a comprehensive secret scanner. Redacted copies may no longer match the original schema when non-string values are masked.

## Optional Pro

The core redaction workflow and additional-key settings remain free. Pro adds:

- **Open Redaction Audit**: a new local JSON document listing paths and reasons from your last preview, without source values.
- **Save Key Preset / Use Key Preset**: up to 10 local reusable key/sort presets. Loading a preset changes your VS Code user settings; it does not edit your JSON.

Plans: **US$1.99/week**, **US$9.99/year** (automatically renewing until canceled), or **US$19.99 lifetime** (one-time). Taxes may apply. Paid plans have no free trial; payment is due at checkout. A license covers this extension on up to 3 VS Code installations. Purchases are handled by Polar. Run **Config Sieve: View Pro Plans**, then **Activate Pro License** after purchase. You explicitly consent before license information is sent. A successful validation allows up to 12 hours of offline Pro use, unless the license expires sooner.

[Manage purchases / cancel subscriptions](https://polar.sh/levi-extensions/portal). Use **Deactivate Pro License** to release this installation’s slot. Deactivation requires a network connection.

## Privacy and support

No JSON content, files or redaction results are uploaded. No analytics, advertisements or remote executable code. Preview/audit content is in untitled editor documents until you save it. Presets are stored in VS Code extension state. Source text is not kept by the extension; the last preview’s audit paths/reasons remain only in extension memory while running.

Optional licensing sends your license key, activation ID and random installation label to `api.polar.sh`. Keys use VS Code SecretStorage. Entitlement timestamps and activation identifiers use extension state. Checkout/portal pages follow [Polar’s privacy policy](https://polar.sh/legal/privacy). VS Code and your other installed extensions have their own behavior and privacy policies.

Support: tphuc.me@gmail.com.
