import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  HardDrive,
  KeyRound,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useAuth } from "../lib/authContext";
import { resolveApiUrl } from "../lib/mobileRuntime";
import {
  AiProviderId,
  ModelCatalogEntry,
  PricingTier,
  ProviderCatalogResponse,
  RoutingMode,
  SelectionMode,
} from "../types/aiProviders";
import { GeminiModelInfo, GroqModelInfo, ProviderId } from "../types/mayra";

interface ProviderManagerPanelProps {
  provider: ProviderId;
  onSelectProvider: (p: ProviderId) => void;
  geminiModel: string;
  onSelectGeminiModel: (m: string) => void;
  groqModel: string;
  onSelectGroqModel: (m: string) => void;
  geminiModels: GeminiModelInfo[];
  groqModels: GroqModelInfo[];
  geminiConfigured: boolean;
  groqConfigured: boolean;
  autoFailover: boolean;
  onToggleAutoFailover: (v: boolean) => void;
  onTestBuiltInProvider: (prov: "gemini" | "groq") => void;
  testResult: string | null;
  onRefreshModels?: () => void;
}

const PRICING_BADGE_STYLES: Record<PricingTier, string> = {
  free: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  local: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  paid: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  unknown: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export const ProviderManagerPanel: React.FC<ProviderManagerPanelProps> = ({
  provider,
  onSelectProvider,
  geminiModel,
  onSelectGeminiModel,
  groqModel,
  onSelectGroqModel,
  geminiModels,
  groqModels,
  geminiConfigured,
  groqConfigured,
  autoFailover,
  onToggleAutoFailover,
  onTestBuiltInProvider,
  testResult,
  onRefreshModels,
}) => {
  const { getAuthHeaders } = useAuth();
  const [catalog, setCatalog] = useState<ProviderCatalogResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [paidConfirmModalOpen, setPaidConfirmModalOpen] = useState(false);

  // Provider credential / config form drafts
  const [openrouterKeyInput, setOpenrouterKeyInput] = useState("");
  const [openrouterModelDraft, setOpenrouterModelDraft] = useState("");
  const [grokKeyInput, setGrokKeyInput] = useState("");
  const [grokModelDraft, setGrokModelDraft] = useState("");
  const [ollamaUrlDraft, setOllamaUrlDraft] = useState("http://127.0.0.1:11434");
  const [ollamaModelDraft, setOllamaModelDraft] = useState("");

  // Custom OpenAI-compatible provider draft
  const [customLabel, setCustomLabel] = useState("Custom OpenAI-Compatible");
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const [customModelId, setCustomModelId] = useState("");
  const [customApiKeyInput, setCustomApiKeyInput] = useState("");
  const [customPricingTier, setCustomPricingTier] = useState<PricingTier>("unknown");
  const [customContextWindow, setCustomContextWindow] = useState(32768);
  const [customSupportsTools, setCustomSupportsTools] = useState(false);
  const [customSupportsVision, setCustomSupportsVision] = useState(false);
  const [customHeadersJson, setCustomHeadersJson] = useState("{}");

  // Catalog table filters
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogProviderFilter, setCatalogProviderFilter] = useState<string>("all");
  const [catalogTierFilter, setCatalogTierFilter] = useState<string>("all");

  // AI Task Cost Tracker state
  const [costSummary, setCostSummary] = useState<{
    totalCalls: number;
    freeCalls: number;
    paidCalls: number;
    fallbackCount: number;
    todayCostUsd: number;
    monthCostUsd: number;
    allTimeCostUsd: number;
    byProvider: Array<{
      providerId: string;
      calls: number;
      tokens: number;
      estimatedUsd: number;
      pricingTier: PricingTier;
    }>;
    note: string;
  } | null>(null);

  const fetchCostSummary = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(resolveApiUrl("/api/providers/usage-costs"), {
        credentials: "include",
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setCostSummary(data);
      }
    } catch {
      // Non-fatal
    }
  }, [getAuthHeaders]);

  const handleResetCosts = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(resolveApiUrl("/api/providers/usage-costs/reset"), {
        method: "POST",
        credentials: "include",
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        if (data.summary) setCostSummary(data.summary);
        setStatusMsg("Estimated cost ledger cleared.");
      }
    } catch {
      setStatusMsg("Failed to reset cost ledger.");
    }
  };

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(resolveApiUrl("/api/providers/catalog"), {
        credentials: "include",
        headers,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ProviderCatalogResponse;
      setCatalog(data);
      void fetchCostSummary();
      setOpenrouterModelDraft(data.policy.openrouterModel || "");
      setGrokModelDraft(data.policy.grokModel || "grok-3-mini");
      setOllamaUrlDraft(data.policy.ollamaBaseUrl || "http://127.0.0.1:11434");
      setOllamaModelDraft(data.policy.ollamaModel || "");
      setCustomLabel(data.policy.customOpenAi.label || "Custom OpenAI-Compatible");
      setCustomBaseUrl(data.policy.customOpenAi.baseUrl || "");
      setCustomModelId(data.policy.customOpenAi.modelId || "");
      setCustomPricingTier(data.policy.customOpenAi.pricingTier || "unknown");
      setCustomContextWindow(data.policy.customOpenAi.contextWindow || 32768);
      setCustomSupportsTools(Boolean(data.policy.customOpenAi.supportsTools));
      setCustomSupportsVision(Boolean(data.policy.customOpenAi.supportsVision));
      setCustomHeadersJson(
        JSON.stringify(data.policy.customOpenAi.customHeaders || {}, null, 2)
      );
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to load AI provider catalog.");
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const updateProviderConfig = async (payload: Record<string, unknown>, note?: string) => {
    setSavingConfig(true);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(resolveApiUrl("/api/providers/config"), {
        method: "PUT",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `Failed to save provider config (HTTP ${res.status})`);
      }
      setStatusMsg(note || "Provider configuration saved.");
      await fetchCatalog();
      onRefreshModels?.();
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to update provider settings.");
    } finally {
      setSavingConfig(false);
    }
  };

  const runServerProviderTest = async (providerId: AiProviderId, modelId?: string) => {
    setStatusMsg(`Testing ${providerId.toUpperCase()}...`);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(resolveApiUrl("/api/test-provider"), {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerId, model: modelId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        model?: string;
        latencyMs?: number;
        error?: string;
      };
      if (data.ok) {
        setStatusMsg(
          `Verified ${providerId.toUpperCase()} (${data.model || modelId || "default"}) in ${data.latencyMs ?? "--"}ms.`
        );
      } else {
        setStatusMsg(`${providerId.toUpperCase()} check: ${data.error || "Failed"}`);
      }
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Connectivity check failed.");
    }
  };

  const handleSelectRoutingMode = (mode: RoutingMode) => {
    if (mode === "paid_enabled" && !catalog?.policy.paidOptInConfirmed) {
      setPaidConfirmModalOpen(true);
      return;
    }
    void updateProviderConfig(
      { routingMode: mode, paidOptInConfirmed: mode === "paid_enabled" },
      `Routing policy switched to ${mode.replace("_", " ").toUpperCase()}.`
    );
  };

  const handleActivateProvider = async (nextProvider: AiProviderId, modelId?: string) => {
    onSelectProvider(nextProvider);
    await updateProviderConfig(
      {
        activeProviderId: nextProvider,
        ...(modelId ? { activeModelId: modelId } : {}),
      },
      `Active primary provider set to ${nextProvider.toUpperCase()}.`
    );
  };

  const handleSaveCustomOpenAi = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsedHeaders: Record<string, string> = {};
    try {
      const raw = JSON.parse(customHeadersJson || "{}");
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        for (const [k, v] of Object.entries(raw)) {
          if (typeof v === "string") parsedHeaders[k] = v;
        }
      }
    } catch {
      setStatusMsg("Custom Headers must be valid JSON key-value pairs.");
      return;
    }
    await updateProviderConfig(
      {
        customOpenAi: {
          label: customLabel.trim() || "Custom OpenAI-Compatible",
          baseUrl: customBaseUrl.trim(),
          modelId: customModelId.trim(),
          ...(customApiKeyInput.trim() ? { apiKey: customApiKeyInput.trim() } : {}),
          pricingTier: customPricingTier,
          contextWindow: Number(customContextWindow) || 32768,
          supportsTools: customSupportsTools,
          supportsVision: customSupportsVision,
          customHeaders: parsedHeaders,
        },
      },
      "Saved Custom OpenAI-Compatible endpoint."
    );
    setCustomApiKeyInput("");
  };

  const statusMap = useMemo(() => {
    const map = new Map<AiProviderId, ProviderCatalogResponse["providers"][number]>();
    for (const p of catalog?.providers || []) {
      map.set(p.id, p);
    }
    return map;
  }, [catalog]);

  const filteredModels = useMemo(() => {
    const list = catalog?.models || [];
    const q = catalogSearch.trim().toLowerCase();
    return list.filter((m) => {
      if (catalogProviderFilter !== "all" && m.providerId !== catalogProviderFilter) return false;
      if (catalogTierFilter !== "all" && m.pricingTier !== catalogTierFilter) return false;
      if (q) {
        return (
          m.id.toLowerCase().includes(q) ||
          m.label.toLowerCase().includes(q) ||
          m.providerLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, catalogSearch, catalogProviderFilter, catalogTierFilter]);

  const openrouterModels = useMemo(
    () => (catalog?.models || []).filter((m) => m.providerId === "openrouter"),
    [catalog]
  );
  const grokModels = useMemo(
    () => (catalog?.models || []).filter((m) => m.providerId === "grok"),
    [catalog]
  );
  const ollamaModels = useMemo(
    () => (catalog?.models || []).filter((m) => m.providerId === "ollama"),
    [catalog]
  );

  const routingMode: RoutingMode = catalog?.policy.routingMode || "free_only";
  const selectionMode: SelectionMode = catalog?.policy.selectionMode || "manual";

  return (
    <div className="space-y-4">
      {/* Routing Policy & Global Controls */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
              <Sparkles className="w-4 h-4" />
              <span>Modular AI Provider Manager (Free Core + Local + Optional Paid BYOK)</span>
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Free-Only mode is active by default so MAYRA never silently invokes paid or unpriced endpoints.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchCatalog()}
            disabled={loading}
            className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Catalog</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="mayra-panel p-3 space-y-2 lg:col-span-2">
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--m-muted)" }}>
              Cost &amp; Routing Policy
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "free_only",
                    title: "Free-Only (Default)",
                    desc: "Gemini, Groq, Ollama & :free OpenRouter only",
                  },
                  {
                    id: "local_only",
                    title: "Local-Only (Offline)",
                    desc: "Strict local Ollama daemon only",
                  },
                  {
                    id: "paid_enabled",
                    title: "Paid Enabled (Opt-In)",
                    desc: "Allows xAI Grok & paid OpenRouter/Custom",
                  },
                ] as const
              ).map((opt) => {
                const active = routingMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={savingConfig}
                    onClick={() => handleSelectRoutingMode(opt.id)}
                    className={`p-2.5 text-left border cursor-pointer transition-colors ${
                      active ? "mayra-accent-btn" : "mayra-card"
                    }`}
                    style={{ borderRadius: "var(--m-radius)" }}
                  >
                    <div className="text-xs font-bold flex items-center justify-between gap-1">
                      <span>{opt.title}</span>
                      {opt.id === "paid_enabled" && !active && <Lock className="w-3 h-3 opacity-70" />}
                    </div>
                    <div className="text-[10px] opacity-80 mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mayra-panel p-3 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--m-muted)" }}>
              Selection &amp; Failover
            </div>
            <div className="flex gap-2">
              {(["manual", "auto"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    void updateProviderConfig(
                      { selectionMode: mode },
                      `Model selection mode set to ${mode.toUpperCase()}.`
                    )
                  }
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                    selectionMode === mode ? "mayra-accent-btn" : "mayra-card"
                  }`}
                >
                  {mode === "manual" ? "Manual" : "Auto Route"}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
              <span>Safe Free Auto-Failover</span>
              <input
                type="checkbox"
                checked={autoFailover}
                onChange={(e) => onToggleAutoFailover(e.target.checked)}
                style={{ accentColor: "var(--m-accent)" }}
              />
            </label>
          </div>
        </div>

        {/* Paid Opt-In Confirmation Modal/Banner */}
        {paidConfirmModalOpen && (
          <div className="mayra-panel p-4 border border-amber-500/40 bg-amber-500/10 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-bold text-amber-300">
                  Explicit Paid Provider Opt-In Required
                </div>
                <p className="text-[11px] leading-relaxed">
                  Enabling Paid mode allows requests to billed models (such as xAI Grok or paid OpenRouter / Custom models) using your own API keys. MAYRA will never bill you directly, but your provider account may incur usage charges.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPaidConfirmModalOpen(false)}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Keep Free-Only
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaidConfirmModalOpen(false);
                  void updateProviderConfig(
                    { routingMode: "paid_enabled", paidOptInConfirmed: true },
                    "Paid BYOK mode explicitly enabled by user."
                  );
                }}
                className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                I Understand, Enable Paid BYOK
              </button>
            </div>
          </div>
        )}

        {/* Built-in Free Cloud Providers: Gemini & Groq */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="mayra-panel p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Google Gemini</span>
              <span className="flex items-center gap-1 text-[11px]">
                {geminiConfigured || statusMap.get("gemini")?.configured ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Ready</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-amber-400">Key Missing</span>
                  </>
                )}
              </span>
            </div>
            <select
              value={geminiModel}
              onChange={(e) => onSelectGeminiModel(e.target.value)}
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              {geminiModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleActivateProvider("gemini", geminiModel)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  provider === "gemini" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                {provider === "gemini" ? "Primary Active" : "Set Primary"}
              </button>
              <button
                type="button"
                onClick={() => onTestBuiltInProvider("gemini")}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Test
              </button>
            </div>
          </div>

          <div className="mayra-panel p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Groq Cloud (Free Tier)</span>
              <span className="flex items-center gap-1 text-[11px]">
                {groqConfigured || statusMap.get("groq")?.configured ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Ready</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-amber-400">Key Missing</span>
                  </>
                )}
              </span>
            </div>
            <select
              value={groqModel}
              onChange={(e) => onSelectGroqModel(e.target.value)}
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              {groqModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleActivateProvider("groq", groqModel)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  provider === "groq" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                {provider === "groq" ? "Primary Active" : "Set Primary"}
              </button>
              <button
                type="button"
                onClick={() => onTestBuiltInProvider("groq")}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Test
              </button>
            </div>
          </div>
        </div>

        {/* OpenRouter & xAI Grok */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* OpenRouter */}
          <div className="mayra-panel p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>OpenRouter (:free &amp; Paid Catalog)</span>
              </span>
              <span className="text-[11px]">
                {statusMap.get("openrouter")?.configured ? (
                  <span className="text-emerald-400">
                    {statusMap.get("openrouter")?.maskedKey || "Key Active"}
                  </span>
                ) : (
                  <span className="text-amber-400">Key Missing</span>
                )}
              </span>
            </div>
            <select
              value={openrouterModelDraft}
              onChange={(e) => {
                setOpenrouterModelDraft(e.target.value);
                void updateProviderConfig({ openrouterModel: e.target.value });
              }}
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              {openrouterModels.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.pricingTier.toUpperCase()}] {m.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="password"
                value={openrouterKeyInput}
                onChange={(e) => setOpenrouterKeyInput(e.target.value)}
                placeholder="Paste sk-or-v1-... key"
                className="mayra-input flex-1 px-2.5 py-1.5 text-xs font-mono-tabular"
              />
              <button
                type="button"
                disabled={!openrouterKeyInput.trim() || savingConfig}
                onClick={() => {
                  const key = openrouterKeyInput.trim();
                  setOpenrouterKeyInput("");
                  void updateProviderConfig({ openrouterKey: key }, "OpenRouter key encrypted & saved.");
                }}
                className="mayra-card px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Save Key
              </button>
              {statusMap.get("openrouter")?.configured && (
                <button
                  type="button"
                  onClick={() =>
                    void updateProviderConfig({ openrouterKey: null }, "Removed OpenRouter key.")
                  }
                  className="mayra-card px-2 py-1.5 text-[11px] text-rose-400 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleActivateProvider("openrouter", openrouterModelDraft)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  provider === "openrouter" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                {provider === "openrouter" ? "Primary Active" : "Set Primary"}
              </button>
              <button
                type="button"
                onClick={() => void runServerProviderTest("openrouter", openrouterModelDraft)}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Test
              </button>
            </div>
          </div>

          {/* xAI Grok (Strictly Paid / Opt-In) */}
          <div className="mayra-panel p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>xAI Grok (Paid BYOK)</span>
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] font-bold rounded border ${PRICING_BADGE_STYLES.paid}`}
              >
                {routingMode === "paid_enabled" && catalog?.policy.paidOptInConfirmed
                  ? "OPTED IN"
                  : "BLOCKED (FREE-ONLY)"}
              </span>
            </div>
            <select
              value={grokModelDraft}
              onChange={(e) => {
                setGrokModelDraft(e.target.value);
                void updateProviderConfig({ grokModel: e.target.value });
              }}
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              {grokModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} (Paid)
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="password"
                value={grokKeyInput}
                onChange={(e) => setGrokKeyInput(e.target.value)}
                placeholder="Paste xai-... Grok key"
                className="mayra-input flex-1 px-2.5 py-1.5 text-xs font-mono-tabular"
              />
              <button
                type="button"
                disabled={!grokKeyInput.trim() || savingConfig}
                onClick={() => {
                  const key = grokKeyInput.trim();
                  setGrokKeyInput("");
                  void updateProviderConfig({ grokKey: key }, "xAI Grok key encrypted & saved.");
                }}
                className="mayra-card px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Save Key
              </button>
              {statusMap.get("grok")?.configured && (
                <button
                  type="button"
                  onClick={() => void updateProviderConfig({ grokKey: null }, "Removed xAI Grok key.")}
                  className="mayra-card px-2 py-1.5 text-[11px] text-rose-400 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={routingMode !== "paid_enabled" || !catalog?.policy.paidOptInConfirmed}
                onClick={() => void handleActivateProvider("grok", grokModelDraft)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  provider === "grok" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                {provider === "grok" ? "Primary Active" : "Set Primary"}
              </button>
              <button
                type="button"
                onClick={() => void runServerProviderTest("grok", grokModelDraft)}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Test
              </button>
            </div>
          </div>
        </div>

        {/* Local Ollama & Hardware Resource Recommendations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="mayra-panel p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-sky-400" />
                <span>Ollama Local Daemon (100% Free Offline)</span>
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  catalog?.ollamaStatus.online ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {catalog?.ollamaStatus.online
                  ? `Online · ${catalog.ollamaStatus.installedModels.length} model(s)`
                  : "Offline / Not Detected"}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={ollamaUrlDraft}
                onChange={(e) => setOllamaUrlDraft(e.target.value)}
                placeholder="http://127.0.0.1:11434"
                className="mayra-input flex-1 px-2.5 py-1.5 text-xs font-mono-tabular"
              />
              <button
                type="button"
                onClick={() =>
                  void updateProviderConfig(
                    { ollamaBaseUrl: ollamaUrlDraft },
                    "Updated Ollama endpoint and probed daemon."
                  )
                }
                className="mayra-card px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Probe
              </button>
            </div>
            {ollamaModels.length > 0 ? (
              <select
                value={ollamaModelDraft}
                onChange={(e) => {
                  setOllamaModelDraft(e.target.value);
                  void updateProviderConfig({ ollamaModel: e.target.value });
                }}
                className="mayra-input w-full px-3 py-2 text-xs"
              >
                {ollamaModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="text-[11px] px-2.5 py-2 rounded border border-dashed" style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}>
                {catalog?.ollamaStatus.error ||
                  "Start Ollama locally (ollama serve) and pull a model (e.g. ollama pull llama3.2:3b)."}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!catalog?.ollamaStatus.online || ollamaModels.length === 0}
                onClick={() => void handleActivateProvider("ollama", ollamaModelDraft)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  provider === "ollama" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                {provider === "ollama" ? "Primary Active" : "Set Primary"}
              </button>
              <button
                type="button"
                onClick={() => void runServerProviderTest("ollama", ollamaModelDraft)}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Test
              </button>
            </div>
          </div>

          {/* Hardware System Resource Advisor */}
          {catalog?.resources && (
            <div className="mayra-panel p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold flex items-center gap-1.5">
                  <Cpu className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                  <span>Host Hardware &amp; Local Model Recommendations</span>
                </span>
                <span className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                  {catalog.resources.totalRamGb} GB RAM · {catalog.resources.cpuCores} Cores
                </span>
              </div>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {catalog.resources.recommendedSummary} ({catalog.resources.freeRamGb} GB free now on {catalog.resources.platform}/{catalog.resources.arch}).
              </p>
              <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                {catalog.resources.recommendedModels.map((rec) => (
                  <div
                    key={rec.modelId}
                    className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded border"
                    style={{ borderColor: "var(--m-border)" }}
                  >
                    <div>
                      <span className="font-mono-tabular font-semibold">{rec.modelId}</span>
                      <span className="ml-2 opacity-70">{rec.sizeClass}</span>
                    </div>
                    <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                      ≥ {rec.minRamGb} GB · {rec.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Custom OpenAI-Compatible Provider */}
        <form onSubmit={handleSaveCustomOpenAi} className="mayra-panel p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Wrench className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Custom OpenAI-Compatible Provider (vLLM, LM Studio, Together, LocalAI)</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!customBaseUrl.trim() || !customModelId.trim()}
                onClick={() => void handleActivateProvider("custom_openai", customModelId.trim())}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  provider === "custom_openai" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                {provider === "custom_openai" ? "Primary Active" : "Set Primary"}
              </button>
              <button
                type="button"
                onClick={() => void runServerProviderTest("custom_openai", customModelId.trim())}
                className="mayra-card px-2.5 py-1 text-xs cursor-pointer"
              >
                Test
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Display Name"
              className="mayra-input px-2.5 py-1.5 text-xs"
            />
            <input
              type="url"
              value={customBaseUrl}
              onChange={(e) => setCustomBaseUrl(e.target.value)}
              placeholder="https://api.example.com/v1 or http://127.0.0.1:1234/v1"
              className="mayra-input px-2.5 py-1.5 text-xs font-mono-tabular"
            />
            <input
              type="text"
              value={customModelId}
              onChange={(e) => setCustomModelId(e.target.value)}
              placeholder="Model ID (e.g. qwen2.5-coder)"
              className="mayra-input px-2.5 py-1.5 text-xs font-mono-tabular"
            />
            <input
              type="password"
              value={customApiKeyInput}
              onChange={(e) => setCustomApiKeyInput(e.target.value)}
              placeholder={
                catalog?.policy.customOpenAi.maskedApiKey
                  ? `Saved: ${catalog.policy.customOpenAi.maskedApiKey}`
                  : "Optional API key"
              }
              className="mayra-input px-2.5 py-1.5 text-xs font-mono-tabular"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
            <div>
              <label className="block text-[10px] mb-0.5" style={{ color: "var(--m-muted)" }}>
                Pricing Tier
              </label>
              <select
                value={customPricingTier}
                onChange={(e) => setCustomPricingTier(e.target.value as PricingTier)}
                className="mayra-input w-full px-2.5 py-1.5 text-xs"
              >
                <option value="free">Free</option>
                <option value="local">Local</option>
                <option value="paid">Paid</option>
                <option value="unknown">Unknown (Blocked in Free-Only)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] mb-0.5" style={{ color: "var(--m-muted)" }}>
                Context Window
              </label>
              <input
                type="number"
                value={customContextWindow}
                onChange={(e) => setCustomContextWindow(Number(e.target.value) || 32768)}
                className="mayra-input w-full px-2.5 py-1.5 text-xs font-mono-tabular"
              />
            </div>
            <div className="flex items-center gap-4 pt-3 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customSupportsTools}
                  onChange={(e) => setCustomSupportsTools(e.target.checked)}
                />
                <span>Tools</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customSupportsVision}
                  onChange={(e) => setCustomSupportsVision(e.target.checked)}
                />
                <span>Vision</span>
              </label>
            </div>
            <div className="flex justify-end pt-3">
              <button
                type="submit"
                disabled={savingConfig}
                className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer"
              >
                Save Custom Provider
              </button>
            </div>
          </div>
        </form>

        {(statusMsg || testResult) && (
          <div className="mayra-panel px-3 py-2 text-xs font-medium">
            {statusMsg || testResult}
          </div>
        )}
      </div>

      {/* AI Task Cost Tracker (Free vs Paid Transparency) */}
      {costSummary && (
        <div className="mayra-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                AI Usage &amp; Estimated Cost Tracker
              </h4>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {costSummary.note}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchCostSummary()}
                className="mayra-panel px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                Refresh
              </button>
              {costSummary.totalCalls > 0 && (
                <button
                  type="button"
                  onClick={() => void handleResetCosts()}
                  className="mayra-panel px-2.5 py-1 text-[11px] text-rose-300 font-semibold cursor-pointer"
                >
                  Reset Ledger
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="mayra-panel p-2.5">
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Today (Est.)</div>
              <div className="font-mono-tabular font-bold text-sm">${costSummary.todayCostUsd.toFixed(4)}</div>
            </div>
            <div className="mayra-panel p-2.5">
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>This Month (Est.)</div>
              <div className="font-mono-tabular font-bold text-sm">${costSummary.monthCostUsd.toFixed(4)}</div>
            </div>
            <div className="mayra-panel p-2.5">
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Calls (Free / Paid)</div>
              <div className="font-mono-tabular font-bold text-sm">{costSummary.freeCalls} / {costSummary.paidCalls}</div>
            </div>
            <div className="mayra-panel p-2.5">
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Free Fallbacks</div>
              <div className="font-mono-tabular font-bold text-sm">{costSummary.fallbackCount}</div>
            </div>
          </div>

          {costSummary.byProvider.length > 0 && (
            <div className="flex flex-wrap gap-2 text-[11px]">
              {costSummary.byProvider.map((p) => (
                <span key={p.providerId} className="mayra-panel px-2.5 py-1 font-mono-tabular">
                  {p.providerId}: {p.calls} call(s) · {Math.round(p.tokens / 1000 * 10) / 10}k tok · ${p.estimatedUsd.toFixed(4)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filterable Model Catalog Table */}
      <div className="mayra-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
              Unified Model Catalog ({filteredModels.length})
            </h4>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Live pricing tiers, context windows, capabilities, and rate-limit notes across all providers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Search models..."
              className="mayra-input px-2.5 py-1.5 text-xs w-40"
            />
            <select
              value={catalogProviderFilter}
              onChange={(e) => setCatalogProviderFilter(e.target.value)}
              className="mayra-input px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Providers</option>
              <option value="gemini">Gemini</option>
              <option value="groq">Groq</option>
              <option value="openrouter">OpenRouter</option>
              <option value="grok">xAI Grok</option>
              <option value="ollama">Ollama</option>
              <option value="custom_openai">Custom</option>
            </select>
            <select
              value={catalogTierFilter}
              onChange={(e) => setCatalogTierFilter(e.target.value)}
              className="mayra-input px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Tiers</option>
              <option value="free">Free</option>
              <option value="local">Local</option>
              <option value="paid">Paid</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b text-[11px]" style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}>
                <th className="py-2 pr-3">Model</th>
                <th className="py-2 pr-3">Provider</th>
                <th className="py-2 pr-3">Tier</th>
                <th className="py-2 pr-3">Context</th>
                <th className="py-2 pr-3">Capabilities</th>
                <th className="py-2 pr-3">Status / Notes</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredModels.map((entry: ModelCatalogEntry) => (
                <tr key={`${entry.providerId}:${entry.id}`} className="border-b" style={{ borderColor: "var(--m-border)" }}>
                  <td className="py-2 pr-3 font-medium">
                    <div>{entry.label}</div>
                    <div className="text-[10px] font-mono-tabular opacity-60">{entry.id}</div>
                  </td>
                  <td className="py-2 pr-3">{entry.providerLabel}</td>
                  <td className="py-2 pr-3">
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${PRICING_BADGE_STYLES[entry.pricingTier]}`}>
                      {entry.pricingTier}
                    </span>
                  </td>
                  <td className="py-2 pr-3 font-mono-tabular">
                    {Math.round(entry.contextWindow / 1000)}k
                  </td>
                  <td className="py-2 pr-3 text-[11px]">
                    {entry.supportsTools ? "Tools" : "Text"}
                    {entry.supportsVision ? " · Vision" : ""}
                  </td>
                  <td className="py-2 pr-3 text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {entry.available ? "Available" : "Blocked/Missing"} · {entry.rateLimitNote}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      disabled={!entry.available}
                      onClick={() => {
                        if (entry.providerId === "gemini") onSelectGeminiModel(entry.id);
                        if (entry.providerId === "groq") onSelectGroqModel(entry.id);
                        if (entry.providerId === "openrouter") setOpenrouterModelDraft(entry.id);
                        if (entry.providerId === "grok") setGrokModelDraft(entry.id);
                        if (entry.providerId === "ollama") setOllamaModelDraft(entry.id);
                        void handleActivateProvider(entry.providerId, entry.id);
                      }}
                      className="mayra-card px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      Use
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
