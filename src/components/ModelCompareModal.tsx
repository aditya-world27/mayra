import React, { useEffect, useState } from "react";
import { GitCompare, Loader2, Play, Sparkles, X, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useAuth } from "../lib/authContext";
import { ProviderId } from "../types/mayra";

interface CompareTarget {
  providerId: string;
  modelId: string;
  label: string;
}

interface CompareResultItem {
  providerId: string;
  modelId: string;
  ok: boolean;
  latencyMs: number;
  tokensEstimate?: number;
  text: string;
  error?: string;
}

interface ModelCompareModalProps {
  open: boolean;
  onClose: () => void;
  initialPrompt?: string;
  currentProvider: ProviderId;
  currentGeminiModel: string;
  currentGroqModel: string;
  onUseOutput?: (text: string, providerLabel: string) => void;
}

export const ModelCompareModal: React.FC<ModelCompareModalProps> = ({
  open,
  onClose,
  initialPrompt = "",
  currentProvider,
  currentGeminiModel,
  currentGroqModel,
  onUseOutput,
}) => {
  const { getAuthHeaders } = useAuth();
  const [prompt, setPrompt] = useState(initialPrompt);
  const [catalogOptions, setCatalogOptions] = useState<CompareTarget[]>([]);
  const [selectedTargets, setSelectedTargets] = useState<CompareTarget[]>([]);
  const [running, setRunning] = useState(false);
  const [routingMode, setRoutingMode] = useState<string>("free_only");
  const [results, setResults] = useState<CompareResultItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialPrompt && !prompt) {
      setPrompt(initialPrompt);
    }
  }, [open, initialPrompt, prompt]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch("/api/providers/health", {
          credentials: "include",
          headers,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          routingMode?: string;
          providers?: Array<{
            id: string;
            name: string;
            configured: boolean;
            models?: Array<{ id: string; label: string; pricingTier?: string }>;
          }>;
        };
        if (cancelled) return;
        if (data.routingMode) setRoutingMode(data.routingMode);
        const opts: CompareTarget[] = [];
        for (const p of data.providers || []) {
          for (const m of (p.models || []).slice(0, 4)) {
            opts.push({
              providerId: p.id,
              modelId: m.id,
              label: `${p.name} · ${m.label || m.id}${m.pricingTier === "paid" ? " (Paid)" : ""}`,
            });
          }
        }
        if (opts.length === 0) {
          opts.push(
            { providerId: "gemini", modelId: currentGeminiModel, label: `Gemini · ${currentGeminiModel}` },
            { providerId: "groq", modelId: currentGroqModel, label: `Groq · ${currentGroqModel}` }
          );
        }
        setCatalogOptions(opts);
        setSelectedTargets((prev) => {
          if (prev.length > 0) return prev;
          const defaults: CompareTarget[] = [];
          const cur =
            opts.find(
              (o) =>
                o.providerId === currentProvider &&
                (o.modelId === currentGeminiModel || o.modelId === currentGroqModel)
            ) || opts[0];
          if (cur) defaults.push(cur);
          const second = opts.find((o) => o.providerId !== cur?.providerId);
          if (second) defaults.push(second);
          return defaults;
        });
      } catch {
        // Fallback options
        const fallback: CompareTarget[] = [
          { providerId: "gemini", modelId: currentGeminiModel, label: `Gemini · ${currentGeminiModel}` },
          { providerId: "groq", modelId: currentGroqModel, label: `Groq · ${currentGroqModel}` },
        ];
        setCatalogOptions(fallback);
        setSelectedTargets(fallback);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, getAuthHeaders, currentProvider, currentGeminiModel, currentGroqModel]);

  if (!open) return null;

  const toggleTarget = (opt: CompareTarget) => {
    const key = `${opt.providerId}::${opt.modelId}`;
    setSelectedTargets((prev) => {
      const exists = prev.some((t) => `${t.providerId}::${t.modelId}` === key);
      if (exists) return prev.filter((t) => `${t.providerId}::${t.modelId}` !== key);
      if (prev.length >= 4) return [...prev.slice(1), opt];
      return [...prev, opt];
    });
  };

  const handleRunCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || selectedTargets.length === 0) return;
    setRunning(true);
    setError(null);
    setResults([]);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/ai/compare", {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          targets: selectedTargets.map((t) => ({
            providerId: t.providerId,
            modelId: t.modelId,
          })),
        }),
      });
      const data = (await res.json()) as {
        results?: CompareResultItem[];
        routingMode?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Comparison failed");
      if (data.routingMode) setRoutingMode(data.routingMode);
      setResults(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="mayra-panel w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden border"
        style={{ borderColor: "var(--m-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="p-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: "var(--m-border)" }}
        >
          <div className="flex items-center gap-2.5">
            <GitCompare className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <div>
              <h3 className="text-sm font-extrabold">Multi-Model Side-by-Side Comparison</h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Compare up to 4 models simultaneously · Policy: <span className="font-semibold">{routingMode}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 mayra-card cursor-pointer"
            aria-label="Close comparison"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <form onSubmit={handleRunCompare} className="space-y-3">
            <div>
              <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--m-muted)" }}>
                Select Models to Compare ({selectedTargets.length}/4 selected)
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 mayra-card">
                {catalogOptions.map((opt) => {
                  const active = selectedTargets.some(
                    (t) => t.providerId === opt.providerId && t.modelId === opt.modelId
                  );
                  return (
                    <button
                      key={`${opt.providerId}::${opt.modelId}`}
                      type="button"
                      onClick={() => toggleTarget(opt)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                        active ? "mayra-accent-btn" : "mayra-panel hover:opacity-90"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Enter a prompt to test across all selected models..."
                className="mayra-input flex-1 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={running || !prompt.trim() || selectedTargets.length === 0}
                className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>{running ? "Comparing..." : "Run Comparison"}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="mayra-card p-3 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {results.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {results.map((r, idx) => (
                <div key={`${r.providerId}-${r.modelId}-${idx}`} className="mayra-card p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: "var(--m-border)" }}>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate flex items-center gap-1.5">
                        {r.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <span>{r.providerId.toUpperCase()}</span>
                        <span style={{ color: "var(--m-muted)" }}>·</span>
                        <span className="truncate font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                          {r.modelId}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                      {r.latencyMs}ms{r.tokensEstimate ? ` · ~${r.tokensEstimate} tok` : ""}
                    </div>
                  </div>

                  {r.ok ? (
                    <div className="text-xs leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto flex-1">
                      {r.text}
                    </div>
                  ) : (
                    <div className="text-xs text-amber-300 flex-1">
                      {r.error || "Unable to complete request."}
                    </div>
                  )}

                  {r.ok && onUseOutput && (
                    <div className="pt-2 border-t flex justify-end" style={{ borderColor: "var(--m-border)" }}>
                      <button
                        type="button"
                        onClick={() => {
                          onUseOutput(r.text, `${r.providerId}/${r.modelId}`);
                          onClose();
                        }}
                        className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Insert into Chat</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
