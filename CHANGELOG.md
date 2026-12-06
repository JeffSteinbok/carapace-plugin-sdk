# Changelog

## 3.4.0 (unreleased)

- Normalize descriptions and JSON Schema at the OpenClaw adapter boundary. Type tool registrations and options against the host contract, and verify them against OpenClaw 2026.12.3 in CI.
- Add `secretInputSchema()` and typed manifest secret declarations. Tools receive resolved strings and the standalone CLI continues to read environment variables. The wrapper rejects unresolved values and redacts declared credential values from results, progress, and the scoped logger.
- Emit typed capability, tool availability, CLI command, dangerous-config, and activation metadata. Tool ownership still comes from the tool definitions.
- Pass the host cancellation signal and progress callback through the tool context.

Raw registration wrappers can use `PluginToolRegistration` and `PluginToolOptions`, or infer both from `PluginApi["registerTool"]`.
