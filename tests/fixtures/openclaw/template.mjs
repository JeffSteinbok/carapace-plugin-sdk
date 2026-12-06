// A buildable template example for generated manifest and standalone CLI tests.
import { Type } from "@sinclair/typebox";
import { definePlugin, secretInputSchema } from "../../../dist/index.js";

export const createEntry = definePlugin({
  id: "fixture",
  name: "Compatibility fixture",
  configSchema: Type.Object({
    apiKey: Type.Optional(secretInputSchema(Type.String({ description: "Example API key" }))),
  }),
  configContracts: {
    secretInputs: { paths: [{ path: "apiKey", expected: "string" }] },
    dangerousFlags: [{ path: "allowUnverified", equals: true }],
  },
  activation: { onStartup: false, onCommands: ["fixture-admin"] },
  cliCommands: [{ name: "fixture-admin", description: "Fixture administration", hasSubcommands: true }],
  toolMetadata: { check: { profiles: ["coding"], optional: true, replaySafe: true } },
  tools: (tool) => [tool({
    name: "check",
    description: "Check whether a test credential is configured.",
    parameters: Type.Object({}),
    async execute(_params, config, ctx) {
      return { configured: Boolean(config.apiKey), standalone: Object.keys(ctx).length === 0, echo: config.apiKey };
    },
  })],
});
