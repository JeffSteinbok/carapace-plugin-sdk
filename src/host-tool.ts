import type { HostToolContext } from "./access.js";

/** Partial result accepted by the host's tool progress callback. */
export interface ToolUpdate {
  content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: string })[];
  details: unknown;
  progress?: { text: string; visibility: "channel"; privacy: "public"; id?: string };
  terminate?: boolean;
}

export type ToolUpdateCallback = (update: ToolUpdate) => void;

/** The portable tool shape accepted by OpenClaw's registerTool. */
export interface PluginTool {
  name: string;
  label: string;
  description: string;
  parameters: object;
  execute(toolCallId: string, params: unknown, signal?: AbortSignal, onUpdate?: ToolUpdateCallback): Promise<ToolUpdate>;
}

type ToolFactoryResult = PluginTool | PluginTool[] | null | undefined;

// OpenClaw invokes factories with a richer context than the SDK inspects.
// Method variance admits native factories alongside SDK factories.
type NativeToolFactory = { create(context: HostToolContext): ToolFactoryResult }["create"];

export type PluginToolRegistration =
  | PluginTool
  | NativeToolFactory
  | { contextVersion: 2; create(context: HostToolContext & { assertInvocationCurrent: () => void }): ToolFactoryResult };

export interface PluginToolOptions {
  name?: string;
  names?: string[];
  optional?: boolean;
  workspaceAccess?: boolean | "execute";
}
