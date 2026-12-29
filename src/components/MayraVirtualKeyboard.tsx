import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, CornerDownLeft, Delete, Keyboard, Send, Sparkles, Trash2, X } from "lucide-react";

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

/**
 * MAYRA's own on-screen Virtual Keyboard.
 * Supports manual clicks, live AI typing animation ("mayra:vkey-type" event),
 * AI cursor pointing at pressed keys, and 1-click Send to Chat or Copy.
 */
export const MayraVirtualKeyboard: React.FC<MayraVirtualKeyboardProps> = ({
  visible,
  onClose,
  onSendToChat,
  onCursorMove,
}) => {
  const [buffer, setBuffer] = useState("");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shift, setShift] = useState(false);
  const keyRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const typingTimerRef = useRef<number | null>(null);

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
    };
  }, [onSendToChat, onCursorMove]);

  if (!visible) return null;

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
        <div className="flex items-center gap-1.5">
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
          onClick={() => {
            if (buffer.trim() && onSendToChat) {
              onSendToChat(buffer.trim());
              setBuffer("");
            }
          }}
          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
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

      {/* Keys */}
      <div className="space-y-1 select-none">
        {KEY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-1">
            {row.map((k) => {
              const isActive = activeKey === k.toUpperCase();
              const label = /[A-Z]/.test(k) ? (shift ? k : k.toLowerCase()) : k;
              return (
                <button
                  key={k}
                  ref={(el) => {
                    keyRefs.current[k.toUpperCase()] = el;
                  }}
                  type="button"
                  onClick={() => handleKeyPress(k)}
                  className={`h-8 sm:h-9 min-w-[28px] sm:min-w-[44px] flex-1 max-w-[60px] rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-sky-400 text-slate-950 border-sky-200 scale-95 shadow-[0_0_16px_rgba(56,189,248,0.85)]"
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
