/**
 * MAYRA AI — Secret-Free Provider Usage & Estimated Cost Tracker
 *
 * Tracks completion counts, estimated prompt/completion tokens, estimated USD cost
 * per provider/model (Free & Local = $0.00), and paid->free fallback events.
 * Zero prompts, responses, or API keys are ever stored in this ledger.
 */

import fs from "fs";
import path from "path";

export type CostPricingTier = "free" | "local" | "paid" | "unknown";

export interface CostLedgerEntry {
  id: string;
  ts: string;
  providerId: string;
  modelId: string;
  pricingTier: CostPricingTier;
  endpoint: string;
  promptTokens: number;
  completionTokens: number;
  estimatedUsd: number;
  fallbackFrom?: string;
}

export interface ProviderCostSummary {
  updatedAt: string;
  totalCalls: number;
  freeCalls: number;
  paidCalls: number;
  fallbackCount: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  todayCostUsd: number;
  monthCostUsd: number;
  allTimeCostUsd: number;
  byProvider: Array<{
    providerId: string;
    calls: number;
    tokens: number;
    estimatedUsd: number;
    pricingTier: CostPricingTier;
  }>;
  recent: CostLedgerEntry[];
  note: string;
}

interface ModelRateUsdPer1M {
  input: number;
  output: number;
}

// Conservative published USD per 1M token estimates (updated reference rates).
const MODEL_RATES: Record<string, ModelRateUsdPer1M> = {
  // xAI Grok (paid BYOK)
  "grok-3": { input: 3.0, output: 15.0 },
  "grok-3-mini": { input: 0.3, output: 0.5 },
  "grok-2": { input: 2.0, output: 10.0 },
  "grok-2-vision-1212": { input: 2.0, output: 10.0 },
  // Common OpenRouter paid models
  "openai/gpt-4o": { input: 2.5, output: 10.0 },
  "openai/gpt-4o-mini": { input: 0.15, output: 0.6 },
  "anthropic/claude-3.5-sonnet": { input: 3.0, output: 15.0 },
  "anthropic/claude-3.7-sonnet": { input: 3.0, output: 15.0 },
  "deepseek/deepseek-r1": { input: 0.55, output: 2.19 },
  "meta-llama/llama-3.3-70b-instruct": { input: 0.12, output: 0.3 },
};

const DEFAULT_PAID_RATE: ModelRateUsdPer1M = { input: 1.0, output: 3.0 };

const LEDGER_DIR = path.resolve(process.cwd(), "data");
const LEDGER_FILE = path.join(LEDGER_DIR, "provider-cost-ledger.json");
const MAX_ENTRIES = 500;

let memoryEntries: CostLedgerEntry[] | null = null;

function ensureDir() {
  try {
    if (!fs.existsSync(LEDGER_DIR)) {
      fs.mkdirSync(LEDGER_DIR, { recursive: true });
    }
  } catch {
    // Ignore read-only filesystem errors
  }
}

function loadEntries(): CostLedgerEntry[] {
  if (memoryEntries) return memoryEntries;
  try {
    if (fs.existsSync(LEDGER_FILE)) {
      const raw = fs.readFileSync(LEDGER_FILE, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        memoryEntries = parsed.slice(-MAX_ENTRIES) as CostLedgerEntry[];
        return memoryEntries;
      }
    }
  } catch {
    // Corrupt file — start clean
  }
  memoryEntries = [];
  return memoryEntries;
}

function persistEntries(entries: CostLedgerEntry[]) {
  try {
    ensureDir();
    fs.writeFileSync(LEDGER_FILE, JSON.stringify(entries.slice(-MAX_ENTRIES), null, 2), "utf8");
  } catch {
    // Non-fatal in ephemeral containers
  }
}

export function estimateTokens(text: string): number {
  const len = (text || "").length;
  return len === 0 ? 0 : Math.max(1, Math.ceil(len / 4));
}

export function estimateCompletionCostUsd(params: {
  providerId: string;
  modelId: string;
  pricingTier: CostPricingTier;
  promptTokens: number;
  completionTokens: number;
}): number {
  if (params.pricingTier === "free" || params.pricingTier === "local") return 0;
  if (params.providerId === "ollama") return 0;
  if ((params.modelId || "").toLowerCase().endsWith(":free")) return 0;
  const key = (params.modelId || "").toLowerCase();
  const rate =
    MODEL_RATES[key] ||
    Object.entries(MODEL_RATES).find(([prefix]) => key.startsWith(prefix))?.[1] ||
    DEFAULT_PAID_RATE;
  const cost =
    (Math.max(0, params.promptTokens) / 1_000_000) * rate.input +
    (Math.max(0, params.completionTokens) / 1_000_000) * rate.output;
  return Number(cost.toFixed(6));
}

export function recordProviderCost(params: {
  providerId: string;
  modelId: string;
  pricingTier: CostPricingTier;
  endpoint?: string;
  promptTokens: number;
  completionTokens: number;
  fallbackFrom?: string;
}): CostLedgerEntry {
  const entries = loadEntries();
  const estimatedUsd = estimateCompletionCostUsd({
    providerId: params.providerId,
    modelId: params.modelId,
    pricingTier: params.pricingTier,
    promptTokens: params.promptTokens,
    completionTokens: params.completionTokens,
  });
  const entry: CostLedgerEntry = {
    id: `cost_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ts: new Date().toISOString(),
    providerId: String(params.providerId || "unknown").slice(0, 48),
    modelId: String(params.modelId || "default").slice(0, 100),
    pricingTier: params.pricingTier,
    endpoint: String(params.endpoint || "/api/ai/complete").slice(0, 64),
    promptTokens: Math.max(0, Math.round(params.promptTokens)),
    completionTokens: Math.max(0, Math.round(params.completionTokens)),
    estimatedUsd,
    ...(params.fallbackFrom ? { fallbackFrom: String(params.fallbackFrom).slice(0, 48) } : {}),
  };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) {
    entries.splice(0, entries.length - MAX_ENTRIES);
  }
  memoryEntries = entries;
  persistEntries(entries);
  return entry;
}

export function getProviderCostSummary(recentLimit = 15): ProviderCostSummary {
  const entries = loadEntries();
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const monthPrefix = todayPrefix.slice(0, 7);

  let freeCalls = 0;
  let paidCalls = 0;
  let fallbackCount = 0;
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let todayCostUsd = 0;
  let monthCostUsd = 0;
  let allTimeCostUsd = 0;

  const grouped = new Map<
    string,
    { providerId: string; calls: number; tokens: number; estimatedUsd: number; pricingTier: CostPricingTier }
  >();

  for (const e of entries) {
    const tokens = e.promptTokens + e.completionTokens;
    totalPromptTokens += e.promptTokens;
    totalCompletionTokens += e.completionTokens;
    allTimeCostUsd += e.estimatedUsd;
    if (e.ts.startsWith(todayPrefix)) todayCostUsd += e.estimatedUsd;
    if (e.ts.startsWith(monthPrefix)) monthCostUsd += e.estimatedUsd;
    if (e.pricingTier === "free" || e.pricingTier === "local") freeCalls += 1;
    else paidCalls += 1;
    if (e.fallbackFrom) fallbackCount += 1;

    const g = grouped.get(e.providerId) || {
      providerId: e.providerId,
      calls: 0,
      tokens: 0,
      estimatedUsd: 0,
      pricingTier: e.pricingTier,
    };
    g.calls += 1;
    g.tokens += tokens;
    g.estimatedUsd = Number((g.estimatedUsd + e.estimatedUsd).toFixed(6));
    if (e.pricingTier === "paid") g.pricingTier = "paid";
    grouped.set(e.providerId, g);
  }

  return {
    updatedAt: new Date().toISOString(),
    totalCalls: entries.length,
    freeCalls,
    paidCalls,
    fallbackCount,
    totalPromptTokens,
    totalCompletionTokens,
    todayCostUsd: Number(todayCostUsd.toFixed(6)),
    monthCostUsd: Number(monthCostUsd.toFixed(6)),
    allTimeCostUsd: Number(allTimeCostUsd.toFixed(6)),
    byProvider: Array.from(grouped.values()).sort((a, b) => b.calls - a.calls),
    recent: entries.slice(-Math.max(1, Math.min(50, recentLimit))).reverse(),
    note: "Estimated USD based on conservative published per-1M-token rates. Free-tier & local Ollama calls are $0.00. Actual billing is determined by your provider dashboard.",
  };
}

export function resetProviderCostLedger(): void {
  memoryEntries = [];
  persistEntries([]);
}
