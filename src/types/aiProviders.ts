export type AiProviderId =
  | "gemini"
  | "groq"
  | "grok"
  | "openrouter"
  | "ollama"
  | "custom_openai";

export type PricingTier = "free" | "paid" | "local" | "unknown";

export type RoutingMode = "free_only" | "local_only" | "paid_enabled";

export type SelectionMode = "manual" | "auto";

export interface ModelCatalogEntry {
  id: string;
  label: string;
  providerId: AiProviderId;
  providerLabel: string;
  pricingTier: PricingTier;
  contextWindow: number;
  supportsTools: boolean;
  supportsVision: boolean;
  available: boolean;
  rateLimitNote: string;
  recommendedFor?: string;
}

export interface CustomOpenAiProviderConfig {
  label: string;
  baseUrl: string;
  modelId: string;
  pricingTier: PricingTier;
  contextWindow: number;
  supportsTools: boolean;
  supportsVision: boolean;
  customHeaders?: Record<string, string>;
  hasApiKey?: boolean;
  maskedApiKey?: string | null;
}

export interface ProviderPolicyState {
  routingMode: RoutingMode;
  selectionMode: SelectionMode;
  paidOptInConfirmed: boolean;
  activeProviderId: AiProviderId;
  activeModelId: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
  openrouterModel: string;
  grokModel: string;
  customOpenAi: CustomOpenAiProviderConfig;
}

export interface ProviderConnectionStatus {
  id: AiProviderId;
  label: string;
  kind: "cloud_free" | "cloud_paid" | "local" | "custom";
  defaultPricingTier: PricingTier;
  configured: boolean;
  reachable: boolean;
  allowedByPolicy: boolean;
  policyReason?: string;
  maskedKey?: string | null;
  source?: string;
  modelCount: number;
  error?: string;
}

export interface SystemResourceProfile {
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  totalRamGb: number;
  freeRamGb: number;
  recommendedTier: "lightweight_1b_3b" | "standard_7b_8b" | "advanced_14b_32b";
  recommendedSummary: string;
  recommendedModels: Array<{
    modelId: string;
    sizeClass: string;
    minRamGb: number;
    note: string;
  }>;
}

export interface ProviderCatalogResponse {
  policy: ProviderPolicyState;
  providers: ProviderConnectionStatus[];
  models: ModelCatalogEntry[];
  resources: SystemResourceProfile;
  ollamaStatus: {
    online: boolean;
    baseUrl: string;
    installedModels: string[];
    error?: string;
  };
}
