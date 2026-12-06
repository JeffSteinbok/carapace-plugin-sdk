/** Static ownership declarations read by OpenClaw before loading the plugin. */
export interface PluginContracts {
  tools?: string[];
  agentToolResultMiddleware?: string[];
  trustedToolPolicies?: string[];
  externalAuthProviders?: string[];
  decisionProviders?: string[];
  embeddingProviders?: string[];
  speechProviders?: string[];
  realtimeTranscriptionProviders?: string[];
  realtimeVoiceProviders?: string[];
  mediaUnderstandingProviders?: string[];
  transcriptSourceProviders?: string[];
  documentExtractors?: string[];
  imageGenerationProviders?: string[];
  videoGenerationProviders?: string[];
  musicGenerationProviders?: string[];
  webContentExtractors?: string[];
  webFetchProviders?: string[];
  webSearchProviders?: string[];
  workerProviders?: string[];
  workerProfileSuggestions?: string[];
  storageProviders?: string[];
  usageProviders?: string[];
  migrationProviders?: string[];
  codeModeExecutors?: string[];
  gatewayMethodDispatch?: "authenticated-request"[];
  commandRuntimeCapabilities?: string[];
  sessionScheduledTurns?: string[];
  subagentProfiles?: string[];
  repositoryIntegrations?: string[];
  conversationAccess?: "read"[];
}

export interface PluginActivation {
  onStartup?: boolean;
  onProviders?: string[];
  onAgentHarnesses?: string[];
  onCommands?: string[];
  onChannels?: string[];
  onRoutes?: string[];
  onConfigPaths?: string[];
  onCapabilities?: ("provider" | "channel" | "tool" | "hook")[];
}

export interface PluginToolMetadata {
  profiles?: ("minimal" | "coding" | "messaging" | "full")[];
  optional?: boolean;
  replaySafe?: boolean;
  sideEffecting?: boolean;
  aliases?: string[];
  authProviders?: string[];
  authSignals?: {
    provider: string;
    providerBaseUrl?: { defaultBaseUrl: string; allowedBaseUrls: string[] };
  }[];
  configSignals?: {
    rootPath: string;
    overlayPath?: string;
    overlayMapPath?: string;
    required?: string[];
    requiredAny?: string[];
    mode?: { path?: string; default?: string; allowed?: string[]; disallowed?: string[] };
  }[];
}

export interface PluginSecretInputs {
  bundledDefaultEnabled?: boolean;
  paths: {
    /** Dot-separated, plugin-config-relative path. Use * for array or record entries. */
    path: string;
    expected?: "string";
    ownerKind?: "capability" | "route";
  }[];
}

export interface PluginManifestMetadata {
  activation?: PluginActivation;
  configContracts?: {
    secretInputs?: PluginSecretInputs;
    dangerousFlags?: { path: string; equals: string | number | boolean | null }[];
    compatibilityMigrationPaths?: string[];
    compatibilityRuntimePaths?: string[];
  };
  toolMetadata?: Record<string, PluginToolMetadata>;
  cliCommands?: { name: string; description: string; hasSubcommands: boolean }[];
}
