import React, { useMemo, useState } from "react";
import { Check, Copy, Mic, Play, Search, Sparkles } from "lucide-react";
import {
  POWER_500_CATEGORIES,
  POWER_500_COUNT,
  POWER_FEATURES_500,
  Power500Category,
  PowerFeature500,
} from "../lib/powerFeatures500";

interface VoiceCommands520PanelProps {
  onExecute: (feature: PowerFeature500) => void;
  onSpeakText?: (text: string) => void;
}

export const VoiceCommands520Panel: React.FC<VoiceCommands520PanelProps> = ({
  onExecute,
  onSpeakText,
}) => {
  const [cat, setCat] = useState<Power500Category>("all");
  const [q, setQ] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastRanId, setLastRanId] = useState<string | null>(null);
  const [limit, setLimit] = useState(60);

  const filtered = useMemo(() => {
    const clean = q.trim().toLowerCase();
    return POWER_FEATURES_500.filter((item) => {
      if (cat !== "all" && item.category !== cat) return false;
      if (!clean) return true;
      return (
        item.title.toLowerCase().includes(clean) ||
        item.desc.toLowerCase().includes(clean) ||
        item.voiceTriggers.some((t) => t.toLowerCase().includes(clean))
      );
    });
  }, [cat, q]);

  const visible = filtered.slice(0, limit);

  const handleCopy = (item: PowerFeature500) => {
    const phrase = item.voiceTriggers[0] || item.title;
    void navigator.clipboard?.writeText(`Mayra ${phrase}`);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRun = (item: PowerFeature500) => {
    setLastRanId(item.id);
    onExecute(item);
    window.setTimeout(() => setLastRanId(null), 1200);
  };

  return (
    <div className="mayra-panel p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-300" />
            <h2 className="text-base font-bold">
              {POWER_500_COUNT}+ Executable Voice Commands
            </h2>
          </div>
          <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
            Bolkar turant chalao (&ldquo;Mayra next song&rdquo;, &ldquo;open terminal&rdquo;, &ldquo;monsoon mode&rdquo;, &ldquo;hunter mode&rdquo;, &ldquo;organize downloads&rdquo;) ya direct click karo.
          </p>
        </div>

        <div className="mayra-input flex items-center gap-2 px-3 py-1.5 w-full sm:w-72">
          <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(60);
            }}
            placeholder={`Search ${POWER_500_COUNT} voice commands...`}
            className="flex-1 bg-transparent text-xs focus:outline-none min-w-0"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {POWER_500_CATEGORIES.map((c) => {
          const active = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCat(c.id);
                setLimit(60);
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? "var(--m-accent-soft)" : "var(--m-card)",
                borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                color: "var(--m-text)",
              }}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
        Showing {visible.length} of {filtered.length} matching voice-ready commands
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {visible.map((item) => {
          const primaryTrigger = item.voiceTriggers[0] || item.title.toLowerCase();
          const ran = lastRanId === item.id;
          const copied = copiedId === item.id;
          return (
            <div
              key={item.id}
              className="mayra-card p-3 flex flex-col justify-between gap-2 transition-colors hover:border-cyan-400/40"
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold leading-snug">
                    <span className="opacity-45 font-mono-tabular mr-1.5">
                      #{String(item.num).padStart(3, "0")}
                    </span>
                    {item.title}
                  </div>
                  <span className="text-[10px] opacity-60 uppercase shrink-0">
                    {item.category.replace("_", " ")}
                  </span>
                </div>
                <p className="text-[11px] line-clamp-2" style={{ color: "var(--m-muted)" }}>
                  {item.desc}
                </p>
                <div className="text-[10px] text-cyan-300/85 flex items-center gap-1 pt-0.5">
                  <Mic className="w-3 h-3 shrink-0" />
                  <span className="truncate">&ldquo;Mayra {primaryTrigger}&rdquo;</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleRun(item)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: ran ? "rgba(16,185,129,0.22)" : "var(--m-accent-soft)",
                    color: ran ? "#6ee7b7" : "var(--m-text)",
                    border: "1px solid var(--m-border)",
                  }}
                >
                  {ran ? <Check className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{ran ? "Executed" : "Run"}</span>
                </button>
                {onSpeakText && (
                  <button
                    type="button"
                    onClick={() => onSpeakText(primaryTrigger)}
                    className="px-2 py-1.5 rounded-lg mayra-card text-[11px] cursor-pointer"
                    title="Hear voice trigger phrase"
                  >
                    <Mic className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className="px-2 py-1.5 rounded-lg mayra-card text-[11px] cursor-pointer"
                  title="Copy voice command"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length > limit && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setLimit((n) => n + 90)}
            className="px-4 py-2 rounded-lg mayra-card text-xs font-semibold cursor-pointer hover:border-cyan-400/50"
          >
            Load more ({filtered.length - limit} remaining)
          </button>
        </div>
      )}
    </div>
  );
};
