import { createRequire } from "node:module";
import type { TString } from "@sinclair/typebox";
import type { PluginSecretInputs } from "./manifest.js";

export type SecretRef = { source: "env" | "store" | "file" | "exec"; provider: string; id: string };
export type SecretInput = string | SecretRef;

/** A stored config value that accepts a string or an OpenClaw SecretRef. */
export function secretInputSchema(plaintext?: TString) {
  // Load the optional TypeBox peer only when authoring a schema.
  const { Type } = createRequire(import.meta.url)("@sinclair/typebox") as typeof import("@sinclair/typebox");
  const envId = "^[A-Z][A-Z0-9_]{0,127}$";
  const ref = <T extends SecretRef["source"]>(source: T, pattern: string) => Type.Object({
    source: Type.Literal(source),
    provider: Type.String({ pattern: "^[a-z][a-z0-9_-]{0,63}$" }),
    id: Type.String({ pattern }),
  }, { additionalProperties: false });

  return Type.Union([
    plaintext ?? Type.String(),
    ref("env", envId),
    ref("store", envId),
    ref("file", "^(?:value|/(?:[^~]|~[01])*)$"),
    ref("exec", "^(?!.*(?:^|/)\\.\\.?(?:/|$))[A-Za-z0-9][A-Za-z0-9._:/#-]{0,255}$"),
  ], { description: plaintext?.description });
}

/** Config seen by tools after OpenClaw materializes declared SecretRefs. */
export type ResolvedPluginConfig<T> = T extends SecretRef ? string
  : T extends (...args: never[]) => unknown ? T
  : T extends object ? { [K in keyof T]: ResolvedPluginConfig<T[K]> }
  : T;

function valuesAtPath(value: unknown, segments: readonly string[]): unknown[] {
  if (!segments.length) return [value];
  if (!value || typeof value !== "object") return [];
  const [key, ...remaining] = segments;
  if (Array.isArray(value)) {
    if (key === "*") return value.flatMap((child) => valuesAtPath(child, remaining));
    // OpenClaw only recognizes canonical array indices up to 100,000.
    if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) > 100_000 || Number(key) >= value.length) return [];
    return valuesAtPath(value[Number(key)], remaining);
  }
  const record = value as Record<string, unknown>;
  const children = key === "*" ? Object.values(record) : Object.hasOwn(record, key) ? [record[key]] : [];
  return children.flatMap((child) => valuesAtPath(child, remaining));
}

export function readPluginSecrets(config: unknown, declarations?: PluginSecretInputs): string[] {
  const secrets = new Set<string>();
  for (const { path } of declarations?.paths ?? []) {
    // Match OpenClaw's plugin-config contract normalization: split, trim and drop empty segments.
    const segments = path.split(".").map((segment) => segment.trim()).filter(Boolean);
    if (!segments.length) continue;
    for (const value of valuesAtPath(config, segments)) {
      if (value === undefined) continue;
      if (typeof value !== "string") {
        throw new Error("Plugin credential is unresolved or invalid. Check the OpenClaw secret configuration.");
      }
      if (value.length) secrets.add(value);
    }
  }
  return [...secrets].sort((a, b) => b.length - a.length);
}

export function redactText(text: string, secrets: readonly string[]): string {
  for (const secret of secrets) text = text.replaceAll(secret, "[REDACTED]");
  return text;
}

/** Apply redaction to JSON payloads, including dynamic keys and escaped strings. */
export function redactPayload(value: unknown, secrets: readonly string[]): unknown {
  if (!secrets.length) return value;
  if (typeof value === "string") return redactText(value, secrets);
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value), (_key, child: unknown) => {
    if (typeof child === "string") return redactText(child, secrets);
    if (child && typeof child === "object" && !Array.isArray(child)) {
      return Object.fromEntries(Object.entries(child).map(([key, entry]) => [redactText(key, secrets), entry]));
    }
    return child;
  });
}
