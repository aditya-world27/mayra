import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clipboard,
  Copy,
  Languages,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  ClipboardHistoryItem,
  desktopBridge,
  getLocalClipboardCache,
  looksLikeSecretClient,
  saveLocalClipboardCache,
  useDesktopBridgeStatus,
} from "../lib/desktopBridge";

export type ClipboardAiOperation = "clean" | "translate" | "summarize";

interface ClipboardToolsModalProps {
  open: boolean;
  onClose: () => void;
  onProcessWithAi: (op: ClipboardAiOperation, text: string, targetLang?: string) => Promise<string>;
  onSendToChat: (prompt: string) => void;
}

export const ClipboardToolsModal: React.FC<ClipboardToolsModalProps> = ({
  open,
  onClose,
  onProcessWithAi,
  onSendToChat,
}) => {
  const snap = useDesktopBridgeStatus();
  const [clipboardText, setClipboardText] = useState("");
  const [aiResult, setAiResult] = useState("");
  const [translateTarget, setTranslateTarget] = useState("English");
  const [history, setHistory] = useState<ClipboardHistoryItem[]>(() => getLocalClipboardCache());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState<ClipboardAiOperation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedBack, setCopiedBack] = useState(false);

  const clipboardEnabled = Boolean(snap.health?.clipboard_enabled);

  const refreshHistory = async () => {
    if (snap.status !== "connected" || !clipboardEnabled) {
      setHistory(getLocalClipboardCache());
      return;
    }
    const res = await desktopBridge.getClipboardHistory();
    if (res.ok && res.data?.items) {
      setHistory(res.data.items);
    }
  };

  useEffect(() => {
    if (open) {
      setError(null);
      setStatusMsg(null);
      void refreshHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, snap.status, clipboardEnabled]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleEnableClipboard = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await desktopBridge.updateConfig({ clipboard_enabled: true });
      if (!res.ok) {
        setError(res.error || "Could not enable Clipboard Tools");
      } else {
        setStatusMsg("Clipboard Tools enabled (local-only, secret-filtered).");
        await handleReadClipboard();
        await refreshHistory();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDisableClipboard = async () => {
    setBusy(true);
    try {
      await desktopBridge.updateConfig({ clipboard_enabled: false });
      setStatusMsg("Clipboard Tools turned OFF.");
    } finally {
      setBusy(false);
    }
  };

  const handleReadClipboard = async () => {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await desktopBridge.readClipboard();
      if (!res.ok) {
        setError(res.error || "Could not read Kali clipboard.");
        return;
      }
      const txt = res.data?.text || "";
      const clientSecret = looksLikeSecretClient(txt);
      if (clientSecret) {
        setError(`Blocked for privacy: detected ${clientSecret}.`);
        return;
      }
      setClipboardText(txt);
      setStatusMsg(txt ? `Read ${txt.length} chars from Kali clipboard.` : "Kali clipboard is currently empty.");
      await refreshHistory();
    } finally {
      setBusy(false);
    }
  };

  const handleRunAi = async (op: ClipboardAiOperation) => {
    const source = clipboardText.trim();
    if (!source) {
      setError("Read or paste non-secret text first.");
      return;
    }
    const secretHit = looksLikeSecretClient(source);
    if (secretHit) {
      setError(`Refused to send to AI: detected ${secretHit}.`);
      return;
    }
    setAiBusy(op);
    setError(null);
    setStatusMsg(null);
    try {
      const output = await onProcessWithAi(op, source, translateTarget);
      setAiResult(output);
      setStatusMsg(
        op === "clean"
          ? "Cleaned formatting with AI."
          : op === "translate"
            ? `Translated to ${translateTarget}.`
            : "Summarized clipboard content."
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "AI clipboard processing failed");
    } finally {
      setAiBusy(null);
    }
  };

  const handleWriteBack = async (textToWrite: string) => {
    if (!textToWrite.trim()) return;
    setError(null);
    if (snap.status === "connected" && clipboardEnabled) {
      const res = await desktopBridge.writeClipboard(textToWrite);
      if (!res.ok) {
        setError(res.error || "Failed to write to Kali clipboard.");
        return;
      }
      await refreshHistory();
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(textToWrite);
    }
    setCopiedBack(true);
    setStatusMsg("Copied result back to Kali clipboard.");
    window.setTimeout(() => setCopiedBack(false), 1800);
  };

  const handleClearHistory = async () => {
    setBusy(true);
    setError(null);
    try {
      if (snap.status === "connected") {
        await desktopBridge.clearClipboardHistory();
      } else {
        saveLocalClipboardCache([]);
      }
      setHistory([]);
      setStatusMsg("Cleared local clipboard history.");
    } finally {
      setBusy(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter((item) => item.text.toLowerCase().includes(q));
  }, [history, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mayra-panel w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: "var(--m-border)" }}>
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: "var(--m-accent-soft)", color: "var(--m-accent)" }}
            >
              <Clipboard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Kali Clipboard Tools &amp; Local History</h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Last 50 entries local-only · Passwords, API keys, JWTs, private keys &amp; cards excluded
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {snap.status === "connected" && clipboardEnabled && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDisableClipboard()}
                className="mayra-card px-2.5 py-1 text-[11px] font-semibold text-rose-300 cursor-pointer"
              >
                Turn Off
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="mayra-card p-1.5 cursor-pointer"
              aria-label="Close Clipboard Tools"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {!clipboardEnabled && snap.status === "connected" && (
            <div className="mayra-card p-4 border border-sky-500/35 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 max-w-lg">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--m-accent)" }} />
                <div className="text-xs space-y-0.5">
                  <div className="font-bold">Clipboard reading &amp; monitoring is OFF by default</div>
                  <div style={{ color: "var(--m-muted)" }}>
                    Enable it to read/write your Kali X11 clipboard and keep a secret-filtered 50-item local history.
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleEnableClipboard()}
                className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                Enable Clipboard Tools
              </button>
            </div>
          )}

          {error && (
            <div className="mayra-card p-3 border border-rose-500/40 text-xs text-rose-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {statusMsg && !error && (
            <div className="mayra-card px-3 py-2 text-xs text-emerald-300 border border-emerald-500/30 flex items-center gap-2">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Active Clipboard + AI Actions */}
          <div className="mayra-card p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">Active Clipboard Text</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy || snap.status !== "connected" || !clipboardEnabled}
                  onClick={() => void handleReadClipboard()}
                  className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                  <span>Read Kali Clipboard</span>
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={clipboardText}
              onChange={(e) => setClipboardText(e.target.value)}
              placeholder="Click 'Read Kali Clipboard' or paste text here to clean, translate, or summarize..."
              className="mayra-input w-full p-2.5 text-xs font-mono leading-relaxed"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={aiBusy !== null || !clipboardText.trim()}
                onClick={() => void handleRunAi("clean")}
                className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>{aiBusy === "clean" ? "Cleaning..." : "AI Clean Text"}</span>
              </button>

              <button
                type="button"
                disabled={aiBusy !== null || !clipboardText.trim()}
                onClick={() => void handleRunAi("summarize")}
                className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>{aiBusy === "summarize" ? "Summarizing..." : "AI Summarize"}</span>
              </button>

              <div className="flex items-center gap-1.5 mayra-panel px-2 py-1">
                <Languages className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <select
                  aria-label="Translate clipboard language"
                  value={translateTarget}
                  onChange={(e) => setTranslateTarget(e.target.value)}
                  className="bg-transparent text-xs focus:outline-none"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Hinglish">Hinglish</option>
                  <option value="Japanese">Japanese</option>
                </select>
                <button
                  type="button"
                  disabled={aiBusy !== null || !clipboardText.trim()}
                  onClick={() => void handleRunAi("translate")}
                  className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-45"
                >
                  {aiBusy === "translate" ? "..." : "Translate"}
                </button>
              </div>
            </div>

            {aiResult && (
              <div className="mayra-panel p-3 space-y-2 border border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold" style={{ color: "var(--m-accent)" }}>
                    AI Output
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleWriteBack(aiResult)}
                      className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedBack ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedBack ? "Copied to Kali" : "Copy to Kali Clipboard"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSendToChat(`Here is my clipboard note & MAYRA summary:\n\n${aiResult}`);
                        onClose();
                      }}
                      className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>Open in Chat</span>
                    </button>
                  </div>
                </div>
                <pre className="text-xs whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                  {aiResult}
                </pre>
              </div>
            )}
          </div>

          {/* Local History (last 50, secret-filtered) */}
          <div className="mayra-card p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold">
                Local Clipboard History ({filteredHistory.length} / 50)
              </div>
              <div className="flex items-center gap-2">
                <div className="mayra-input px-2.5 py-1 flex items-center gap-1.5">
                  <Search className="w-3 h-3 opacity-60" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter history..."
                    className="bg-transparent text-[11px] focus:outline-none w-36"
                  />
                </div>
                <button
                  type="button"
                  disabled={history.length === 0 || busy}
                  onClick={() => void handleClearHistory()}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="text-[11px] py-4 text-center" style={{ color: "var(--m-muted)" }}>
                {clipboardEnabled
                  ? "No non-secret clipboard entries recorded yet."
                  : "Enable Clipboard Tools above to capture non-secret local clipboard history."}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="mayra-panel px-3 py-2 flex items-start justify-between gap-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setClipboardText(item.text)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="truncate font-mono text-[11px]">{item.preview || item.text}</div>
                      <div className="text-[10px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                        {item.chars} chars · {new Date(item.captured_at).toLocaleTimeString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleWriteBack(item.text)}
                      className="mayra-card px-2 py-1 text-[10px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                      title="Copy back to Kali clipboard"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="text-[10px] flex items-center gap-1.5 pt-1" style={{ color: "var(--m-muted)" }}>
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>
                Stored strictly locally (~/.config/mayra/clipboard_history.json &amp; browser localStorage). Secrets are never stored or sent to AI.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
