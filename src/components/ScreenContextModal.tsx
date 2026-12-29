import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  FileText,
  Languages,
  Laptop,
  Maximize2,
  Monitor,
  OctagonX,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { ScreenContextCaptureResult } from "../lib/desktopBridge";
import { LanguageId } from "../types/mayra";

interface ScreenContextModalProps {
  open: boolean;
  screenContextEnabled: boolean;
  helperConnected: boolean;
  capture: ScreenContextCaptureResult | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onEnableAndCapture: () => void;
  onCaptureFullScreen: () => void;
  onCaptureRegion: () => void;
  onStopSharing: () => void;
  onAnalyzeCapture: (prompt: string, options?: { forceSpeak?: boolean; targetLang?: LanguageId }) => void;
}

export const ScreenContextModal: React.FC<ScreenContextModalProps> = ({
  open,
  screenContextEnabled,
  helperConnected,
  capture,
  busy,
  error,
  onClose,
  onEnableAndCapture,
  onCaptureFullScreen,
  onCaptureRegion,
  onStopSharing,
  onAnalyzeCapture,
}) => {
  const [translateTarget, setTranslateTarget] = useState<string>("Hindi / Hinglish");
  const [customPrompt, setCustomPrompt] = useState("");
  const [showOcr, setShowOcr] = useState(false);
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);
  const [diagResult, setDiagResult] = useState<{
    detectedApp?: string;
    taskContext?: string;
    errorsFound?: string[];
    rootCause?: string;
    suggestedFix?: string;
    safeCommands?: string[];
    nextSteps?: string[];
    confidence?: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeWindow = capture?.active_window_title?.trim() || "Unknown Active Window";
  const ocrText = capture?.text?.trim() || "";
  const previewSrc = capture?.image_base64
    ? `data:${capture.mime_type || "image/png"};base64,${capture.image_base64}`
    : null;

  const runStructuredDiagnosis = async () => {
    if (!capture?.image_base64 && !ocrText) return;
    setDiagBusy(true);
    setDiagError(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const gKey = window.localStorage.getItem("mayra_gemini_api_key") || "";
      if (gKey) headers["X-Gemini-Api-Key"] = gKey;
      const res = await fetch("/api/vision/context-diagnose", {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({
          imageBase64: capture?.image_base64 || "",
          mimeType: capture?.mime_type || "image/png",
          activeWindow,
          ocrText,
          language: "English",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setDiagError(data?.error || `Diagnosis failed (HTTP ${res.status})`);
        return;
      }
      setDiagResult(data.diagnosis || null);
    } catch (err) {
      setDiagError(err instanceof Error ? err.message : String(err));
    } finally {
      setDiagBusy(false);
    }
  };

  const runAction = (prompt: string, forceSpeak = false) => {
    const winContext = activeWindow ? `[Active Window: ${activeWindow}] ` : "";
    const ocrSnippet = ocrText ? `\n\n[Extracted OCR Text]:\n${ocrText.slice(0, 6000)}` : "";
    onAnalyzeCapture(`${winContext}${prompt}${ocrSnippet}`, { forceSpeak });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="mayra-panel w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border"
        style={{ borderColor: screenContextEnabled ? "rgba(244, 63, 94, 0.55)" : "var(--m-border)" }}
      >
        {/* Header with live sharing indicator */}
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
          style={{
            borderColor: "var(--m-border)",
            backgroundColor: screenContextEnabled ? "rgba(244, 63, 94, 0.1)" : "transparent",
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: screenContextEnabled ? "rgba(244, 63, 94, 0.2)" : "var(--m-accent-soft)",
                color: screenContextEnabled ? "#fb7185" : "var(--m-accent)",
              }}
            >
              <Monitor className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold">Screen Context &amp; Region Vision</h3>
                {screenContextEnabled ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                    Screen Being Shared
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-white/10" style={{ color: "var(--m-muted)" }}>
                    Off (Privacy Guard)
                  </span>
                )}
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                Active window: <span className="font-semibold text-white/90">{activeWindow}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {screenContextEnabled && (
              <button
                type="button"
                onClick={onStopSharing}
                className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <OctagonX className="w-3.5 h-3.5" />
                <span>Stop Sharing</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="mayra-card p-1.5 cursor-pointer"
              aria-label="Close Screen Context modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {!helperConnected && (
            <div className="mayra-card p-3.5 border border-amber-500/35 text-xs flex items-start gap-2.5 text-amber-200">
              <Laptop className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div className="space-y-1">
                <div className="font-bold">Kali Linux Desktop Helper offline</div>
                <div style={{ color: "var(--m-muted)" }}>
                  Start <code className="font-mono-tabular">mayra_desktop.py</code> on Kali and paste your token from{" "}
                  <code className="font-mono-tabular">~/.config/mayra/token</code> in Settings → Desktop Automation.
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mayra-card p-3 border border-rose-500/40 text-xs text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!screenContextEnabled ? (
            <div className="mayra-card p-5 text-center space-y-3">
              <ShieldCheck className="w-8 h-8 mx-auto" style={{ color: "var(--m-accent)" }} />
              <div className="space-y-1 max-w-md mx-auto">
                <div className="text-sm font-bold">Screen Context is OFF by default</div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>
                  MAYRA never captures your screen silently. Enable Screen Context only when you want Gemini Vision to inspect your full desktop or a box-selected region — with a live &ldquo;Screen Being Shared&rdquo; bar and one-click Stop anytime.
                </p>
              </div>
              <button
                type="button"
                disabled={!helperConnected || busy}
                onClick={onEnableAndCapture}
                className="mayra-accent-btn px-4 py-2 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{busy ? "Capturing..." : "Enable Screen Context & Capture Now"}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Capture controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onCaptureFullScreen}
                    className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                    <span>{busy ? "Capturing..." : "Capture Full Screen"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onCaptureRegion}
                    className="mayra-card px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{ borderColor: "var(--m-accent)" }}
                  >
                    <Maximize2 className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>Select Region (Drag Box)</span>
                  </button>
                </div>

                {capture && (
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {capture.mode === "region" ? `Region ${capture.geometry || ""}` : "Full Screen"} · {capture.tool || "scrot"} · OCR{" "}
                    {ocrText.length} chars
                  </div>
                )}
              </div>

              {/* Preview */}
              {previewSrc ? (
                <div className="mayra-card p-2.5 space-y-2">
                  <div className="max-h-64 overflow-hidden rounded-lg bg-black/50 flex items-center justify-center border border-white/10">
                    <img
                      src={previewSrc}
                      alt="Captured Kali Linux desktop context"
                      className="max-h-64 w-auto object-contain"
                    />
                  </div>

                  {ocrText && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowOcr((v) => !v)}
                        className="text-[11px] font-semibold underline cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        {showOcr ? "Hide Extracted OCR Text" : `Preview Extracted OCR Text (${ocrText.length} chars)`}
                      </button>
                      {showOcr && (
                        <pre className="mt-2 p-2.5 rounded-lg bg-black/50 border border-white/10 text-[11px] font-mono whitespace-pre-wrap max-h-32 overflow-y-auto">
                          {ocrText}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mayra-card p-6 text-center text-xs" style={{ color: "var(--m-muted)" }}>
                  Click &ldquo;Capture Full Screen&rdquo; or &ldquo;Select Region (Drag Box)&rdquo; above to capture what you want MAYRA to inspect.
                </div>
              )}

              {/* Structured Context & Terminal Error Diagnosis */}
              {capture && (
                <div className="mayra-card p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>
                      Structured Context &amp; Error Diagnosis
                    </div>
                    <button
                      type="button"
                      disabled={diagBusy}
                      onClick={() => void runStructuredDiagnosis()}
                      className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {diagBusy ? "Analyzing..." : "Diagnose Screen"}
                    </button>
                  </div>
                  {diagError && (
                    <div className="text-[11px] text-rose-400">{diagError}</div>
                  )}
                  {diagResult && (
                    <div className="space-y-2 text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                      <div className="flex flex-wrap gap-2" style={{ color: "var(--m-text)" }}>
                        <span className="font-semibold">{diagResult.detectedApp || activeWindow}</span>
                        <span aria-hidden="true">·</span>
                        <span>{diagResult.taskContext || "Desktop context analyzed"}</span>
                      </div>
                      {Array.isArray(diagResult.errorsFound) && diagResult.errorsFound.length > 0 && (
                        <div className="space-y-0.5 text-rose-400">
                          <div className="font-semibold">Errors Found:</div>
                          {diagResult.errorsFound.map((er, i) => (
                            <div key={i}>• {er}</div>
                          ))}
                        </div>
                      )}
                      {diagResult.rootCause && (
                        <div><strong style={{ color: "var(--m-text)" }}>Root Cause:</strong> {diagResult.rootCause}</div>
                      )}
                      {diagResult.suggestedFix && (
                        <div><strong style={{ color: "var(--m-text)" }}>Suggested Fix:</strong> {diagResult.suggestedFix}</div>
                      )}
                      {Array.isArray(diagResult.nextSteps) && diagResult.nextSteps.length > 0 && (
                        <div className="space-y-0.5">
                          <div className="font-semibold" style={{ color: "var(--m-text)" }}>Next Steps:</div>
                          {diagResult.nextSteps.map((st, i) => (
                            <div key={i}>• {st}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* One-click Gemini Vision Actions */}
              {capture && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>One-Click Screen Vision Actions (Gemini Vision)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          "Inspect this screenshot carefully and explain any errors, warnings, stack traces, or issues visible on screen, and tell me the exact fix."
                        )
                      }
                      className="mayra-card p-2.5 text-left hover:border-white/30 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5 text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Explain Errors</span>
                      </div>
                      <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                        Diagnose errors &amp; give exact fix steps
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        runAction("Summarize clearly what is currently visible on my screen and highlight key points.")
                      }
                      className="mayra-card p-2.5 text-left hover:border-white/30 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--m-accent)" }}>
                        <FileText className="w-3.5 h-3.5" />
                        <span>Summarize Screen</span>
                      </div>
                      <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                        Concise breakdown of active content
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          "Read the visible PDF, article, or web page content on screen aloud cleanly and naturally without markdown symbols so I can listen to it.",
                          true
                        )
                      }
                      className="mayra-card p-2.5 text-left hover:border-white/30 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5 text-emerald-300">
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Read PDF / Page Aloud</span>
                      </div>
                      <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                        Extracts &amp; speaks visible text immediately
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          `Suggest the smartest next step I should take right now based on what is open in this window (${activeWindow}).`
                        )
                      }
                      className="mayra-card p-2.5 text-left hover:border-white/30 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5 text-sky-300">
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>Suggest Next Step</span>
                      </div>
                      <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                        Actionable guidance for active window
                      </div>
                    </button>

                    <div className="mayra-card p-2.5 sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Languages className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                        <span className="text-xs font-bold">Translate Screen Text to</span>
                        <select
                          aria-label="Target translation language"
                          value={translateTarget}
                          onChange={(e) => setTranslateTarget(e.target.value)}
                          className="mayra-input px-2 py-1 text-[11px]"
                        >
                          <option value="Hindi / Hinglish">Hindi / Hinglish</option>
                          <option value="English">English</option>
                          <option value="Japanese">Japanese</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(`Translate all readable text visible on screen into ${translateTarget} accurately.`)
                        }
                        className="mayra-accent-btn px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                      >
                        Translate
                      </button>
                    </div>
                  </div>

                  {/* Custom vision prompt */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!customPrompt.trim()) return;
                      runAction(customPrompt.trim());
                      setCustomPrompt("");
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      placeholder="Ask anything about this screen or selected region..."
                      className="mayra-input flex-1 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={!customPrompt.trim()}
                      className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Ask MAYRA</span>
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
