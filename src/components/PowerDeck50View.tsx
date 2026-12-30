import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Calculator,
  Check,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Flame,
  Ghost,
  Globe,
  Hash,
  KeyRound,
  Music,
  Pause,
  Play,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Star,
  Terminal,
  Timer,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import { playHauntedActivationSting } from "../lib/hauntedAudio";
import { playFridayChime } from "../lib/clapDetector";
import { EXTRA_POWER_FEATURES_100, ExtraPowerFeature } from "../lib/extraPowerFeatures100";
import { VoiceCommands520Panel } from "./VoiceCommands520Panel";
import { POWER_500_COUNT, PowerFeature500 } from "../lib/powerFeatures500";

export type FeatureCategory = "all" | "ai" | "productivity" | "calculators" | "dev" | "system";

export interface PowerFeatureItem {
  id: string;
  num: number;
  title: string;
  desc: string;
  category: Exclude<FeatureCategory, "all">;
}

export const POWER_FEATURES_50: PowerFeatureItem[] = [
  // 1-10: AI & Instant Actions
  { id: "yt_play", num: 1, title: "YouTube Song Player", desc: "Play any song or video instantly", category: "ai" },
  { id: "flipkart_search", num: 2, title: "Flipkart Search", desc: "Instant product search launcher", category: "ai" },
  { id: "amazon_search", num: 3, title: "Amazon Search", desc: "Search deals & gadgets fast", category: "ai" },
  { id: "google_search", num: 4, title: "Google Instant Search", desc: "Direct browser search query", category: "ai" },
  { id: "prompt_enhancer", num: 5, title: "Prompt Enhancer", desc: "Upgrade rough prompts for AI", category: "ai" },
  { id: "hinglish_en", num: 6, title: "Hinglish → English", desc: "Ask AI to polish Hinglish text", category: "ai" },
  { id: "tldr_summary", num: 7, title: "TL;DR Summarizer", desc: "Summarize long notes in bullets", category: "ai" },
  { id: "email_writer", num: 8, title: "Smart Email Writer", desc: "Draft crisp professional emails", category: "ai" },
  { id: "code_explainer", num: 9, title: "Code Explainer", desc: "Explain any code snippet simply", category: "ai" },
  { id: "bug_finder", num: 10, title: "Bug Hunter Prompt", desc: "Diagnose errors & suggest fixes", category: "ai" },

  // 11-20: Productivity & Focus
  { id: "pomodoro", num: 11, title: "Pomodoro Focus Timer", desc: "25m focus / 5m break live timer", category: "productivity" },
  { id: "stopwatch", num: 12, title: "Stopwatch + Laps", desc: "Precision timer with lap records", category: "productivity" },
  { id: "daily_streak", num: 13, title: "Daily Streak Counter", desc: "Track daily wins in browser", category: "productivity" },
  { id: "scratchpad", num: 14, title: "Auto-Save Scratchpad", desc: "Instant persistent quick notes", category: "productivity" },
  { id: "habit_check", num: 15, title: "5-Habit Checklist", desc: "Quick daily routine tracker", category: "productivity" },
  { id: "reading_time", num: 16, title: "Reading Time Estimator", desc: "Estimate read & speak duration", category: "productivity" },
  { id: "word_counter", num: 17, title: "Word & Char Counter", desc: "Live words, lines & chars count", category: "productivity" },
  { id: "case_conv", num: 18, title: "Text Case Converter", desc: "UPPER, lower, Title, camelCase", category: "productivity" },
  { id: "text_clean", num: 19, title: "Line Dedupe & Trim", desc: "Remove blank & duplicate lines", category: "productivity" },
  { id: "coin_dice", num: 20, title: "Coin Flip & Dice", desc: "Instant random decision helper", category: "productivity" },

  // 21-30: Calculators & Converters
  { id: "math_calc", num: 21, title: "Quick Math Calculator", desc: "Safe arithmetic expression eval", category: "calculators" },
  { id: "emi_calc", num: 22, title: "EMI Loan Calculator", desc: "Monthly payment & total interest", category: "calculators" },
  { id: "age_calc", num: 23, title: "Age Calculator", desc: "Exact years, months & days", category: "calculators" },
  { id: "bmi_calc", num: 24, title: "BMI Health Calculator", desc: "Body mass index & category", category: "calculators" },
  { id: "pct_calc", num: 25, title: "Percentage Calculator", desc: "Find X% of Y or % change", category: "calculators" },
  { id: "unit_conv", num: 26, title: "Unit Converter", desc: "km/mi, kg/lb, °C/°F instant", category: "calculators" },
  { id: "bill_split", num: 27, title: "Tip & Split Bill", desc: "Split expenses fairly with friends", category: "calculators" },
  { id: "discount_calc", num: 28, title: "Discount Calculator", desc: "Final sale price & savings", category: "calculators" },
  { id: "data_conv", num: 29, title: "Data Size Converter", desc: "KB, MB, GB, TB conversions", category: "calculators" },
  { id: "world_clock", num: 30, title: "Live World Clock", desc: "India, Japan, US, UK, Dubai", category: "calculators" },

  // 31-40: Developer & Cyber Utilities
  { id: "pass_gen", num: 31, title: "Password Generator", desc: "Cryptographic random passwords", category: "dev" },
  { id: "pass_strength", num: 32, title: "Password Strength Check", desc: "Entropy & weakness score", category: "dev" },
  { id: "uuid_gen", num: 33, title: "UUID v4 Generator", desc: "Generate batch unique IDs", category: "dev" },
  { id: "base64_tool", num: 34, title: "Base64 Encode/Decode", desc: "UTF-8 safe base64 utility", category: "dev" },
  { id: "url_tool", num: 35, title: "URL Encode/Decode", desc: "Query-safe percent encoding", category: "dev" },
  { id: "json_fmt", num: 36, title: "JSON Formatter", desc: "Pretty-print & validate JSON", category: "dev" },
  { id: "jwt_decode", num: 37, title: "JWT Payload Decoder", desc: "Inspect header & claims offline", category: "dev" },
  { id: "sha256_hash", num: 38, title: "SHA-256 Hasher", desc: "Web Crypto digest generator", category: "dev" },
  { id: "regex_test", num: 39, title: "Regex Live Tester", desc: "Highlight matches in real time", category: "dev" },
  { id: "unix_ts", num: 40, title: "Unix Timestamp Tool", desc: "Epoch seconds ↔ readable date", category: "dev" },

  // 41-50: Web, Voice & System Studio
  { id: "web_launchpad", num: 41, title: "Quick Web Launchpad", desc: "GitHub, Gmail, YouTube, Spotify", category: "system" },
  { id: "hunter_sting", num: 42, title: "Hunter Voice Sting", desc: "Trigger horror sound effect", category: "system" },
  { id: "normal_chime", num: 43, title: "MAYRA Wake Chime", desc: "Play futuristic activation tone", category: "system" },
  { id: "focus_noise", num: 44, title: "Focus Brown Noise", desc: "Deep ambient noise toggle", category: "system" },
  { id: "tts_reader", num: 45, title: "Instant Text Reader", desc: "Read any pasted text aloud", category: "system" },
  { id: "clipboard_clean", num: 46, title: "Clipboard Cleaner", desc: "Strip extra whitespace & copy", category: "system" },
  { id: "qr_gen", num: 47, title: "QR Code Generator", desc: "Create shareable QR links", category: "system" },
  { id: "sys_info", num: 48, title: "Device & Screen Info", desc: "Browser, cores, resolution, OS", category: "system" },
  { id: "net_status", num: 49, title: "Network Status Check", desc: "Online status & connection info", category: "system" },
  { id: "boot_cleanup", num: 50, title: "PC Boot Cleanup Cmd", desc: "Copy old-app delete + autostart", category: "system" },
  { id: "csv_analyzer", num: 51, title: "CSV / Spreadsheet Analyzer", desc: "Upload/paste CSV for instant column stats & AI summary", category: "productivity" },
];

interface PowerDeck50ViewProps {
  onRunPrompt: (prompt: string) => void;
  onSpeakText: (text: string) => void;
  onToggleHauntedMode?: () => void;
  onExecuteFeature500?: (feature: PowerFeature500) => void;
  hauntedMode?: boolean;
}

const ALL_POWER_FEATURES_150: PowerFeatureItem[] = [
  ...POWER_FEATURES_50,
  ...EXTRA_POWER_FEATURES_100.map((x) => ({
    id: x.id,
    num: x.num,
    title: x.title,
    desc: x.desc,
    category: x.category,
  })),
];

const EXTRA_MAP = new Map<string, ExtraPowerFeature>(
  EXTRA_POWER_FEATURES_100.map((x) => [x.id, x])
);

const CAT_LABELS: Array<{ id: FeatureCategory; label: string }> = [
  { id: "all", label: "All 150" },
  { id: "ai", label: "AI & Search (30)" },
  { id: "productivity", label: "Productivity (30)" },
  { id: "calculators", label: "Calculators (30)" },
  { id: "dev", label: "Dev & Cyber (30)" },
  { id: "system", label: "Voice & System (30)" },
];

const FAV_KEY = "mayra_power50_favs_v1";
const SCRATCH_KEY = "mayra_power50_scratch_v1";
const STREAK_KEY = "mayra_power50_streak_v1";
const HABITS_KEY = "mayra_power50_habits_v1";

function openExternal(url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function safeMathEval(expr: string): string {
  const clean = expr.replace(/[^0-9+\-*/().%\s]/g, "").trim();
  if (!clean) return "";
  try {
    // Only allow safe arithmetic characters verified above
    const val = Function(`"use strict"; return (${clean});`)() as number;
    return Number.isFinite(val) ? String(Number(val.toFixed(6))) : "Invalid";
  } catch {
    return "Invalid";
  }
}

export const PowerDeck50View: React.FC<PowerDeck50ViewProps> = ({
  onRunPrompt,
  onSpeakText,
  onToggleHauntedMode,
  onExecuteFeature500,
  hauntedMode = false,
}) => {
  const [hubMode, setHubMode] = useState<"voice520" | "tools150">("voice520");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FeatureCategory>("all");
  const [activeId, setActiveId] = useState<string>("yt_play");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [favs, setFavs] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_KEY) || "[]") as string[];
    } catch {
      return [];
    }
  });

  // Generic text input / output for tools
  const [toolText, setToolText] = useState("");
  const [toolText2, setToolText2] = useState("");
  const [toolNum1, setToolNum1] = useState("100000");
  const [toolNum2, setToolNum2] = useState("10");
  const [toolNum3, setToolNum3] = useState("12");
  const [toolOutput, setToolOutput] = useState("");
  const [unitType, setUnitType] = useState<"km_mi" | "kg_lb" | "c_f">("km_mi");
  const [diceResult, setDiceResult] = useState("");

  // Pomodoro
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  // Stopwatch
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<string[]>([]);

  // Persistent tools
  const [scratch, setScratch] = useState(() => localStorage.getItem(SCRATCH_KEY) || "");
  const [streak, setStreak] = useState<number>(() => Number(localStorage.getItem(STREAK_KEY) || "0"));
  const [habits, setHabits] = useState<Array<{ label: string; done: boolean }>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HABITS_KEY) || "null");
      if (Array.isArray(saved)) return saved;
    } catch {}
    return [
      { label: "Drink 2L water", done: false },
      { label: "Code / study 60 min", done: false },
      { label: "Exercise / walk", done: false },
      { label: "Zero junk scrolling", done: false },
      { label: "Plan tomorrow", done: false },
    ];
  });

  // Focus brown noise
  const [noiseOn, setNoiseOn] = useState(false);
  const noiseRef = useRef<{ ctx: AudioContext; src: AudioBufferSourceNode } | null>(null);

  // Clock tick
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (!pomoRunning) return;
    const t = window.setInterval(() => {
      setPomoSec((s) => {
        if (s <= 1) {
          setPomoRunning(false);
          playFridayChime("confirm");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [pomoRunning]);

  useEffect(() => {
    if (!swRunning) return;
    const t = window.setInterval(() => setSwMs((m) => m + 100), 100);
    return () => window.clearInterval(t);
  }, [swRunning]);

  useEffect(() => {
    if (activeId !== "world_clock" && activeId !== "unix_ts") return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [activeId]);

  useEffect(() => {
    return () => {
      if (noiseRef.current) {
        try {
          noiseRef.current.src.stop();
          void noiseRef.current.ctx.close();
        } catch {}
      }
    };
  }, []);

  const toggleFav = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const copyText = (val: string, key = "out") => {
    if (!val) return;
    void navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1200);
  };

  const toggleBrownNoise = () => {
    if (noiseOn && noiseRef.current) {
      try {
        noiseRef.current.src.stop();
        void noiseRef.current.ctx.close();
      } catch {}
      noiseRef.current = null;
      setNoiseOn(false);
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 1.8;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0.28;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      noiseRef.current = { ctx, src };
      setNoiseOn(true);
    } catch {
      setNoiseOn(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_POWER_FEATURES_150.filter((f) => {
      if (category !== "all" && f.category !== category) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.desc.toLowerCase().includes(q) ||
        String(f.num) === q
      );
    }).sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)) || a.num - b.num);
  }, [query, category, favs]);

  const activeFeature = ALL_POWER_FEATURES_150.find((f) => f.id === activeId) || ALL_POWER_FEATURES_150[0];

  const selectFeature = (f: PowerFeatureItem) => {
    setActiveId(f.id);
    setToolOutput("");
    if (f.id === "hunter_sting") playHauntedActivationSting(0.92);
    if (f.id === "normal_chime") playFridayChime("activate");
  };

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-";
    const arr = new Uint32Array(20);
    crypto.getRandomValues(arr);
    const pwd = Array.from(arr, (n) => chars[n % chars.length]).join("");
    setToolOutput(pwd);
  };

  const computeSha256 = async () => {
    try {
      const enc = new TextEncoder().encode(toolText);
      const buf = await crypto.subtle.digest("SHA-256", enc);
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      setToolOutput(hex);
    } catch {
      setToolOutput("Web Crypto unavailable.");
    }
  };

  const cleanupCmd =
    `pkill -f "mayra-electron|MAYRA-AI.AppImage|electron.*mayra" 2>/dev/null || true; ` +
    `rm -rf ~/Applications/MAYRA* ~/Downloads/MAYRA*.AppImage ~/.local/share/applications/mayra*.desktop ~/.config/autostart/mayra*.desktop ~/Desktop/MAYRA*.desktop; ` +
    `mkdir -p ~/.config/autostart && cat > ~/.config/autostart/mayra-web.desktop << 'EOF'\n[Desktop Entry]\nType=Application\nName=MAYRA AI Web\nExec=sh -c "sleep 3 && (command -v google-chrome || command -v chromium) --app=https://mayra-ai-7176-789142669985.asia-southeast1.run.app"\nTerminal=false\nX-GNOME-Autostart-enabled=true\nEOF`;

  const renderToolBody = () => {
    switch (activeFeature.id) {
      case "yt_play":
      case "flipkart_search":
      case "amazon_search":
      case "google_search":
        return (
          <div className="space-y-2.5">
            <input
              type="text"
              value={toolText}
              onChange={(e) => setToolText(e.target.value)}
              placeholder={activeFeature.id === "yt_play" ? "Song name (e.g. Suzume)" : "Search query..."}
              className="mayra-input w-full px-3 py-2 text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const q = toolText.trim() || "Suzume";
                  if (activeFeature.id === "yt_play") onRunPrompt(`Play ${q} song on YouTube`);
                  else if (activeFeature.id === "flipkart_search") openExternal(`https://www.flipkart.com/search?q=${encodeURIComponent(q)}`);
                  else if (activeFeature.id === "amazon_search") openExternal(`https://www.amazon.in/s?k=${encodeURIComponent(q)}`);
                  else openExternal(`https://www.google.com/search?q=${encodeURIComponent(q)}`);
                }}
                className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
              >
                {activeFeature.id === "yt_play" ? <Music className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                <span>Launch Now</span>
              </button>
            </div>
          </div>
        );

      case "prompt_enhancer":
      case "hinglish_en":
      case "tldr_summary":
      case "email_writer":
      case "code_explainer":
      case "bug_finder":
        return (
          <div className="space-y-2.5">
            <textarea
              rows={4}
              value={toolText}
              onChange={(e) => setToolText(e.target.value)}
              placeholder="Paste text, rough prompt, or code error here..."
              className="mayra-input w-full px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const body = toolText.trim() || "Explain how to optimize my code.";
                const prefix: Record<string, string> = {
                  prompt_enhancer: "Rewrite this into a crisp, high-accuracy AI prompt:\n",
                  hinglish_en: "Translate this Hinglish text into natural, clear English:\n",
                  tldr_summary: "Summarize this into 5 crisp bullet points:\n",
                  email_writer: "Write a clean, polite, professional email for this:\n",
                  code_explainer: "Explain this code simply line-by-line:\n",
                  bug_finder: "Find the root cause of this bug and provide the fixed code:\n",
                };
                onRunPrompt(`${prefix[activeFeature.id]}${body}`);
              }}
              className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Send to MAYRA Chat</span>
            </button>
          </div>
        );

      case "pomodoro":
        return (
          <div className="space-y-3">
            <div className="text-3xl font-bold font-mono-tabular">
              {String(Math.floor(pomoSec / 60)).padStart(2, "0")}:{String(pomoSec % 60).padStart(2, "0")}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPomoRunning((r) => !r)}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1"
              >
                {pomoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {pomoRunning ? "Pause" : "Start"}
              </button>
              <button type="button" onClick={() => { setPomoRunning(false); setPomoSec(25 * 60); }} className="mayra-card px-3 py-1.5 text-xs cursor-pointer">25m Focus</button>
              <button type="button" onClick={() => { setPomoRunning(false); setPomoSec(5 * 60); }} className="mayra-card px-3 py-1.5 text-xs cursor-pointer">5m Break</button>
            </div>
          </div>
        );

      case "stopwatch":
        return (
          <div className="space-y-2.5">
            <div className="text-3xl font-bold font-mono-tabular">{(swMs / 1000).toFixed(1)}s</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setSwRunning((r) => !r)} className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer">{swRunning ? "Stop" : "Start"}</button>
              <button type="button" onClick={() => setLaps((l) => [`${(swMs / 1000).toFixed(1)}s`, ...l].slice(0, 6))} className="mayra-card px-3 py-1.5 text-xs cursor-pointer">Lap</button>
              <button type="button" onClick={() => { setSwRunning(false); setSwMs(0); setLaps([]); }} className="mayra-card px-3 py-1.5 text-xs cursor-pointer">Reset</button>
            </div>
            {laps.length > 0 && <div className="text-[11px] font-mono-tabular text-slate-400">Laps: {laps.join(" · ")}</div>}
          </div>
        );

      case "daily_streak":
        return (
          <div className="space-y-2.5">
            <div className="text-3xl font-bold flex items-center gap-2">
              <Flame className="w-7 h-7 text-amber-400" />
              <span>{streak} days</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const n = streak + 1;
                  setStreak(n);
                  localStorage.setItem(STREAK_KEY, String(n));
                }}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                +1 Day Done
              </button>
              <button
                type="button"
                onClick={() => {
                  setStreak(0);
                  localStorage.setItem(STREAK_KEY, "0");
                }}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        );

      case "scratchpad":
        return (
          <textarea
            rows={5}
            value={scratch}
            onChange={(e) => {
              setScratch(e.target.value);
              localStorage.setItem(SCRATCH_KEY, e.target.value);
            }}
            placeholder="Auto-saved quick notes..."
            className="mayra-input w-full px-3 py-2 text-xs"
          />
        );

      case "habit_check":
        return (
          <div className="space-y-1.5">
            {habits.map((h, i) => (
              <label key={h.label} className="mayra-card px-3 py-2 flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={h.done}
                  onChange={() => {
                    const next = habits.map((item, idx) => (idx === i ? { ...item, done: !item.done } : item));
                    setHabits(next);
                    localStorage.setItem(HABITS_KEY, JSON.stringify(next));
                  }}
                />
                <span className={h.done ? "line-through opacity-55" : ""}>{h.label}</span>
              </label>
            ))}
          </div>
        );

      case "reading_time":
      case "word_counter": {
        const words = toolText.trim() ? toolText.trim().split(/\s+/).length : 0;
        const chars = toolText.length;
        const lines = toolText ? toolText.split("\n").length : 0;
        const mins = Math.max(0, Math.ceil(words / 200));
        return (
          <div className="space-y-2.5">
            <textarea rows={4} value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Paste text..." className="mayra-input w-full px-3 py-2 text-xs" />
            <div className="text-xs font-mono-tabular text-slate-300">
              Words: <b>{words}</b> · Chars: <b>{chars}</b> · Lines: <b>{lines}</b> · Read: <b>~{mins} min</b>
            </div>
          </div>
        );
      }

      case "case_conv":
        return (
          <div className="space-y-2">
            <textarea rows={3} value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Enter text..." className="mayra-input w-full px-3 py-2 text-xs" />
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setToolOutput(toolText.toUpperCase())} className="mayra-card px-2.5 py-1 text-xs cursor-pointer">UPPER</button>
              <button type="button" onClick={() => setToolOutput(toolText.toLowerCase())} className="mayra-card px-2.5 py-1 text-xs cursor-pointer">lower</button>
              <button type="button" onClick={() => setToolOutput(toolText.replace(/\b\w/g, (c) => c.toUpperCase()))} className="mayra-card px-2.5 py-1 text-xs cursor-pointer">Title Case</button>
              <button type="button" onClick={() => setToolOutput(toolText.trim().toLowerCase().replace(/\s+(.)/g, (_, c: string) => c.toUpperCase()))} className="mayra-card px-2.5 py-1 text-xs cursor-pointer">camelCase</button>
            </div>
          </div>
        );

      case "text_clean":
        return (
          <div className="space-y-2">
            <textarea rows={4} value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="One item per line..." className="mayra-input w-full px-3 py-2 text-xs" />
            <button
              type="button"
              onClick={() => {
                const unique = Array.from(new Set(toolText.split("\n").map((l) => l.trim()).filter(Boolean)));
                setToolOutput(unique.join("\n"));
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Dedupe &amp; Trim Lines
            </button>
          </div>
        );

      case "coin_dice":
        return (
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <button type="button" onClick={() => setDiceResult(Math.random() < 0.5 ? "HEADS" : "TAILS")} className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer">Flip Coin</button>
              <button type="button" onClick={() => setDiceResult(`Dice: ${1 + Math.floor(Math.random() * 6)}`)} className="mayra-card px-3 py-1.5 text-xs cursor-pointer">Roll Dice</button>
            </div>
            {diceResult && <div className="text-xl font-bold">{diceResult}</div>}
          </div>
        );

      case "math_calc":
        return (
          <div className="space-y-2">
            <input type="text" value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="(245 * 18) / 3 + 120" className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular" />
            <button type="button" onClick={() => setToolOutput(safeMathEval(toolText))} className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer">Calculate</button>
          </div>
        );

      case "emi_calc":
      case "bmi_calc":
      case "pct_calc":
      case "bill_split":
      case "discount_calc":
      case "data_conv": {
        const labels =
          activeFeature.id === "emi_calc"
            ? ["Loan ₹", "Rate % / yr", "Months"]
            : activeFeature.id === "bmi_calc"
              ? ["Weight kg", "Height cm", ""]
              : activeFeature.id === "pct_calc"
                ? ["Percent %", "Value", ""]
                : activeFeature.id === "bill_split"
                  ? ["Bill ₹", "Tip %", "People"]
                  : activeFeature.id === "discount_calc"
                    ? ["Price ₹", "Discount %", ""]
                    : ["Value (GB)", "", ""];
        return (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {labels[0] && (
                <label className="text-[10px] text-slate-400">
                  {labels[0]}
                  <input type="number" value={toolNum1} onChange={(e) => setToolNum1(e.target.value)} className="mayra-input w-full mt-1 px-2.5 py-1.5 text-xs" />
                </label>
              )}
              {labels[1] && (
                <label className="text-[10px] text-slate-400">
                  {labels[1]}
                  <input type="number" value={toolNum2} onChange={(e) => setToolNum2(e.target.value)} className="mayra-input w-full mt-1 px-2.5 py-1.5 text-xs" />
                </label>
              )}
              {labels[2] && (
                <label className="text-[10px] text-slate-400">
                  {labels[2]}
                  <input type="number" value={toolNum3} onChange={(e) => setToolNum3(e.target.value)} className="mayra-input w-full mt-1 px-2.5 py-1.5 text-xs" />
                </label>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                const a = Number(toolNum1) || 0;
                const b = Number(toolNum2) || 0;
                const c = Math.max(1, Number(toolNum3) || 1);
                if (activeFeature.id === "emi_calc") {
                  const r = b / 1200;
                  const emi = r > 0 ? (a * r * Math.pow(1 + r, c)) / (Math.pow(1 + r, c) - 1) : a / c;
                  setToolOutput(`Monthly EMI: ₹${emi.toFixed(0)} | Total: ₹${(emi * c).toFixed(0)} | Interest: ₹${(emi * c - a).toFixed(0)}`);
                } else if (activeFeature.id === "bmi_calc") {
                  const h = Math.max(0.5, b / 100);
                  const bmi = a / (h * h);
                  const cat = bmi < 18.5 ? "Underweight" : bmi < 25 ? "Healthy" : bmi < 30 ? "Overweight" : "Obese";
                  setToolOutput(`BMI: ${bmi.toFixed(1)} (${cat})`);
                } else if (activeFeature.id === "pct_calc") {
                  setToolOutput(`${a}% of ${b} = ${((a / 100) * b).toFixed(2)}`);
                } else if (activeFeature.id === "bill_split") {
                  const total = a * (1 + b / 100);
                  setToolOutput(`Total: ₹${total.toFixed(2)} | Per person: ₹${(total / c).toFixed(2)}`);
                } else if (activeFeature.id === "discount_calc") {
                  const save = a * (b / 100);
                  setToolOutput(`Final: ₹${(a - save).toFixed(2)} | You save: ₹${save.toFixed(2)}`);
                } else {
                  setToolOutput(`${a} GB = ${(a * 1024).toFixed(0)} MB | ${(a * 1048576).toFixed(0)} KB | ${(a / 1024).toFixed(4)} TB`);
                }
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Calculate
            </button>
          </div>
        );
      }

      case "age_calc":
        return (
          <div className="space-y-2">
            <input type="date" value={toolText} onChange={(e) => setToolText(e.target.value)} className="mayra-input px-3 py-1.5 text-xs" />
            <button
              type="button"
              onClick={() => {
                if (!toolText) return;
                const dob = new Date(toolText);
                const now = new Date();
                const diffDays = Math.floor((now.getTime() - dob.getTime()) / 86400000);
                setToolOutput(`Age: ~${Math.floor(diffDays / 365.25)} yrs (${diffDays.toLocaleString()} days)`);
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Calculate Age
            </button>
          </div>
        );

      case "csv_analyzer": {
        const analyzeCsv = (raw: string) => {
          const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          if (lines.length < 2) {
            setToolOutput("Need at least 1 header row and 1 data row.");
            return;
          }
          const parseLine = (line: string): string[] => {
            const out: string[] = [];
            let cur = "";
            let inQuotes = false;
            for (let i = 0; i < line.length; i++) {
              const ch = line[i];
              if (ch === '"') {
                inQuotes = !inQuotes;
              } else if (ch === "," && !inQuotes) {
                out.push(cur.trim());
                cur = "";
              } else {
                cur += ch;
              }
            }
            out.push(cur.trim());
            return out;
          };
          const headers = parseLine(lines[0]);
          const rows = lines.slice(1).map(parseLine);
          const report: string[] = [`Rows: ${rows.length} | Columns: ${headers.length} (${headers.join(", ")})`];
          headers.forEach((col, ci) => {
            const vals = rows.map((r) => r[ci] ?? "").filter((v) => v !== "");
            const nums = vals.map((v) => Number(v.replace(/[₹$,%\s]/g, ""))).filter((n) => Number.isFinite(n));
            if (nums.length >= Math.max(1, Math.floor(vals.length * 0.6))) {
              const sum = nums.reduce((a, b) => a + b, 0);
              const avg = sum / nums.length;
              const min = Math.min(...nums);
              const max = Math.max(...nums);
              report.push(`• ${col} [num]: count=${nums.length}, sum=${sum.toFixed(2)}, avg=${avg.toFixed(2)}, min=${min}, max=${max}`);
            } else {
              const unique = new Set(vals).size;
              report.push(`• ${col} [text]: count=${vals.length}, unique=${unique}`);
            }
          });
          setToolOutput(report.join("\n"));
        };
        return (
          <div className="space-y-2">
            <input
              type="file"
              accept=".csv,text/csv"
              aria-label="Upload CSV file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const text = String(reader.result || "");
                  setToolText(text);
                  analyzeCsv(text);
                };
                reader.readAsText(file);
              }}
              className="text-[11px] block w-full text-slate-300 file:mr-2 file:px-2.5 file:py-1 file:rounded file:border-0 file:bg-sky-500/20 file:text-sky-200 file:cursor-pointer"
            />
            <textarea
              rows={5}
              value={toolText}
              onChange={(e) => setToolText(e.target.value)}
              placeholder={"name,category,amount\nShoes,Fashion,2499\nBook,Study,450\nMouse,Tech,899"}
              className="mayra-input w-full px-2.5 py-2 text-xs font-mono"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => analyzeCsv(toolText)}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Analyze CSV
              </button>
              <button
                type="button"
                disabled={!toolText.trim()}
                onClick={() =>
                  onRunPrompt(
                    `Analyze this CSV dataset and highlight key patterns, totals, outliers, and 3 actionable insights:\n\n${toolText.slice(0, 3500)}`
                  )
                }
                className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-40"
              >
                Ask AI Summary
              </button>
            </div>
          </div>
        );
      }

      case "unit_conv":
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <select value={unitType} onChange={(e) => setUnitType(e.target.value as typeof unitType)} className="mayra-input px-2.5 py-1.5 text-xs">
                <option value="km_mi">km → miles</option>
                <option value="kg_lb">kg → lbs</option>
                <option value="c_f">°C → °F</option>
              </select>
              <input type="number" value={toolNum1} onChange={(e) => setToolNum1(e.target.value)} className="mayra-input w-28 px-2.5 py-1.5 text-xs" />
              <button
                type="button"
                onClick={() => {
                  const v = Number(toolNum1) || 0;
                  if (unitType === "km_mi") setToolOutput(`${v} km = ${(v * 0.621371).toFixed(3)} mi`);
                  else if (unitType === "kg_lb") setToolOutput(`${v} kg = ${(v * 2.20462).toFixed(3)} lbs`);
                  else setToolOutput(`${v}°C = ${((v * 9) / 5 + 32).toFixed(2)}°F`);
                }}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Convert
              </button>
            </div>
          </div>
        );

      case "world_clock": {
        const zones = [
          { name: "India (IST)", tz: "Asia/Kolkata" },
          { name: "Japan (JST)", tz: "Asia/Tokyo" },
          { name: "USA (EST)", tz: "America/New_York" },
          { name: "UK (GMT)", tz: "Europe/London" },
          { name: "Dubai (GST)", tz: "Asia/Dubai" },
        ];
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {zones.map((z) => (
              <div key={z.tz} className="mayra-card px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-slate-400">{z.name}</span>
                <span className="font-mono-tabular font-bold">
                  {new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: z.tz }).format(nowMs)}
                </span>
              </div>
            ))}
          </div>
        );
      }

      case "pass_gen":
        return (
          <button type="button" onClick={generatePassword} className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5" />
            Generate Strong 20-Char Password
          </button>
        );

      case "pass_strength":
        return (
          <div className="space-y-2">
            <input type="text" value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Test password..." className="mayra-input w-full px-3 py-2 text-xs" />
            <button
              type="button"
              onClick={() => {
                let s = 0;
                if (toolText.length >= 8) s += 1;
                if (toolText.length >= 12) s += 1;
                if (/[A-Z]/.test(toolText) && /[a-z]/.test(toolText)) s += 1;
                if (/\d/.test(toolText)) s += 1;
                if (/[^A-Za-z0-9]/.test(toolText)) s += 1;
                const label = s <= 2 ? "Weak" : s <= 3 ? "Medium" : s === 4 ? "Strong" : "Very Strong";
                setToolOutput(`Score: ${s}/5 — ${label}`);
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Check Strength
            </button>
          </div>
        );

      case "uuid_gen":
        return (
          <button
            type="button"
            onClick={() => setToolOutput(Array.from({ length: 5 }, () => crypto.randomUUID()).join("\n"))}
            className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            Generate 5 UUIDs
          </button>
        );

      case "base64_tool":
        return (
          <div className="space-y-2">
            <textarea rows={3} value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Enter text or base64..." className="mayra-input w-full px-3 py-2 text-xs" />
            <div className="flex gap-2">
              <button type="button" onClick={() => { try { setToolOutput(btoa(unescape(encodeURIComponent(toolText)))); } catch { setToolOutput("Encode error"); } }} className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer">Encode</button>
              <button type="button" onClick={() => { try { setToolOutput(decodeURIComponent(escape(atob(toolText.trim())))); } catch { setToolOutput("Invalid Base64"); } }} className="mayra-card px-3 py-1.5 text-xs cursor-pointer">Decode</button>
            </div>
          </div>
        );

      case "url_tool":
        return (
          <div className="space-y-2">
            <input type="text" value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Paste URL or query..." className="mayra-input w-full px-3 py-2 text-xs" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setToolOutput(encodeURIComponent(toolText))} className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer">Encode</button>
              <button type="button" onClick={() => { try { setToolOutput(decodeURIComponent(toolText)); } catch { setToolOutput("Invalid URI"); } }} className="mayra-card px-3 py-1.5 text-xs cursor-pointer">Decode</button>
            </div>
          </div>
        );

      case "json_fmt":
        return (
          <div className="space-y-2">
            <textarea rows={4} value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder='{"hello":"mayra"}' className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular" />
            <button type="button" onClick={() => { try { setToolOutput(JSON.stringify(JSON.parse(toolText), null, 2)); } catch (e) { setToolOutput(`JSON Error: ${e instanceof Error ? e.message : "Invalid"}`); } }} className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer">Format &amp; Validate</button>
          </div>
        );

      case "jwt_decode":
        return (
          <div className="space-y-2">
            <textarea rows={3} value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Paste JWT token (a.b.c)" className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular" />
            <button
              type="button"
              onClick={() => {
                try {
                  const parts = toolText.trim().split(".");
                  if (parts.length < 2) throw new Error("Not a JWT");
                  const dec = (s: string) => JSON.parse(atob(s.replace(/-/g, "+").replace(/_/g, "/")));
                  setToolOutput(JSON.stringify({ header: dec(parts[0]), payload: dec(parts[1]) }, null, 2));
                } catch {
                  setToolOutput("Invalid JWT format");
                }
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer"
            >
              Decode JWT
            </button>
          </div>
        );

      case "sha256_hash":
        return (
          <div className="space-y-2">
            <input type="text" value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Text to hash..." className="mayra-input w-full px-3 py-2 text-xs" />
            <button type="button" onClick={() => void computeSha256()} className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer">Compute SHA-256</button>
          </div>
        );

      case "regex_test":
        return (
          <div className="space-y-2">
            <input type="text" value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Regex pattern (e.g. \\d+)" className="mayra-input w-full px-3 py-1.5 text-xs font-mono-tabular" />
            <input type="text" value={toolText2} onChange={(e) => setToolText2(e.target.value)} placeholder="Test string (e.g. port 3000 and 8765)" className="mayra-input w-full px-3 py-1.5 text-xs" />
            <button
              type="button"
              onClick={() => {
                try {
                  const m = toolText2.match(new RegExp(toolText, "g"));
                  setToolOutput(m ? `Matches (${m.length}): ${m.join(", ")}` : "No matches");
                } catch (e) {
                  setToolOutput(`Regex Error: ${e instanceof Error ? e.message : "Invalid"}`);
                }
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer"
            >
              Test Pattern
            </button>
          </div>
        );

      case "unix_ts":
        return (
          <div className="space-y-2 text-xs">
            <div className="font-mono-tabular">Now Unix: <b>{Math.floor(nowMs / 1000)}</b></div>
            <div className="flex gap-2">
              <input type="text" value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Epoch seconds" className="mayra-input px-2.5 py-1.5 text-xs font-mono-tabular" />
              <button
                type="button"
                onClick={() => {
                  const n = Number(toolText);
                  setToolOutput(Number.isFinite(n) ? new Date(n * 1000).toISOString() : "Invalid epoch");
                }}
                className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer"
              >
                Convert
              </button>
            </div>
          </div>
        );

      case "web_launchpad":
        return (
          <div className="flex flex-wrap gap-2">
            {[
              ["GitHub", "https://github.com"],
              ["YouTube", "https://youtube.com"],
              ["Spotify", "https://open.spotify.com"],
              ["Gmail", "https://mail.google.com"],
              ["Drive", "https://drive.google.com"],
              ["Maps", "https://maps.google.com"],
            ].map(([label, url]) => (
              <button key={label} type="button" onClick={() => openExternal(url)} className="mayra-card px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                {label}
              </button>
            ))}
          </div>
        );

      case "hunter_sting":
        return (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => playHauntedActivationSting(0.95)} className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
              <Ghost className="w-3.5 h-3.5" /> Play Horror Sting
            </button>
            {onToggleHauntedMode && (
              <button type="button" onClick={onToggleHauntedMode} className="mayra-card px-3.5 py-2 text-xs cursor-pointer">
                {hauntedMode ? "Turn Ghost Mode OFF" : "Turn Ghost Mode ON"}
              </button>
            )}
          </div>
        );

      case "normal_chime":
        return (
          <button type="button" onClick={() => playFridayChime("activate")} className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer">
            Play Wake Chime
          </button>
        );

      case "focus_noise":
        return (
          <button type="button" onClick={toggleBrownNoise} className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5" />
            {noiseOn ? "Stop Focus Noise" : "Start Focus Brown Noise"}
          </button>
        );

      case "tts_reader":
        return (
          <div className="space-y-2">
            <textarea rows={3} value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="Type anything for MAYRA to speak..." className="mayra-input w-full px-3 py-2 text-xs" />
            <button type="button" onClick={() => toolText.trim() && onSpeakText(toolText.trim())} className="mayra-accent-btn px-3 py-1.5 text-xs cursor-pointer">Speak Aloud</button>
          </div>
        );

      case "clipboard_clean":
        return (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.readText().then((txt) => {
                const cleaned = txt.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
                void navigator.clipboard?.writeText(cleaned);
                setToolOutput(`Cleaned (${cleaned.length} chars) & copied back!`);
              }).catch(() => setToolOutput("Allow clipboard permission in browser."));
            }}
            className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            Clean Clipboard &amp; Re-copy
          </button>
        );

      case "qr_gen":
        return (
          <div className="space-y-2.5">
            <input type="text" value={toolText} onChange={(e) => setToolText(e.target.value)} placeholder="https://example.com" className="mayra-input w-full px-3 py-2 text-xs" />
            {toolText.trim() && (
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(toolText.trim())}`}
                alt="QR code"
                className="w-36 h-36 rounded-lg border border-white/15 bg-white p-1"
              />
            )}
          </div>
        );

      case "sys_info":
        return (
          <div className="text-xs font-mono-tabular space-y-1 text-slate-300">
            <div>Screen: {window.screen.width}×{window.screen.height}</div>
            <div>CPU Cores: {navigator.hardwareConcurrency || "N/A"}</div>
            <div>Language: {navigator.language}</div>
            <div>Platform: {navigator.platform}</div>
          </div>
        );

      case "net_status":
        return (
          <div className="text-xs font-mono-tabular space-y-1 text-slate-300">
            <div>Status: {navigator.onLine ? "ONLINE" : "OFFLINE"}</div>
            <div>Origin: {window.location.origin}</div>
          </div>
        );

      case "boot_cleanup":
        return (
          <div className="space-y-2">
            <pre className="mayra-input p-2.5 text-[10px] font-mono-tabular overflow-x-auto whitespace-pre-wrap">{cleanupCmd}</pre>
            <button type="button" onClick={() => copyText(cleanupCmd, "cmd")} className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
              {copiedKey === "cmd" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === "cmd" ? "Copied Command!" : "Copy Cleanup + Auto-Open Command"}
            </button>
          </div>
        );

      default: {
        const extra = EXTRA_MAP.get(activeFeature.id);
        if (!extra) return null;
        if (extra.actionType === "prompt") {
          return (
            <div className="space-y-2">
              <input
                value={toolText}
                onChange={(e) => setToolText(e.target.value)}
                placeholder={extra.placeholder || "Enter details..."}
                className="mayra-input w-full px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => onRunPrompt(`${extra.payload}${toolText.trim() || "today's topic"}`)}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {extra.actionLabel}
              </button>
            </div>
          );
        }
        if (extra.actionType === "url") {
          return (
            <button
              type="button"
              onClick={() => {
                openExternal(extra.payload);
                setToolOutput(`Opened ${extra.payload}`);
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {extra.actionLabel}
            </button>
          );
        }
        if (extra.actionType === "speak") {
          const textToSpeak =
            extra.id === "x146"
              ? `${extra.payload}${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
              : extra.payload;
          return (
            <div className="space-y-2">
              <div className="mayra-input p-2.5 text-xs">{textToSpeak}</div>
              <button
                type="button"
                onClick={() => {
                  onSpeakText(textToSpeak);
                  setToolOutput(`Speaking: ${textToSpeak}`);
                }}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
                {extra.actionLabel}
              </button>
            </div>
          );
        }
        return (
          <div className="space-y-2">
            <pre className="mayra-input p-2.5 text-[11px] font-mono-tabular overflow-x-auto whitespace-pre-wrap">{extra.payload}</pre>
            <button
              type="button"
              onClick={() => copyText(extra.payload, "extra-copy")}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
            >
              {copiedKey === "extra-copy" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === "extra-copy" ? "Copied!" : extra.actionLabel}
            </button>
          </div>
        );
      }
    }
  };

  return (
    <div className="h-full flex flex-col gap-3 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <Zap className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>{POWER_500_COUNT} Voice Features &amp; Power Deck</span>
          </h2>
          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            {POWER_500_COUNT} bolkar chalane wale unique features + 150 built-in mini-tools, calculators, Linux/cyber commands &amp; Hunter FX.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="flex items-center gap-1 p-1 rounded-lg border"
            style={{ borderColor: "var(--m-border)", backgroundColor: "rgba(0,0,0,0.22)" }}
          >
            <button
              type="button"
              onClick={() => setHubMode("voice520")}
              className="px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: hubMode === "voice520" ? "var(--m-accent-soft)" : "transparent",
                color: hubMode === "voice520" ? "var(--m-text)" : "var(--m-muted)",
              }}
            >
              {POWER_500_COUNT} Voice Commands
            </button>
            <button
              type="button"
              onClick={() => setHubMode("tools150")}
              className="px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: hubMode === "tools150" ? "var(--m-accent-soft)" : "transparent",
                color: hubMode === "tools150" ? "var(--m-text)" : "var(--m-muted)",
              }}
            >
              150 Mini-Tools
            </button>
          </div>

          {hubMode === "tools150" && (
            <div className="mayra-input px-2.5 py-1.5 flex items-center gap-2 w-full sm:w-56">
              <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 150 mini-tools..."
                className="bg-transparent w-full text-xs focus:outline-none"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="cursor-pointer opacity-60 hover:opacity-100">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {hubMode === "voice520" ? (
        <div className="flex-1 min-h-0 overflow-hidden">
          <VoiceCommands520Panel
            onExecute={(feature) => {
              if (onExecuteFeature500) {
                onExecuteFeature500(feature);
              } else {
                onRunPrompt(feature.voiceTriggers[0] || feature.title);
              }
            }}
            onSpeakText={onSpeakText}
          />
        </div>
      ) : (
        <>
          {/* Category Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
            {CAT_LABELS.map((c) => (
              <button
                key={c.id}
                type="button"
            onClick={() => setCategory(c.id)}
            className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: category === c.id ? "var(--m-accent-soft)" : "var(--m-card)",
              borderColor: category === c.id ? "var(--m-accent)" : "var(--m-border)",
              color: category === c.id ? "var(--m-text)" : "var(--m-muted)",
            }}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Split Workspace: 50 Tiles + Live Runner Panel */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
        <div className="lg:col-span-7 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2 content-start">
          {filtered.map((f) => {
            const isActive = f.id === activeFeature.id;
            const isFav = favs.includes(f.id);
            return (
              <div
                key={f.id}
                onClick={() => selectFeature(f)}
                className="mayra-card p-2.5 cursor-pointer flex items-start justify-between gap-2"
                style={{
                  borderColor: isActive ? "var(--m-accent)" : undefined,
                  backgroundColor: isActive ? "var(--m-accent-soft)" : undefined,
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span className="font-mono-tabular text-[10px]" style={{ color: "var(--m-accent)" }}>
                      #{String(f.num).padStart(2, "0")}
                    </span>
                    <span className="truncate">{f.title}</span>
                  </div>
                  <div className="text-[10px] truncate mt-0.5" style={{ color: "var(--m-muted)" }}>
                    {f.desc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFav(f.id);
                  }}
                  className="shrink-0 cursor-pointer opacity-70 hover:opacity-100"
                  aria-label="Favorite feature"
                >
                  <Star className={`w-3.5 h-3.5 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Interactive Feature Runner */}
        <div className="lg:col-span-5 mayra-panel p-4 flex flex-col gap-3 overflow-y-auto">
          <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: "var(--m-border)" }}>
            <div>
              <div className="text-[10px] font-mono-tabular font-bold uppercase" style={{ color: "var(--m-accent)" }}>
                Feature #{String(activeFeature.num).padStart(2, "0")} · {activeFeature.category}
              </div>
              <h3 className="text-sm font-bold">{activeFeature.title}</h3>
            </div>
            <button type="button" onClick={() => setToolOutput("")} className="mayra-card p-1.5 cursor-pointer" title="Reset output">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>{activeFeature.desc}</p>

          {renderToolBody()}

          {toolOutput && (
            <div className="mayra-card p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Result</span>
                <button type="button" onClick={() => copyText(toolOutput, "out")} className="flex items-center gap-1 cursor-pointer hover:text-white">
                  {copiedKey === "out" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === "out" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="text-xs font-mono-tabular whitespace-pre-wrap break-all">{toolOutput}</pre>
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
