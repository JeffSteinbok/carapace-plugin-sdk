// Compiled by tsc against the published OpenClaw 2026.12.3 declarations.
// See SDK-COMPATIBILITY.md for review dates and replacements.
import { Type, type Static } from "@sinclair/typebox";
import type { definePluginEntry, OpenClawPluginApi, OpenClawPluginToolFactory } from "openclaw/plugin-sdk/plugin-entry";
import type {} from "openclaw/plugin-sdk/plugin-config-runtime";
// @ts-expect-error Retired broad config entry point.
import type {} from "openclaw/plugin-sdk/config-runtime";
// @ts-expect-error Removed session initialization entry point.
import type {} from "openclaw/plugin-sdk/reply-session-init-runtime";

import {
  definePlugin,
  normalizePluginEntry,
  secretInputSchema,
  type PluginApi,
  type PluginTool,
} from "../../../dist/index.js";

declare const host: OpenClawPluginApi;
declare const hostEntry: typeof definePluginEntry;
declare const nativeFactory: OpenClawPluginToolFactory;
declare const nativeDescriptor: OpenClawPluginToolFactory<2>;
declare const sdkTool: PluginTool;

const api: PluginApi = host;
api.registerTool(nativeFactory, { name: "native" });
api.registerTool(nativeDescriptor, { name: "native-v2" });
host.registerTool(sdkTool);
// Existing low-level forwarding callbacks can keep an unknown input annotation.
const forward: PluginApi["registerTool"] = (tool: unknown, opts) => api.registerTool(tool, opts);
forward(nativeFactory, { name: "legacy-wrapper" });
// @ts-expect-error Native registration inputs are checked.
host.registerTool(42);

const configSchema = Type.Object({
  token: secretInputSchema(),
  accounts: Type.Record(Type.String(), Type.Object({ token: Type.Optional(secretInputSchema()) })),
});
const stored: Static<typeof configSchema> = {
  token: { source: "env", provider: "default", id: "TEST_TOKEN" },
  accounts: {},
};
void stored;

const createEntry = definePlugin({
  id: "compat",
  name: "OpenClaw compatibility fixture",
  configSchema,
  async onRegister(config, api) {
    const token: string = config.token;
    const nested: string | undefined = config.accounts.main?.token;
    const pluginApi: PluginApi = api;
    void [token, nested, pluginApi];
    // @ts-expect-error Only configSchema fields are available.
    config.unknownField;
  },
  configContracts: { secretInputs: { paths: [{ path: "token" }, { path: "accounts.*.token" }] } },
  tools: (tool) => [tool({
    name: "fixture",
    description: "Compile the authoring and registration boundaries.",
    parameters: Type.Object({ input: Type.String() }),
    async execute({ input }, config, ctx) {
      const topLevel: string = config.token;
      const nested: string | undefined = config.accounts.main?.token;
      ctx.signal?.throwIfAborted();
      ctx.onUpdate?.({ content: [], details: null });
      return { input, configured: Boolean(topLevel || nested) };
    },
  })],
});
createEntry().register(host);
hostEntry(normalizePluginEntry(createEntry()));
