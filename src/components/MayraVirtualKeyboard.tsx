import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, CornerDownLeft, Delete, Keyboard, Mic, MicOff, Monitor, Send, Sparkles, Trash2, X } from "lucide-react";
import { callDesktopHelper, getDesktopHelperSnapshot } from "../lib/desktopBridge";
import type { GestureCursorEventDetail } from "../lib/gestureControlEngine";

export interface MayraVirtualKeyboardProps {
  visible: boolean;
  onClose: () => void;
  onSendToChat?: (text: string) => void;
  onCursorMove?: (x: number, y: number, label: string) => void;
}

const KEY_ROWS: string[][] = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M", ".", ","],
];

const QUICK_HINGLISH = [
  "Namaste MAYRA",
  "YouTube kholo",
  "Taj Mahal photo dikhao",
  "Phone camera kholo",
  "Dance karo",
  "Auto fix karo",
];

const SHORTCUT_KEYS: Array<{ label: string; combo: string }> = [
  { label: "Ctrl+C", combo: "ctrl+c" },
  { label: "Ctrl+V", combo: "ctrl+v" },
  { label: "Ctrl+Z", combo: "ctrl+z" },
  { label: "Ctrl+A", combo: "ctrl+a" },
  { label: "Tab", combo: "Tab" },
  { label: "Esc", combo: "Escape" },
];

const SYMBOL_ROW: string[] = ["!", "@", "#", "$", "%", "&", "*", "(", ")", "-", "_", "/", "?"];

/**
 * MAYRA's own on-screen Virtual Keyboard.
 * Supports manual clicks, live AI typing animation ("mayra:vkey-type" event),
 * AI cursor pointing, gesture hover/pinch selection, configurable layouts,
 * voice dictation, and optional permitted OS desktop typing.
 */
export const MayraVirtualKeyboard: React.FC<MayraVirtualKeyboardProps> = ({
  visible,
  onClose,
  onSendToChat,
  onCursorMove,
}) => {
  const [buffer, setBuffer] = useState("");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [gestureHoverKey, setGestureHoverKey] = useState<string | null>(null);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shift, setShift] = useState(false);
  const [layoutMode, setLayoutMode] = useState<"compact" | "full">("compact");
  const [sendToDesktop, setSendToDesktop] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const keyRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const typingTimerRef = useRef<number | null>(null);
  const recRef = useRef<{ stop: () => void } | null>(null);

  const pulseKey = (label: string, moveCursor = false) => {
    const upper = label.toUpperCase();
    setActiveKey(upper);
    if (moveCursor && onCursorMove) {
      const btn = keyRefs.current[upper] || keyRefs.current["SPACE"];
      if (btn) {
        const rect = btn.getBoundingClientRect();
        onCursorMove(rect.left + rect.width / 2, rect.top + rect.height / 2, `Typing "${label}"`);
      }
    }
    window.setTimeout(() => {
      setActiveKey((cur) => (cur === upper ? null : cur));
    }, 150);
  };

  useEffect(() => {
    const stopTyping = () => {
      if (typingTimerRef.current !== null) {
        window.clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      setIsAiTyping(false);
    };

    const onAiType = (ev: Event) => {
      const detail = (ev as CustomEvent<{ text?: string; autoSend?: boolean }>).detail;
      const text = String(detail?.text || "");
      if (!text) return;
      stopTyping();
      setBuffer("");
      setIsAiTyping(true);
      let idx = 0;
      typingTimerRef.current = window.setInterval(() => {
        if (idx >= text.length) {
          stopTyping();
          if (detail?.autoSend && onSendToChat) {
            onSendToChat(text);
          }
          return;
        }
        const ch = text[idx++];
        setBuffer((prev) => prev + ch);
        pulseKey(ch === " " ? "SPACE" : ch, idx % 2 === 1);
      }, 90);
    };

    window.addEventListener("mayra:vkey-type", onAiType);
    return () => {
      stopTyping();
      window.removeEventListener("mayra:vkey-type", onAiType);
      try {
        recRef.current?.stop();
      } catch {}
    };
  }, [onSendToChat, onCursorMove]);

  // Listen to local MediaPipe hand gesture cursor for hover highlighting
  useEffect(() => {
    if (!visible) {
      setGestureHoverKey(null);
      return;
    }
    let lastHitCheck = 0;
    const onGestureCursor = (ev: Event) => {
      const now = performance.now();
      if (now - lastHitCheck < 60) return;
      lastHitCheck = now;
      const detail = (ev as CustomEvent<GestureCursorEventDetail>).detail;
      if (!detail) return;
      let hit: string | null = null;
      for (const [k, btn] of Object.entries(keyRefs.current)) {
        if (!btn) continue;
        const r = btn.getBoundingClientRect();
        if (detail.pxX >= r.left && detail.pxX <= r.right && detail.pxY >= r.top && detail.pxY <= r.bottom) {
          hit = k;
          break;
        }
      }
      setGestureHoverKey((prev) => (prev === hit ? prev : hit));
    };
    window.addEventListener("mayra:gesture-cursor", onGestureCursor);
    return () => window.removeEventListener("mayra:gesture-cursor", onGestureCursor);
  }, [visible]);

  if (!visible) return null;

  const toggleDictation = () => {
    if (dictating) {
      try {
        recRef.current?.stop();
      } catch {}
      recRef.current = null;
      setDictating(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setStatusNote("Browser voice dictation unavailable.");
      return;
    }
    const rec = new SR();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const last = e.results[e.results.length - 1]?.[0]?.transcript || "";
      if (last.trim()) {
        setBuffer((p) => (p ? `${p} ${last.trim()}` : last.trim()));
      }
    };
    rec.onerror = () => setDictating(false);
    rec.onend = () => setDictating(false);
    recRef.current = rec;
    setDictating(true);
    setStatusNote("Listening for dictation...");
    try {
      rec.start();
    } catch {
      setDictating(false);
    }
  };

  const handleShortcut = async (combo: string, label: string) => {
    setStatusNote(null);
    if (combo === "ctrl+c" && buffer) {
      try {
        await navigator.clipboard.writeText(buffer);
        setStatusNote("Copied buffer.");
      } catch {}
      return;
    }
    if (combo === "ctrl+v") {
      try {
        const txt = await navigator.clipboard.readText();
        if (txt) setBuffer((p) => p + txt);
      } catch {
        setStatusNote("Clipboard read blocked by browser.");
      }
      return;
    }
    const helper = getDesktopHelperSnapshot();
    if (helper.status === "connected" && !helper.emergencyStopped) {
      const r = await callDesktopHelper("/press_key", { key: combo });
      setStatusNote(r.ok ? `Sent ${label} to desktop.` : r.error || "Shortcut blocked.");
    } else {
      setStatusNote(`${label} requires desktop-helper online.`);
    }
  };

  const handleSendText = async () => {
    const txt = buffer.trim();
    if (!txt) return;
    if (sendToDesktop) {
      const helper = getDesktopHelperSnapshot();
      if (helper.status !== "connected" || helper.emergencyStopped) {
        setStatusNote("Desktop Helper offline — text kept in buffer.");
        return;
      }
      const r = await callDesktopHelper("/type_text", { text: txt });
      setStatusNote(r.ok ? `Typed ${txt.length} chars into focused app.` : r.error || "Typing blocked.");
      if (r.ok) setBuffer("");
      return;
    }
    if (onSendToChat) {
      onSendToChat(txt);
      setBuffer("");
    }
  };

  const handleKeyPress = (raw: string) => {
    if (raw === "BACK") {
      setBuffer((p) => p.slice(0, -1));
      pulseKey("BACK");
      return;
    }
    if (raw === "SPACE") {
      setBuffer((p) => p + " ");
      pulseKey("SPACE");
      return;
    }
    if (raw === "ENTER") {
      if (buffer.trim() && onSendToChat) {
        onSendToChat(buffer.trim());
        setBuffer("");
      }
      pulseKey("ENTER");
      return;
    }
    const ch = /[A-Z]/.test(raw) ? (shift ? raw.toUpperCase() : raw.toLowerCase()) : raw;
    setBuffer((p) => p + ch);
    pulseKey(raw);
    if (shift) setShift(false);
  };

  const handleCopy = async () => {
    if (!buffer) return;
    try {
      await navigator.clipboard.writeText(buffer);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[140] w-[min(760px,calc(100vw-1rem))] rounded-2xl border border-sky-400/50 bg-slate-950/95 backdrop-blur-xl shadow-[0_20px_70px_rgba(0,0,0,0.85)] p-3 text-slate-100"
      role="region"
      aria-label="MAYRA Virtual Keyboard"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center">
            <Keyboard className="w-4 h-4 text-sky-300" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <span>MAYRA Virtual Keyboard</span>
              {isAiTyping && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                  <Sparkles className="w-2.5 h-2.5" /> Typing live...
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Click keys or &ldquo;Test AI Typing&rdquo; to watch MAYRA type with its AI Cursor
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <button
            type="button"
            onClick={() => setLayoutMode((m) => (m === "compact" ? "full" : "compact"))}
            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-[10px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            title="Switch Compact / Full Keyboard Layout"
          >
            {layoutMode === "compact" ? "Full Layout" : "Compact"}
          </button>
          <button
            type="button"
            onClick={() => setSendToDesktop((s) => !s)}
            className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              sendToDesktop
                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                : "bg-white/5 border-white/15 text-slate-300"
            }`}
            title="Send typed text to focused desktop app via local helper"
          >
            <Monitor className="w-3 h-3" />
            <span>{sendToDesktop ? "OS App" : "Chat"}</span>
          </button>
          <button
            type="button"
            onClick={toggleDictation}
            className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              dictating
                ? "bg-rose-500/25 border-rose-400/60 text-rose-100"
                : "bg-white/5 border-white/15 text-slate-200"
            }`}
            title="Voice dictation into keyboard buffer"
          >
            {dictating ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
            <span className="hidden sm:inline">{dictating ? "Stop Mic" : "Dictate"}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("mayra:vkey-type", { detail: { text: "Hello MAYRA!" } }))
            }
            className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-[10px] font-bold text-sky-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            <span>Test AI Typing</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
            aria-label="Close Virtual Keyboard"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      {statusNote && (
        <div className="mb-2 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-400/25 text-[10px] text-sky-200">
          {statusNote}
        </div>
      )}

      {/* Live text buffer */}
      <div className="flex items-center gap-2 mb-2.5">
        <input
          type="text"
          value={buffer}
          onChange={(e) => setBuffer(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && buffer.trim() && onSendToChat) {
              onSendToChat(buffer.trim());
              setBuffer("");
            }
          }}
          placeholder="Type with keys or voice command: 'type namaste mayra'..."
          className="flex-1 rounded-lg bg-slate-900/90 border border-white/15 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
        />
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-[11px] flex items-center gap-1 cursor-pointer"
          title="Copy text"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
        </button>
        <button
          type="button"
          onClick={() => setBuffer("")}
          className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 cursor-pointer"
          title="Clear"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void handleSendText()}
          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sendToDesktop ? "Type OS" : "Send"}</span>
        </button>
      </div>

      {/* Quick phrase chips */}
      <div className="flex flex-wrap gap-1 mb-2">
        {QUICK_HINGLISH.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("mayra:vkey-type", { detail: { text: phrase } }))
            }
            className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-sky-500/25 border border-white/10 text-[10px] text-sky-200 cursor-pointer"
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* Full layout: Shortcuts + Symbols rows */}
      {layoutMode === "full" && (
        <div className="space-y-1 mb-1 select-none">
          <div className="flex flex-wrap justify-center gap-1">
            {SHORTCUT_KEYS.map((sc) => (
              <button
                key={sc.combo}
                type="button"
                data-gesture-clickable="true"
                onClick={() => void handleShortcut(sc.combo, sc.label)}
                className="px-2 py-1 rounded-md bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-400/30 text-[10px] font-semibold text-indigo-100 cursor-pointer"
              >
                {sc.label}
              </button>
            ))}
          </div>
          <div className="flex justify-center gap-1">
            {SYMBOL_ROW.map((sym) => (
              <button
                key={sym}
                type="button"
                data-gesture-clickable="true"
                onClick={() => handleKeyPress(sym)}
                className="h-7 min-w-[22px] flex-1 max-w-[44px] rounded-md border border-white/15 bg-slate-900/80 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 cursor-pointer"
              >
                {sym}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Keys */}
      <div className="space-y-1 select-none">
        {KEY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-1">
            {row.map((k) => {
              const isActive = activeKey === k.toUpperCase();
              const isHovered = gestureHoverKey === k.toUpperCase();
              const label = /[A-Z]/.test(k) ? (shift ? k : k.toLowerCase()) : k;
              return (
                <button
                  key={k}
                  data-gesture-clickable="true"
                  ref={(el) => {
                    keyRefs.current[k.toUpperCase()] = el;
                  }}
                  type="button"
                  onClick={() => handleKeyPress(k)}
                  className={`h-8 sm:h-9 min-w-[28px] sm:min-w-[44px] flex-1 max-w-[60px] rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-sky-400 text-slate-950 border-sky-200 scale-95 shadow-[0_0_16px_rgba(56,189,248,0.85)]"
                      : isHovered
                        ? "bg-cyan-500/35 text-white border-cyan-300 ring-2 ring-cyan-300/70"
                        : "bg-slate-900/90 text-slate-100 border-white/15 hover:bg-slate-800 hover:border-sky-400/50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ))}
        <div className="flex justify-center gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => setShift((s) => !s)}
            className={`h-9 px-3 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              shift
                ? "bg-sky-500/30 border-sky-300 text-sky-100"
                : "bg-slate-900/90 border-white/15 text-slate-300 hover:bg-slate-800"
            }`}
          >
            Shift
          </button>
          <button
            ref={(el) => {
              keyRefs.current["SPACE"] = el;
            }}
            type="button"
            onClick={() => handleKeyPress("SPACE")}
            className={`h-9 flex-1 max-w-[300px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
              activeKey === "SPACE"
                ? "bg-sky-400 text-slate-950 border-sky-200 scale-95"
                : "bg-slate-900/90 text-slate-200 border-white/15 hover:bg-slate-800"
            }`}
          >
            Space
          </button>
          <button
            type="button"
            onClick={() => handleKeyPress("BACK")}
            className="h-9 px-3 rounded-lg border border-white/15 bg-slate-900/90 hover:bg-slate-800 text-slate-200 flex items-center gap-1 text-[11px] cursor-pointer"
          >
            <Delete className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleKeyPress("ENTER")}
            className="h-9 px-3.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100 flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>Enter</span>
          </button>
        </div>
      </div>
    </div>
  );
};
