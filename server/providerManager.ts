import fs from "fs";
import net from "net";
import os from "os";
import path from "path";
import { eq } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";
import { db } from "../src/db/index.ts";
import { userSettings } from "../src/db/schema.ts";
import { decryptSecret, encryptSecret, maskApiKey } from "./security.ts";
import { estimateTokens, recordProviderCost } from "./providerCostTracker.ts";
import type {
  AiProviderId,
  CustomOpenAiProviderConfig,
  ModelCatalogEntry,
  PricingTier,
  ProviderCatalogResponse,
  ProviderConnectionStatus,
  ProviderPolicyState,
  RoutingMode,
  SelectionMode,
  SystemResourceProfile,
} from "../src/types/aiProviders.ts";

export interface StoredProviderVault {
  routingMode: RoutingMode;
  selectionMode: SelectionMode;
  paidOptInConfirmed: boolean;
  activeProviderId: AiProviderId;
  activeModelId: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
  openrouterModel: string;
  grokModel: string;
  grokKey?: string;
  openrouterKey?: string;
  customOpenAi: CustomOpenAiProviderConfig & { apiKey?: string };
}

export const DEFAULT_CUSTOM_OPENAI_CONFIG: CustomOpenAiProviderConfig & { apiKey?: string } = {
  label: "Custom OpenAI-Compatible",
  baseUrl: "",
  modelId: "",
  pricingTier: "unknown",
  contextWindow: 32768,
  supportsTools: true,
  supportsVision: false,
  customHeaders: {},
};

export function createDefaultProviderVault(): StoredProviderVault {
  return {
    routingMode: "free_only",
    selectionMode: "manual",
    paidOptInConfirmed: false,
    activeProviderId: "gemini",
    activeModelId: "gemini-3.5-flash-lite",
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434",
    ollamaModel: "llama3.2:3b",
    openrouterModel: "meta-llama/llama-3.3-70b-instruct:free",
    grokModel: "grok-3-mini",
    grokKey: process.env.GROK_API_KEY?.trim() || undefined,
    openrouterKey: process.env.OPENROUTER_API_KEY?.trim() || undefined,
    customOpenAi: { ...DEFAULT_CUSTOM_OPENAI_CONFIG },
  };
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const SERVER_VAULT_FIELD = "__serverProviderVaultEnc";

function getLocalVaultPath(userId?: number | null): string {
  return userId
    ? path.join(DATA_DIR, `.provider-vault-u${userId}.enc`)
    : path.join(DATA_DIR, ".provider-vault-local.enc");
}

function readLocalEncryptedVault(userId?: number | null): Partial<StoredProviderVault> | null {
  try {
    const filePath = getLocalVaultPath(userId);
    if (!fs.existsSync(filePath)) return null;
    const rawEnc = fs.readFileSync(filePath, "utf-8").trim();
    const dec = decryptSecret(rawEnc);
    if (!dec) return null;
    const parsed = JSON.parse(dec) as Partial<StoredProviderVault>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalEncryptedVault(vault: StoredProviderVault, userId?: number | null) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const enc = encryptSecret(JSON.stringify(vault));
    fs.writeFileSync(getLocalVaultPath(userId), enc, { mode: 0o600 });
  } catch {
    // Non-fatal on read-only containers
  }
}

function mergeVault(raw?: Partial<StoredProviderVault> | null): StoredProviderVault {
  const base = createDefaultProviderVault();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
    routingMode:
      raw.routingMode === "local_only" || raw.routingMode === "paid_enabled"
        ? raw.routingMode
        : "free_only",
    selectionMode: raw.selectionMode === "auto" ? "auto" : "manual",
    paidOptInConfirmed: Boolean(raw.paidOptInConfirmed),
    activeProviderId: (
      ["gemini", "groq", "grok", "openrouter", "ollama", "custom_openai"].includes(
        String(raw.activeProviderId)
      )
        ? raw.activeProviderId
        : "gemini"
    ) as AiProviderId,
    ollamaBaseUrl: normalizeOllamaUrl(raw.ollamaBaseUrl || base.ollamaBaseUrl),
    customOpenAi: {
      ...DEFAULT_CUSTOM_OPENAI_CONFIG,
      ...(raw.customOpenAi && typeof raw.customOpenAi === "object" ? raw.customOpenAi : {}),
    },
  };
}

export async function loadProviderVault(
  userId?: number | null,
  isLoopback = false
): Promise<StoredProviderVault> {
  if (userId) {
    try {
      const rows = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1);
      const settingsObj = rows[0]?.settingsJson as Record<string, unknown> | undefined;
      const encBlob = typeof settingsObj?.[SERVER_VAULT_FIELD] === "string"
        ? String(settingsObj[SERVER_VAULT_FIELD])
        : null;
      if (encBlob) {
        const dec = decryptSecret(encBlob);
        if (dec) {
          return mergeVault(JSON.parse(dec) as Partial<StoredProviderVault>);
        }
      }
    } catch {
      // Fall back cleanly to encrypted local vault
    }
    const fallback = readLocalEncryptedVault(userId);
    return mergeVault(fallback);
  }

  if (isLoopback) {
    return mergeVault(readLocalEncryptedVault(null));
  }

  return createDefaultProviderVault();
}

export async function saveProviderVault(
  userId: number | null | undefined,
  isLoopback: boolean,
  updater: (current: StoredProviderVault) => StoredProviderVault
): Promise<StoredProviderVault> {
  if (!userId && !isLoopback) {
    throw Object.assign(new Error("Sign in to save personal AI provider settings."), { statusCode: 401 });
  }
  const current = await loadProviderVault(userId, isLoopback);
  const next = mergeVault(updater(current));

  if (userId) {
    writeLocalEncryptedVault(next, userId);
    try {
      const rows = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1);
      const prevSettings = (rows[0]?.settingsJson || {}) as Record<string, unknown>;
      const mergedSettings = {
        ...prevSettings,
        [SERVER_VAULT_FIELD]: encryptSecret(JSON.stringify(next)),
      };
      await db
        .insert(userSettings)
        .values({
          userId,
          settingsJson: mergedSettings,
          permissionsJson: rows[0]?.permissionsJson || null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: userSettings.userId,
          set: {
            settingsJson: mergedSettings,
            updatedAt: new Date(),
          },
        });
    } catch {
      // Local encrypted mirror remains intact if DB offline
    }
    return next;
  }

  writeLocalEncryptedVault(next, null);
  return next;
}

export function sanitizeVaultToPolicyState(vault: StoredProviderVault): ProviderPolicyState {
  return {
    routingMode: vault.routingMode,
    selectionMode: vault.selectionMode,
    paidOptInConfirmed: vault.paidOptInConfirmed,
    activeProviderId: vault.activeProviderId,
    activeModelId: vault.activeModelId,
    ollamaBaseUrl: vault.ollamaBaseUrl,
    ollamaModel: vault.ollamaModel,
    openrouterModel: vault.openrouterModel,
    grokModel: vault.grokModel,
    customOpenAi: {
      label: vault.customOpenAi.label || "Custom OpenAI-Compatible",
      baseUrl: vault.customOpenAi.baseUrl || "",
      modelId: vault.customOpenAi.modelId || "",
      pricingTier: vault.customOpenAi.pricingTier || "unknown",
      contextWindow: Number(vault.customOpenAi.contextWindow || 32768),
      supportsTools: Boolean(vault.customOpenAi.supportsTools),
      supportsVision: Boolean(vault.customOpenAi.supportsVision),
      customHeaders: vault.customOpenAi.customHeaders || {},
      hasApiKey: Boolean(vault.customOpenAi.apiKey),
      maskedApiKey: vault.customOpenAi.apiKey ? maskApiKey(vault.customOpenAi.apiKey) : null,
    },
  };
}

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  return h === "localhost" || h === "127.0.0.1" || h === "::1";
}

function isBlockedPrivateHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (
    h === "0.0.0.0" ||
    h === "metadata.google.internal" ||
    h.endsWith(".internal") ||
    h.endsWith(".local")
  ) {
    return true;
  }
  if (net.isIPv4(h)) {
    const [a, b] = h.split(".").map(Number);
    if (a === 169 && b === 254) return true;
    if (a === 10 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (net.isIPv6(h) && (h.startsWith("fe80") || h.startsWith("fc") || h.startsWith("fd"))) {
    return true;
  }
  return false;
}

export function normalizeOllamaUrl(raw?: string): string {
  const candidate = (raw || "").trim() || "http://127.0.0.1:11434";
  try {
    const parsed = new URL(candidate);
    if (!isLoopbackHost(parsed.hostname)) {
      return "http://127.0.0.1:11434";
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return "http://127.0.0.1:11434";
  }
}

export function validateCustomProviderUrl(rawUrl: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) {
    return { valid: false, error: "Base URL is required." };
  }
  try {
    const parsed = new URL(trimmed);
    const loopback = isLoopbackHost(parsed.hostname);
    if (parsed.protocol === "http:" && !loopback) {
      return {
        valid: false,
        error: "Remote custom endpoints must use https:// (http:// is allowed only on localhost/127.0.0.1).",
      };
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { valid: false, error: "Only https:// or local http:// URLs are supported." };
    }
    if (!loopback && isBlockedPrivateHost(parsed.hostname)) {
      return { valid: false, error: "Blocked private/metadata network endpoint for SSRF protection." };
    }
    return { valid: true, normalized: trimmed.replace(/\/+$/, "") };
  } catch {
    return { valid: false, error: "Invalid custom endpoint URL format." };
  }
}

export function enforceRoutingPolicy(params: {
  routingMode: RoutingMode;
  paidOptInConfirmed: boolean;
  providerId: AiProviderId;
  pricingTier: PricingTier;
  modelId?: string;
}): { allowed: boolean; reason?: string } {
  const { routingMode, paidOptInConfirmed, providerId, pricingTier, modelId } = params;
  const label = modelId ? `${providerId}/${modelId}` : providerId;

  if (routingMode === "local_only") {
    if (pricingTier === "local") {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `Blocked "${label}": Local-Only mode permits only local Ollama/local endpoints.`,
    };
  }

  if (routingMode === "free_only") {
    if (pricingTier === "free" || pricingTier === "local") {
      return { allowed: true };
    }
    if (pricingTier === "paid") {
      return {
        allowed: false,
        reason: `Blocked paid model "${label}" while Free-Only Safe Mode is active. Enable Paid Mode explicitly in Settings -> AI Providers if you choose to pay for API usage.`,
      };
    }
    return {
      allowed: false,
      reason: `Blocked "${label}" because its pricing tier is unknown under Free-Only Safe Mode. Mark it Free/Local or explicitly enable Paid Mode.`,
    };
  }

  if (routingMode === "paid_enabled") {
    if ((pricingTier === "paid" || pricingTier === "unknown") && !paidOptInConfirmed) {
      return {
        allowed: false,
        reason: `Paid provider "${label}" requires explicit opt-in confirmation in Settings -> AI Providers before sending requests.`,
      };
    }
    return { allowed: true };
  }

  return { allowed: true };
}

export function getSystemResourceProfile(): SystemResourceProfile {
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const cpus = os.cpus();
  const totalRamGb = Number((totalBytes / (1024 ** 3)).toFixed(1));
  const freeRamGb = Number((freeBytes / (1024 ** 3)).toFixed(1));

  let recommendedTier: SystemResourceProfile["recommendedTier"] = "lightweight_1b_3b";
  let recommendedSummary =
    "Under 6 GB RAM detected: choose lightweight 1B–3B quantized local models (q4_K_M) or use Free Cloud APIs.";
  if (totalRamGb >= 16) {
    recommendedTier = "advanced_14b_32b";
    recommendedSummary =
      `${totalRamGb} GB RAM detected: capable of 7B–14B smooth local coding/chat models (and quantized 24B–32B with sufficient swap/VRAM).`;
  } else if (totalRamGb >= 7.5) {
    recommendedTier = "standard_7b_8b";
    recommendedSummary =
      `${totalRamGb} GB RAM detected: ideal for 3B fast models and 7B–8B Q4 quantized Ollama models.`;
  }

  return {
    platform: `${os.type()} ${os.release()}`,
    arch: os.arch(),
    cpuModel: cpus[0]?.model || "CPU",
    cpuCores: cpus.length || 1,
    totalRamGb,
    freeRamGb,
    recommendedTier,
    recommendedSummary,
    recommendedModels: [
      {
        modelId: "llama3.2:3b",
        sizeClass: "3B (Q4 ~2.0 GB)",
        minRamGb: 4,
        note: "Fast daily assistant & voice responses on 4–8 GB RAM laptops.",
      },
      {
        modelId: "qwen2.5-coder:7b",
        sizeClass: "7B (Q4 ~4.7 GB)",
        minRamGb: 8,
        note: "Strong local coding & reasoning for 8–16 GB Kali machines.",
      },
      {
        modelId: "llama3.1:8b",
        sizeClass: "8B (Q4 ~4.9 GB)",
        minRamGb: 8,
        note: "Balanced general reasoning and tool formatting locally.",
      },
      {
        modelId: "qwen2.5:14b",
        sizeClass: "14B (Q4 ~9.0 GB)",
        minRamGb: 16,
        note: "High-accuracy local orchestrator & coding on 16 GB+ systems.",
      },
    ],
  };
}

const STATIC_GROK_MODELS: Omit<ModelCatalogEntry, "available">[] = [
  {
    id: "grok-3-mini",
    label: "Grok 3 Mini (xAI Paid)",
    providerId: "grok",
    providerLabel: "xAI Grok",
    pricingTier: "paid",
    contextWindow: 131072,
    supportsTools: true,
    supportsVision: false,
    rateLimitNote: "xAI API credits required (paid)",
    recommendedFor: "Fast paid reasoning (explicit opt-in only)",
  },
  {
    id: "grok-3",
    label: "Grok 3 (xAI Paid)",
    providerId: "grok",
    providerLabel: "xAI Grok",
    pricingTier: "paid",
    contextWindow: 131072,
    supportsTools: true,
    supportsVision: false,
    rateLimitNote: "xAI API credits required (paid)",
    recommendedFor: "Deep coding & analysis (explicit opt-in only)",
  },
];

const CURATED_OPENROUTER_MODELS: Omit<ModelCatalogEntry, "available">[] = [
  {
    id: "meta-llama/llama-3.3-70b-instruct:free",
    label: "Llama 3.3 70B Instruct (:free)",
    providerId: "openrouter",
    providerLabel: "OpenRouter",
    pricingTier: "free",
    contextWindow: 131072,
    supportsTools: true,
    supportsVision: false,
    rateLimitNote: "OpenRouter Free Tier (RPM capped)",
    recommendedFor: "Free general intelligence & coding",
  },
  {
    id: "qwen/qwen-2.5-coder-32b-instruct:free",
    label: "Qwen 2.5 Coder 32B (:free)",
    providerId: "openrouter",
    providerLabel: "OpenRouter",
    pricingTier: "free",
    contextWindow: 32768,
    supportsTools: true,
    supportsVision: false,
    rateLimitNote: "OpenRouter Free Tier (RPM capped)",
    recommendedFor: "Free coding & debugging",
  },
  {
    id: "google/gemma-3-27b-it:free",
    label: "Gemma 3 27B IT (:free)",
    providerId: "openrouter",
    providerLabel: "OpenRouter",
    pricingTier: "free",
    contextWindow: 96000,
    supportsTools: false,
    supportsVision: true,
    rateLimitNote: "OpenRouter Free Tier",
    recommendedFor: "Free research & multimodal",
  },
  {
    id: "anthropic/claude-3.5-sonnet",
    label: "Claude 3.5 Sonnet (Paid)",
    providerId: "openrouter",
    providerLabel: "OpenRouter",
    pricingTier: "paid",
    contextWindow: 200000,
    supportsTools: true,
    supportsVision: true,
    rateLimitNote: "OpenRouter pay-per-token",
    recommendedFor: "Paid complex engineering (opt-in only)",
  },
];

export async function detectOllamaDaemon(baseUrl: string): Promise<{
  online: boolean;
  baseUrl: string;
  installedModels: string[];
  modelDetails: Array<{ name: string; sizeGb?: number; parameterSize?: string }>;
  error?: string;
}> {
  const cleanUrl = normalizeOllamaUrl(baseUrl);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${cleanUrl}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        online: false,
        baseUrl: cleanUrl,
        installedModels: [],
        modelDetails: [],
        error: `Ollama HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      models?: Array<{
        name?: string;
        size?: number;
        details?: { parameter_size?: string };
      }>;
    };
    const details = (json.models || [])
      .filter((m) => m.name)
      .map((m) => ({
        name: String(m.name),
        sizeGb: m.size ? Number((m.size / (1024 ** 3)).toFixed(2)) : undefined,
        parameterSize: m.details?.parameter_size,
      }));
    return {
      online: true,
      baseUrl: cleanUrl,
      installedModels: details.map((d) => d.name),
      modelDetails: details,
    };
  } catch {
    return {
      online: false,
      baseUrl: cleanUrl,
      installedModels: [],
      modelDetails: [],
      error: `Ollama not running at ${cleanUrl}. Install & run \`ollama serve\` on Kali Linux.`,
    };
  }
}

async function fetchLiveOpenRouterCatalog(openrouterKey?: string): Promise<Omit<ModelCatalogEntry, "available">[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const headers: Record<string, string> = {};
    if (openrouterKey) headers.Authorization = `Bearer ${openrouterKey}`;
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return CURATED_OPENROUTER_MODELS;
    const json = (await res.json()) as {
      data?: Array<{
        id: string;
        name?: string;
        context_length?: number;
        pricing?: { prompt?: string; completion?: string };
        supported_parameters?: string[];
        architecture?: { input_modalities?: string[] };
      }>;
    };
    const rawList = json.data || [];
    if (rawList.length === 0) return CURATED_OPENROUTER_MODELS;

    const freeOnes: Omit<ModelCatalogEntry, "available">[] = [];
    const paidSample: Omit<ModelCatalogEntry, "available">[] = [];

    for (const item of rawList) {
      if (!item.id) continue;
      const pPrompt = Number(item.pricing?.prompt);
      const pComp = Number(item.pricing?.completion);
      const isExplicitFree =
        item.id.endsWith(":free") ||
        (Number.isFinite(pPrompt) && Number.isFinite(pComp) && pPrompt === 0 && pComp === 0);
      const pricingTier: PricingTier = isExplicitFree
        ? "free"
        : Number.isFinite(pPrompt) && pPrompt > 0
          ? "paid"
          : "unknown";
      const entry: Omit<ModelCatalogEntry, "available"> = {
        id: item.id,
        label: item.name || item.id,
        providerId: "openrouter",
        providerLabel: "OpenRouter",
        pricingTier,
        contextWindow: Number(item.context_length || 32768),
        supportsTools: Array.isArray(item.supported_parameters)
          ? item.supported_parameters.includes("tools")
          : item.id.includes("llama") || item.id.includes("qwen") || item.id.includes("claude"),
        supportsVision: Array.isArray(item.architecture?.input_modalities)
          ? item.architecture.input_modalities.includes("image")
          : false,
        rateLimitNote: pricingTier === "free" ? "OpenRouter Free Tier" : "OpenRouter Paid API",
      };
      if (pricingTier === "free") {
        if (freeOnes.length < 18) freeOnes.push(entry);
      } else if (pricingTier === "paid") {
        if (
          /claude-3\.5|gpt-4o|deepseek-r1|gemini-2\.5-pro|mistral-large/i.test(item.id) &&
          paidSample.length < 6
        ) {
          paidSample.push(entry);
        }
      }
    }
    const merged = [...freeOnes, ...paidSample];
    return merged.length > 0 ? merged : CURATED_OPENROUTER_MODELS;
  } catch {
    return CURATED_OPENROUTER_MODELS;
  }
}

export async function buildProviderCatalog(params: {
  vault: StoredProviderVault;
  geminiModels: Array<{ id: string; label: string }>;
  groqModels: Array<{ id: string; label: string }>;
  geminiConfigured: boolean;
  geminiSource: string;
  groqConfigured: boolean;
  groqSource: string;
}): Promise<ProviderCatalogResponse> {
  const { vault, geminiModels, groqModels, geminiConfigured, geminiSource, groqConfigured, groqSource } = params;
  const effectiveOpenRouterKey = vault.openrouterKey || process.env.OPENROUTER_API_KEY?.trim() || "";
  const effectiveGrokKey = vault.grokKey || process.env.GROK_API_KEY?.trim() || "";

  const [ollamaStatus, openRouterModels] = await Promise.all([
    detectOllamaDaemon(vault.ollamaBaseUrl),
    fetchLiveOpenRouterCatalog(effectiveOpenRouterKey || undefined),
  ]);

  const models: ModelCatalogEntry[] = [];

  for (const m of geminiModels) {
    models.push({
      id: m.id,
      label: m.label,
      providerId: "gemini",
      providerLabel: "Google Gemini",
      pricingTier: "free",
      contextWindow: 1000000,
      supportsTools: true,
      supportsVision: true,
      available: geminiConfigured,
      rateLimitNote: "Free AI Studio / API key quota",
      recommendedFor: "Multimodal, Maps/Search grounding, fast tool calling",
    });
  }

  for (const m of groqModels) {
    models.push({
      id: m.id,
      label: m.label,
      providerId: "groq",
      providerLabel: "Groq Cloud",
      pricingTier: "free",
      contextWindow: 131072,
      supportsTools: true,
      supportsVision: false,
      available: groqConfigured,
      rateLimitNote: "Groq Free Developer Tier (TPM/RPM capped)",
      recommendedFor: "Ultra-low-latency text & voice",
    });
  }

  for (const m of openRouterModels) {
    models.push({
      ...m,
      available: Boolean(effectiveOpenRouterKey),
    });
  }

  for (const m of STATIC_GROK_MODELS) {
    models.push({
      ...m,
      available: Boolean(effectiveGrokKey),
    });
  }

  if (ollamaStatus.online && ollamaStatus.modelDetails.length > 0) {
    for (const om of ollamaStatus.modelDetails) {
      models.push({
        id: om.name,
        label: `${om.name}${om.parameterSize ? ` (${om.parameterSize})` : ""}`,
        providerId: "ollama",
        providerLabel: "Ollama (Local)",
        pricingTier: "local",
        contextWindow: 32768,
        supportsTools: /llama3\.[123]|qwen|mistral/i.test(om.name),
        supportsVision: /llava|vision|gemma3/i.test(om.name),
        available: true,
        rateLimitNote: `Local offline (${om.sizeGb ? `${om.sizeGb} GB` : "disk"})`,
        recommendedFor: "100% private offline Kali execution",
      });
    }
  } else {
    models.push({
      id: vault.ollamaModel || "llama3.2:3b",
      label: `${vault.ollamaModel || "llama3.2:3b"} (Local Offline)`,
      providerId: "ollama",
      providerLabel: "Ollama (Local)",
      pricingTier: "local",
      contextWindow: 32768,
      supportsTools: true,
      supportsVision: false,
      available: false,
      rateLimitNote: "Requires local Ollama daemon on 127.0.0.1:11434",
      recommendedFor: "Offline privacy on local machine",
    });
  }

  if (vault.customOpenAi.baseUrl && vault.customOpenAi.modelId) {
    models.push({
      id: vault.customOpenAi.modelId,
      label: `${vault.customOpenAi.label}: ${vault.customOpenAi.modelId}`,
      providerId: "custom_openai",
      providerLabel: vault.customOpenAi.label || "Custom OpenAI",
      pricingTier: vault.customOpenAi.pricingTier || "unknown",
      contextWindow: vault.customOpenAi.contextWindow || 32768,
      supportsTools: Boolean(vault.customOpenAi.supportsTools),
      supportsVision: Boolean(vault.customOpenAi.supportsVision),
      available: true,
      rateLimitNote: "Custom OpenAI-compatible endpoint",
    });
  }

  const checkProvPolicy = (providerId: AiProviderId, defaultTier: PricingTier) =>
    enforceRoutingPolicy({
      routingMode: vault.routingMode,
      paidOptInConfirmed: vault.paidOptInConfirmed,
      providerId,
      pricingTier: defaultTier,
    });

  const geminiPol = checkProvPolicy("gemini", "free");
  const groqPol = checkProvPolicy("groq", "free");
  const orPol = checkProvPolicy("openrouter", "free");
  const grokPol = checkProvPolicy("grok", "paid");
  const ollamaPol = checkProvPolicy("ollama", "local");
  const customPol = checkProvPolicy("custom_openai", vault.customOpenAi.pricingTier || "unknown");

  const providers: ProviderConnectionStatus[] = [
    {
      id: "gemini",
      label: "Google Gemini",
      kind: "cloud_free",
      defaultPricingTier: "free",
      configured: geminiConfigured,
      reachable: geminiConfigured,
      allowedByPolicy: geminiPol.allowed,
      policyReason: geminiPol.reason,
      source: geminiSource,
      modelCount: geminiModels.length,
    },
    {
      id: "groq",
      label: "Groq Cloud",
      kind: "cloud_free",
      defaultPricingTier: "free",
      configured: groqConfigured,
      reachable: groqConfigured,
      allowedByPolicy: groqPol.allowed,
      policyReason: groqPol.reason,
      source: groqSource,
      modelCount: groqModels.length,
    },
    {
      id: "openrouter",
      label: "OpenRouter",
      kind: "cloud_free",
      defaultPricingTier: "free",
      configured: Boolean(effectiveOpenRouterKey),
      reachable: Boolean(effectiveOpenRouterKey),
      allowedByPolicy: orPol.allowed,
      policyReason: orPol.reason,
      maskedKey: effectiveOpenRouterKey ? maskApiKey(effectiveOpenRouterKey) : null,
      source: vault.openrouterKey ? "user_byok" : process.env.OPENROUTER_API_KEY ? "platform_env" : "none",
      modelCount: openRouterModels.length,
    },
    {
      id: "grok",
      label: "xAI Grok (Paid)",
      kind: "cloud_paid",
      defaultPricingTier: "paid",
      configured: Boolean(effectiveGrokKey),
      reachable: Boolean(effectiveGrokKey),
      allowedByPolicy: grokPol.allowed,
      policyReason: grokPol.reason,
      maskedKey: effectiveGrokKey ? maskApiKey(effectiveGrokKey) : null,
      source: vault.grokKey ? "user_byok" : process.env.GROK_API_KEY ? "platform_env" : "none",
      modelCount: STATIC_GROK_MODELS.length,
    },
    {
      id: "ollama",
      label: "Ollama (Local)",
      kind: "local",
      defaultPricingTier: "local",
      configured: true,
      reachable: ollamaStatus.online,
      allowedByPolicy: ollamaPol.allowed,
      policyReason: ollamaPol.reason,
      source: ollamaStatus.baseUrl,
      modelCount: ollamaStatus.installedModels.length,
      error: ollamaStatus.error,
    },
    {
      id: "custom_openai",
      label: vault.customOpenAi.label || "Custom OpenAI-Compatible",
      kind: "custom",
      defaultPricingTier: vault.customOpenAi.pricingTier || "unknown",
      configured: Boolean(vault.customOpenAi.baseUrl && vault.customOpenAi.modelId),
      reachable: Boolean(vault.customOpenAi.baseUrl && vault.customOpenAi.modelId),
      allowedByPolicy: customPol.allowed,
      policyReason: customPol.reason,
      maskedKey: vault.customOpenAi.apiKey ? maskApiKey(vault.customOpenAi.apiKey) : null,
      source: vault.customOpenAi.baseUrl || "unconfigured",
      modelCount: vault.customOpenAi.modelId ? 1 : 0,
    },
  ];

  return {
    policy: sanitizeVaultToPolicyState(vault),
    providers,
    models,
    resources: getSystemResourceProfile(),
    ollamaStatus: {
      online: ollamaStatus.online,
      baseUrl: ollamaStatus.baseUrl,
      installedModels: ollamaStatus.installedModels,
      error: ollamaStatus.error,
    },
  };
}

export interface ProviderCompletionInput {
  providerId: AiProviderId;
  modelId?: string;
  systemInstruction?: string;
  prompt: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  temperature?: number;
  maxTokens?: number;
  vault: StoredProviderVault;
  geminiKey?: string | null;
  groqKey?: string | null;
}

export interface ProviderCompletionOutput {
  text: string;
  providerUsed: AiProviderId;
  modelUsed: string;
  latencyMs: number;
  pricingTier: PricingTier;
  estimatedUsd?: number;
  fallbackFrom?: AiProviderId;
  fallbackReason?: string;
}

export function resolveModelPricingTier(
  providerId: AiProviderId,
  modelId: string,
  vault: StoredProviderVault
): PricingTier {
  if (providerId === "ollama") return "local";
  if (providerId === "gemini" || providerId === "groq") return "free";
  if (providerId === "grok") return "paid";
  if (providerId === "openrouter") {
    return modelId.trim().endsWith(":free") ? "free" : "paid";
  }
  if (providerId === "custom_openai") {
    return vault.customOpenAi.pricingTier || "unknown";
  }
  return "unknown";
}

async function callOpenAiCompatibleEndpoint(params: {
  url: string;
  apiKey?: string;
  model: string;
  systemInstruction?: string;
  prompt: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  temperature?: number;
  maxTokens?: number;
  extraHeaders?: Record<string, string>;
  providerName: string;
}): Promise<string> {
  const messages: Array<{ role: string; content: string }> = [];
  if (params.systemInstruction?.trim()) {
    messages.push({ role: "system", content: params.systemInstruction.trim() });
  }
  for (const h of (params.history || []).slice(-10)) {
    if (h.content?.trim()) {
      messages.push({ role: h.role, content: h.content });
    }
  }
  messages.push({ role: "user", content: params.prompt });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(params.extraHeaders || {}),
  };
  if (params.apiKey?.trim()) {
    headers.Authorization = `Bearer ${params.apiKey.trim()}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(params.url, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: params.model,
        messages,
        temperature: params.temperature ?? 0.55,
        max_tokens: params.maxTokens ?? 1600,
      }),
    });
    const rawText = await res.text();
    let parsed: {
      choices?: Array<{ message?: { content?: string } }>;
      message?: { content?: string };
      error?: { message?: string } | string;
    } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {};
    }
    if (!res.ok) {
      const errDetail =
        typeof parsed.error === "string"
          ? parsed.error
          : parsed.error?.message || `HTTP ${res.status}`;
      throw new Error(`${params.providerName}: ${errDetail}`);
    }
    const content =
      parsed.choices?.[0]?.message?.content ||
      parsed.message?.content ||
      "";
    if (!content.trim()) {
      throw new Error(`${params.providerName} returned an empty response.`);
    }
    return content.trim();
  } finally {
    clearTimeout(timer);
  }
}

export async function completeWithProviderManager(
  input: ProviderCompletionInput
): Promise<ProviderCompletionOutput> {
  const started = Date.now();
  const { providerId, vault } = input;
  const chosenModel =
    (input.modelId || "").trim() ||
    (providerId === "gemini"
      ? "gemini-3.5-flash-lite"
      : providerId === "groq"
        ? "llama-3.3-70b-versatile"
        : providerId === "grok"
          ? vault.grokModel || "grok-3-mini"
          : providerId === "openrouter"
            ? vault.openrouterModel || "meta-llama/llama-3.3-70b-instruct:free"
            : providerId === "ollama"
              ? vault.ollamaModel || "llama3.2:3b"
              : vault.customOpenAi.modelId || "");

  const pricingTier = resolveModelPricingTier(providerId, chosenModel, vault);
  const policyCheck = enforceRoutingPolicy({
    routingMode: vault.routingMode,
    paidOptInConfirmed: vault.paidOptInConfirmed,
    providerId,
    pricingTier,
    modelId: chosenModel,
  });

  if (!policyCheck.allowed) {
    throw Object.assign(new Error(policyCheck.reason || "Blocked by routing policy."), {
      statusCode: 403,
    });
  }

  const recordAndReturn = (
    out: Omit<ProviderCompletionOutput, "estimatedUsd">,
    endpoint = "/api/ai/complete"
  ): ProviderCompletionOutput => {
    const promptTokens = estimateTokens(`${input.systemInstruction || ""}\n${input.prompt}`);
    const completionTokens = estimateTokens(out.text);
    const ledger = recordProviderCost({
      providerId: out.providerUsed,
      modelId: out.modelUsed,
      pricingTier: out.pricingTier,
      endpoint,
      promptTokens,
      completionTokens,
      fallbackFrom: out.fallbackFrom,
    });
    return { ...out, estimatedUsd: ledger.estimatedUsd };
  };

  const tryPaidFallback = async (reason: string): Promise<ProviderCompletionOutput | null> => {
    if (pricingTier !== "paid") return null;
    const gemKey = input.geminiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
    const grqKey = input.groqKey?.trim() || process.env.GROQ_API_KEY?.trim();
    const cleanReason = reason.slice(0, 180);
    if (gemKey) {
      const fbModel = "gemini-3.5-flash-lite";
      const ai = new GoogleGenAI({ apiKey: gemKey, apiVersion: "v1beta" });
      const resp = await ai.models.generateContent({
        model: fbModel,
        contents: [
          ...(input.history || []).slice(-8).map((h) => ({
            role: h.role === "user" ? "user" : "model",
            parts: [{ text: h.content }],
          })),
          { role: "user", parts: [{ text: input.prompt }] },
        ],
        config: input.systemInstruction ? { systemInstruction: input.systemInstruction } : undefined,
      });
      const text = (resp.text || "").trim();
      if (text) {
        return recordAndReturn({
          text,
          providerUsed: "gemini",
          modelUsed: fbModel,
          latencyMs: Date.now() - started,
          pricingTier: "free",
          fallbackFrom: providerId,
          fallbackReason: cleanReason,
        });
      }
    }
    if (grqKey) {
      const fbModel = "llama-3.3-70b-versatile";
      const text = await callOpenAiCompatibleEndpoint({
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: grqKey,
        model: fbModel,
        systemInstruction: input.systemInstruction,
        prompt: input.prompt,
        history: input.history,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        providerName: "Groq",
      });
      if (text) {
        return recordAndReturn({
          text,
          providerUsed: "groq",
          modelUsed: fbModel,
          latencyMs: Date.now() - started,
          pricingTier: "free",
          fallbackFrom: providerId,
          fallbackReason: cleanReason,
        });
      }
    }
    return null;
  };

  try {
    if (providerId === "gemini") {
      const key = input.geminiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
      if (!key) throw new Error("Gemini API key missing.");
      const ai = new GoogleGenAI({ apiKey: key, apiVersion: "v1beta" });
      const resp = await ai.models.generateContent({
        model: chosenModel,
        contents: [
          ...(input.history || []).slice(-8).map((h) => ({
            role: h.role === "user" ? "user" : "model",
            parts: [{ text: h.content }],
          })),
          { role: "user", parts: [{ text: input.prompt }] },
        ],
        config: input.systemInstruction ? { systemInstruction: input.systemInstruction } : undefined,
      });
      const text = (resp.text || "").trim();
      if (!text) throw new Error("Gemini returned an empty response.");
      return recordAndReturn({
        text,
        providerUsed: "gemini",
        modelUsed: chosenModel,
        latencyMs: Date.now() - started,
        pricingTier: "free",
      });
    }

    if (providerId === "groq") {
      const key = input.groqKey?.trim() || process.env.GROQ_API_KEY?.trim();
      if (!key) throw new Error("Groq API key missing.");
      const text = await callOpenAiCompatibleEndpoint({
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: key,
        model: chosenModel,
        systemInstruction: input.systemInstruction,
        prompt: input.prompt,
        history: input.history,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        providerName: "Groq",
      });
      return recordAndReturn({
        text,
        providerUsed: "groq",
        modelUsed: chosenModel,
        latencyMs: Date.now() - started,
        pricingTier: "free",
      });
    }

    if (providerId === "openrouter") {
      const key = vault.openrouterKey?.trim() || process.env.OPENROUTER_API_KEY?.trim();
      if (!key) {
        throw new Error("OpenRouter API key missing. Add your OpenRouter key in Settings -> AI Providers.");
      }
      const text = await callOpenAiCompatibleEndpoint({
        url: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: key,
        model: chosenModel,
        systemInstruction: input.systemInstruction,
        prompt: input.prompt,
        history: input.history,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        extraHeaders: {
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "MAYRA AI",
        },
        providerName: "OpenRouter",
      });
      return recordAndReturn({
        text,
        providerUsed: "openrouter",
        modelUsed: chosenModel,
        latencyMs: Date.now() - started,
        pricingTier,
      });
    }

    if (providerId === "grok") {
      const key = vault.grokKey?.trim() || process.env.GROK_API_KEY?.trim();
      if (!key) {
        throw new Error("xAI Grok API key missing. Add your Grok key in Settings -> AI Providers.");
      }
      const text = await callOpenAiCompatibleEndpoint({
        url: "https://api.x.ai/v1/chat/completions",
        apiKey: key,
        model: chosenModel,
        systemInstruction: input.systemInstruction,
        prompt: input.prompt,
        history: input.history,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        providerName: "xAI Grok",
      });
      return recordAndReturn({
        text,
        providerUsed: "grok",
        modelUsed: chosenModel,
        latencyMs: Date.now() - started,
        pricingTier: "paid",
      });
    }

    if (providerId === "ollama") {
      const status = await detectOllamaDaemon(vault.ollamaBaseUrl);
      if (!status.online) {
        throw new Error(status.error || "Ollama daemon is offline.");
      }
      const endpoint = `${status.baseUrl}/v1/chat/completions`;
      const text = await callOpenAiCompatibleEndpoint({
        url: endpoint,
        model: chosenModel,
        systemInstruction: input.systemInstruction,
        prompt: input.prompt,
        history: input.history,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        providerName: "Ollama",
      });
      return recordAndReturn({
        text,
        providerUsed: "ollama",
        modelUsed: chosenModel,
        latencyMs: Date.now() - started,
        pricingTier: "local",
      });
    }

    if (providerId === "custom_openai") {
      const valid = validateCustomProviderUrl(vault.customOpenAi.baseUrl);
      if (!valid.valid || !valid.normalized) {
        throw new Error(valid.error || "Custom OpenAI endpoint is not configured.");
      }
      if (!chosenModel) {
        throw new Error("Custom OpenAI model ID is not configured.");
      }
      const endpoint = valid.normalized.endsWith("/chat/completions")
        ? valid.normalized
        : `${valid.normalized}/chat/completions`;
      const text = await callOpenAiCompatibleEndpoint({
        url: endpoint,
        apiKey: vault.customOpenAi.apiKey,
        model: chosenModel,
        systemInstruction: input.systemInstruction,
        prompt: input.prompt,
        history: input.history,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        extraHeaders: vault.customOpenAi.customHeaders,
        providerName: vault.customOpenAi.label || "Custom Provider",
      });
      return recordAndReturn({
        text,
        providerUsed: "custom_openai",
        modelUsed: chosenModel,
        latencyMs: Date.now() - started,
        pricingTier,
      });
    }

    throw new Error(`Unsupported provider: ${providerId}`);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    if (pricingTier === "paid") {
      try {
        const fb = await tryPaidFallback(errMsg);
        if (fb) return fb;
      } catch {
        // Re-throw original paid provider error if free fallback also fails
      }
    }
    throw err;
  }
}
