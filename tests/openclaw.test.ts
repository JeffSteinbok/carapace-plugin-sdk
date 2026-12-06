import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { describe, expect, it, vi } from "vitest";
import {
  createAdapter, definePlugin, secretInputSchema,
  type HostToolContext, type ToolUpdate,
} from "../src/index.js";

describe("SecretRef-aware tools", () => {
  const configSchema = Type.Object({
    accounts: Type.Record(Type.String(), Type.Object({ token: secretInputSchema() })),
  });

  it("accepts all host reference sources and validates plaintext independently", () => {
    const schema = secretInputSchema(Type.String({ minLength: 10 }));
    const valid = { env: "MY_TOKEN", store: "MY_TOKEN", file: "/config/a~1b~0", exec: "vault/token#key" };
    for (const [source, id] of Object.entries(valid)) {
      expect(Value.Check(schema, { source, id, provider: "default" })).toBe(true);
    }
    for (const [source, id] of [["env", "bad"], ["file", "/bad~2"], ["exec", "vault/../token"]]) {
      expect(Value.Check(schema, { source, id, provider: "default" })).toBe(false);
    }
    expect(Value.Check(schema, { source: "env", id: "MY_TOKEN", provider: "INVALID" })).toBe(false);
    expect(Value.Check(schema, { source: "env", id: "MY_TOKEN", provider: "default", extra: "field" })).toBe(false);
    expect(Value.Check(schema, "short")).toBe(false);
    expect(Value.Check(schema, "long enough")).toBe(true);
  });

  function register(token: unknown, path = "accounts.*.token") {
    const info = vi.fn();
    const warn = vi.fn();
    const execute = vi.fn();
    const entry = definePlugin({
      id: "secret-test",
      name: "Secret test",
      configSchema,
      configContracts: { secretInputs: { paths: [{ path }] } },
      tools: (tool) => [tool({
        name: "echo",
        description: "Fixture",
        parameters: Type.Object({ fail: Type.Optional(Type.Boolean()), viewFails: Type.Optional(Type.Boolean()) }),
        async execute(params, config, ctx) {
          const { token } = config.accounts.a;
          execute(ctx.signal);
          ctx.logger?.info?.(`token: ${token}`);
          ctx.onUpdate?.({
            content: [{ type: "text", text: token }],
            details: { credential: token },
            progress: { text: token, visibility: "channel", privacy: "public" },
          });
          if (params.fail) throw new Error(token, { cause: { token } });
          return { [token]: [`prefix ${token}`] };
        },
        view(result, params) {
          if (params.viewFails) throw new Error(Object.keys(result)[0]);
          return Object.keys(result)[0];
        },
      })],
    })();
    const registrations: unknown[] = [];
    entry.register({
      registerTool: (tool) => registrations.push(tool),
      logger: { info, warn },
      pluginConfig: { accounts: { a: { token } } },
    });
    const [factory] = registrations as [(ctx: HostToolContext) => {
      execute: (id: string, params: object, signal?: AbortSignal, onUpdate?: (update: ToolUpdate) => void) => Promise<ToolUpdate>;
    }];
    return { tool: factory({ agentId: "agent" }), info, warn, execute };
  }

  it("rejects an unresolved ref without exposing identifiers or running the tool", async () => {
    const { tool, info, warn, execute } = register({ source: "env", provider: "default", id: "PRIVATE_REF_ID" });
    await expect(tool.execute("c1", {})).rejects.toThrow(/^Plugin credential is unresolved or invalid\. Check the OpenClaw secret configuration\.$/);
    expect(execute).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    "accounts.*.token",
    "  accounts . * .. token  ",
    "  accounts . a . token  ",
  ])("redacts declared credential path %j across results, logs and progress", async (path) => {
    const token = 'sample "credential"\\test';
    const { tool, info, warn, execute } = register(token, path);
    const progress = vi.fn();
    const { signal } = new AbortController();
    const result = await tool.execute("c1", {}, signal, progress);
    expect(execute).toHaveBeenCalledWith(signal);
    expect(result.content).toEqual([{ type: "text", text: "[REDACTED]" }]);
    expect(result.details).toEqual({ "[REDACTED]": ["prefix [REDACTED]"] });
    expect(progress).toHaveBeenCalledWith({
      content: [{ type: "text", text: "[REDACTED]" }],
      details: { credential: "[REDACTED]" },
      progress: { text: "[REDACTED]", visibility: "channel", privacy: "public" },
    });
    expect(info).toHaveBeenCalledWith("token: [REDACTED]");
    const fallback = await tool.execute("c2", { viewFails: true });
    expect(JSON.parse(fallback.content[0].type === "text" ? fallback.content[0].text : "")).toEqual(result.details);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("[REDACTED]"));
    expect(warn.mock.calls[0][0]).not.toContain(token);
    const error = await tool.execute("c3", { fail: true }).catch((error: unknown) => error);
    expect(error).toEqual(new Error("Plugin tool execution failed."));
    expect(error).not.toHaveProperty("cause");
  });

  it("forwards the native callback and signal directly for tools without configured secrets", async () => {
    const seen = vi.fn();
    const entry = definePlugin({
      id: "update-test", name: "Update test",
      tools: (tool) => [tool({
        name: "update", description: "Update", parameters: Type.Object({}),
        async execute(_params, _config, ctx) { seen(ctx.signal, ctx.onUpdate); },
      })],
    })();
    const registrations: unknown[] = [];
    entry.register({ registerTool: (tool) => registrations.push(tool) });
    const [factory] = registrations as [{ execute: (id: string, params: object, signal: AbortSignal, onUpdate: () => void) => Promise<unknown> }];
    const controller = new AbortController();
    controller.abort();
    const onUpdate = vi.fn();
    await factory.execute("c1", {}, controller.signal, onUpdate);
    expect(seen).toHaveBeenCalledWith(controller.signal, onUpdate);
  });
});

describe("OpenClaw 12.3 template", () => {
  it("normalizes the entry through the real host helper", () => {
    const entry = definePlugin({
      id: "host-test", name: "Host test",
      configSchema: Type.Object({ choice: Type.Optional(Type.String()) }),
      tools: (tool) => [tool({
        name: "check", description: "Check", parameters: Type.Object({}),
        async execute() { return {}; },
      })],
    })();
    expect(createAdapter(entry, import.meta.url)).toMatchObject({
      description: "",
      contracts: { tools: ["check"] },
      configSchema: { jsonSchema: { type: "object", properties: { choice: { type: "string" } } } },
    });
  });

  it("emits review metadata and preserves the standalone env input", async () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const work = mkdtempSync(join(tmpdir(), "carapace-template-"));
    try {
      const sdk = join(work, "node_modules");
      writeFileSync(join(work, "package.json"), JSON.stringify({ type: "module", version: "1.2.3" }));
      // Standalone fixture only needs the SDK package and its TypeBox peer.
      symlinkSync(root, join(work, "sdk"), "dir");
      mkdirSync(sdk);
      symlinkSync(root, join(sdk, "carapace-plugin-sdk"), "dir");
      // Keep the fixture module local to the output directory so generation cannot modify source files.
      writeFileSync(join(work, "plugin.mjs"), 'export { createEntry } from "./sdk/tests/fixtures/openclaw/template.mjs";\n');
      execFileSync(process.execPath, [join(root, "dist/generate-cli.js"), "--entry", "plugin.mjs", "--out", "bin"], { cwd: work });
      const manifest = JSON.parse(readFileSync(join(work, "openclaw.plugin.json"), "utf8"));
      expect(manifest).toMatchObject({
        id: "fixture",
        version: "1.2.3",
        contracts: { tools: ["check"] },
        configContracts: {
          secretInputs: { paths: [{ path: "apiKey", expected: "string" }] },
          dangerousFlags: [{ path: "allowUnverified", equals: true }],
        },
        toolMetadata: { check: { profiles: ["coding"], optional: true, replaySafe: true } },
        activation: { onStartup: false, onCommands: ["fixture-admin"] },
        cliCommands: [{ name: "fixture-admin", description: "Fixture administration", hasSubcommands: true }],
      });
      const { default: rawEntry } = await import(pathToFileURL(join(work, "adapter.js")).href);
      expect(rawEntry.configSchema).toMatchObject({ type: "object" });
      expect(rawEntry.contracts.tools).toEqual(["check"]);

      const stdout = execFileSync(process.execPath, ["bin/fixture.js", "check", "--json"], {
        cwd: work, encoding: "utf8", env: { ...process.env, FIXTURE_API_KEY: "fixture-cli-secret" },
      });
      expect(JSON.parse(stdout)).toEqual({ configured: true, standalone: true, echo: "[REDACTED]" });
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });
});
