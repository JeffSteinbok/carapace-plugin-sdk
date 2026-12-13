# Changelog

## Unreleased

- Publish plugins with npm provenance and OIDC trusted publishing. Callers must grant `id-token: write`. The `npm-token` secret is optional during migration.
- Add an optional `onRegister(config, api)` hook to `definePlugin`. It receives schema-inferred config after tool registration. Async initialization runs in the background and failures log a warning.

## 3.4.0 (unreleased)

- Normalize descriptions and JSON Schema at the OpenClaw adapter boundary. Type SDK-owned tool registrations and options against the host contract, preserve legacy registration wrappers, and verify both against OpenClaw 2026.12.3 in CI.
- Add `secretInputSchema()` and typed manifest secret declarations. Tools receive resolved strings and the standalone CLI continues to read environment variables. The wrapper rejects unresolved values and redacts declared credential values from results, progress, and the scoped logger.
- Emit typed capability, tool availability, CLI command, dangerous-config, and activation metadata. Tool ownership still comes from the tool definitions.
- Pass the host cancellation signal and progress callback through the tool context.

Raw registration wrappers can optionally use `PluginToolRegistration` and `PluginToolOptions`, for host-typed forwarding.
