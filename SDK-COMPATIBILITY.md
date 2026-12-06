# OpenClaw compatibility

Carapace tests the published OpenClaw **2026.12.3** package. The development dependency is pinned to that release. Run `npm run build` followed by `npm run test:compat` to compile the fixture against the installed host declarations. The fixture checks direct host API assignment, native tool factories and descriptors, entry normalization, resolved config typing, and both retired subpaths. The integration tests exercise the real entry helper and generated artifacts.

| Date | Surface | SDK decision |
| --- | --- | --- |
| 2026-09-30 | `config-runtime` retired ahead of its October 1 gate | Keep the absent-export assertion. Use focused config contracts, runtime snapshots, or config mutation helpers as appropriate. |
| 2026-11-29 | Strict session-agent alias review | The SDK reads the host's `agentId` and `sessionKey`. Check the host's migration notes before adding session aliases. |
| 2026-11-30 | Credential-prompt string argument review | The SDK uses manifest secret declarations and resolved `api.pluginConfig`. Check the supported prompt contract before adding prompts. |
| 2026-12-01 | Public plugin-config demotion review | `plugin-config-runtime` still resolves on the tested host. Keep `plugin-entry` and `api.pluginConfig` as Carapace's entry and plugin-settings boundary. |
| 2026-12-02 | `reply-session-init-runtime` absent by 2026.12.1 | Keep the absent-export assertion. |
| 2026-12-31 | Final compatibility day for the legacy synchronous SQLite-backed APIs | Carapace has no dependency on those APIs. Use the documented async/V2 replacements for new work. Recheck the pin and fixture on the first January 2027 stable. |

The November and December 1 dates were conditional reviews. The December 31 date is the SQLite compatibility deadline. Use the host-provided config snapshot for a factory's root settings and `getRuntimeConfig()` when the latest runtime-wide snapshot is needed.

[OpenClaw removal timeline](https://github.com/openclaw/openclaw/blob/v2026.12.3/docs/plugins/sdk-migration/removal-timeline.md) · [November review dates](https://github.com/openclaw/openclaw/blob/v2026.11.13/CHANGELOG/2026.11.13.md#upcoming-deprecations) · [SQLite async migration](https://github.com/openclaw/openclaw/blob/v2026.12.3/docs/plugins/sdk-migration/sqlite-async.md)
