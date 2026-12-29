import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Battery,
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  HardDrive,
  Mic,
  MicOff,
  Music2,
  Power,
  Radar,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Volume2,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";
import type { ActivationMode, ClapDetectorConfig, ClapMicStatus } from "../lib/clapDetector";
import {
  ACTIVATION_MODE_OPTIONS,
  getMicStatusMeta,
  playFridayChime,
} from "../lib/clapDetector";
import type { PageId } from "../types/mayra";

interface FridayCommandDeckProps {
  aiName: string;
  userName: string;
  inVoiceCall: boolean;
  wakeWordEnabled: boolean;
  onToggleWakeWord: () => void;
  clapConfig: ClapDetectorConfig;
  clapLevel: number;
  clapStatus?: ClapMicStatus;
  clapError: string | null;
  lastClapAt?: string | null;
  onUpdateClapConfig: (next: ClapDetectorConfig) => void;
  onRetryClap?: () => void;
  onToggleVoiceMode: () => void;
  onPushToTalkStart?: () => void;
  onPushToTalkEnd?: () => void;
  onSpeakBriefing: () => void;
  onQuickPrompt: (prompt: string) => void;
  onNavigate: (page: PageId) => void;
  pendingTasksCount: number;
  pendingRoutinesCount: number;
}

interface BatteryInfo {
  levelPct: number;
  charging: boolean;
}

export const FridayCommandDeck: React.FC<FridayCommandDeckProps> = ({
  aiName,
  userName,
  inVoiceCall,
  wakeWordEnabled,
  onToggleWakeWord,
  clapConfig,
  clapLevel,
  clapStatus = "idle",
  clapError,
  lastClapAt,
  onUpdateClapConfig,
  onRetryClap,
  onToggleVoiceMode,
  onPushToTalkStart,
  onPushToTalkEnd,
  onSpeakBriefing,
  onQuickPrompt,
  onNavigate,
  pendingTasksCount,
  pendingRoutinesCount,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [actionQuery, setActionQuery] = useState("");
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [pttHeld, setPttHeld] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let mounted = true;
    let batRef: {
      level: number;
      charging: boolean;
      addEventListener: (ev: string, fn: () => void) => void;
      removeEventListener: (ev: string, fn: () => void) => void;
    } | null = null;
    const sync = () => {
      if (!mounted || !batRef) return;
      setBattery({ levelPct: Math.round(batRef.level * 100), charging: batRef.charging });
    };
    void nav
      .getBattery()
      .then((bat) => {
        if (!mounted) return;
        batRef = bat;
        sync();
        bat.addEventListener("levelchange", sync);
        bat.addEventListener("chargingchange", sync);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      if (batRef) {
        batRef.removeEventListener("levelchange", sync);
        batRef.removeEventListener("chargingchange", sync);
      }
    };
  }, []);

  const hardware = useMemo(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return {
      cores: navigator.hardwareConcurrency || null,
      memGb: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    };
  }, []);

  const flashFeedback = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => setStatusFeedback(null), 2800);
  };

  const micMeta = getMicStatusMeta(clapStatus);
  const clapEnabled =
    clapConfig.enabled || clapConfig.activationMode === "clap" || clapConfig.activationMode === "hybrid";

  const handleSelectActivationMode = (mode: ActivationMode) => {
    const wantsClap = mode === "clap" || mode === "hybrid";
    const wantsWake = mode === "wake_word" || mode === "hybrid";
    onUpdateClapConfig({
      ...clapConfig,
      activationMode: mode,
      enabled: wantsClap,
    });
    if (wantsWake && !wakeWordEnabled) {
      onToggleWakeWord();
    } else if (!wantsWake && wakeWordEnabled) {
      onToggleWakeWord();
    }
    playFridayChime("confirm");
  };

  const handleToggleClapButton = () => {
    const nextEnabled = !clapEnabled;
    let nextMode: ActivationMode = clapConfig.activationMode;
    if (nextEnabled && clapConfig.activationMode !== "hybrid") {
      nextMode = "clap";
    } else if (!nextEnabled && clapConfig.activationMode === "clap") {
      nextMode = wakeWordEnabled ? "wake_word" : "manual";
    } else if (!nextEnabled && clapConfig.activationMode === "hybrid") {
      nextMode = "wake_word";
    }
    onUpdateClapConfig({
      ...clapConfig,
      enabled: nextEnabled,
      activationMode: nextMode,
    });
  };

  const handleFlipkartSearch = () => {
    const q = actionQuery.trim();
    if (!q) {
      flashFeedback("Type an item name first (e.g. iPhone 15, shoes, earbuds).");
      return;
    }
    const url = `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`;
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
    playFridayChime("confirm");
    flashFeedback(`Opening Flipkart search for "${q}"`);
  };

  const handlePlaySong = () => {
    const raw = actionQuery.trim() || "lo-fi chill beats";
    const cleaned = raw
      .replace(/^\s*(?:play|chalao|bajao|lagao)\s+/i, "")
      .replace(/\s*(?:song|gaana|gana|music)?\s*(?:on\s+youtube|youtube\s+pe|youtube\s+par)?\s*$/i, "")
      .trim() || raw;
    playFridayChime("confirm");
    onQuickPrompt(`Play ${cleaned} song on YouTube`);
    flashFeedback(`Launching song "${cleaned}"`);
  };

  const handleOpenApp = () => {
    const q = actionQuery.trim() || "Chrome";
    playFridayChime("confirm");
    onQuickPrompt(`Open ${q}`);
    flashFeedback(`Requesting launch: ${q}`);
  };

  const handlePttDown = () => {
    setPttHeld(true);
    playFridayChime("activate");
    if (onPushToTalkStart) {
      onPushToTalkStart();
    } else if (!inVoiceCall) {
      onToggleVoiceMode();
    }
  };

  const handlePttUp = () => {
    if (!pttHeld) return;
    setPttHeld(false);
    if (onPushToTalkEnd) {
      onPushToTalkEnd();
    }
  };

  const coreStatusLabel = inVoiceCall
    ? "VOICE LIVE"
    : clapConfig.activationMode === "hybrid"
      ? "HYBRID ARMED"
      : clapEnabled && clapStatus === "active"
        ? "CLAP ARMED"
        : clapEnabled && clapStatus === "requesting"
          ? "REQUESTING MIC"
          : clapEnabled && (clapStatus === "denied" || clapStatus === "error" || clapStatus === "unavailable")
            ? "MIC BLOCKED"
            : wakeWordEnabled
              ? "WAKE ARMED"
              : clapConfig.activationMode === "push_to_talk"
                ? "PUSH-TO-TALK"
                : "STANDBY";

  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const dateStr = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

  return (
    <section
      className="mayra-card shrink-0 p-3.5 sm:p-4 relative"
      style={{
        borderColor: inVoiceCall ? "var(--m-accent)" : "var(--m-border)",
        color: "var(--m-text)",
      }}
    >
      {/* Header Row with Arc Core */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleVoiceMode}
            title="Toggle Voice Mode HUD"
            className="relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105"
            style={{
              border: "2px solid var(--m-accent)",
              boxShadow: inVoiceCall
                ? "0 0 22px rgba(56, 189, 248, 0.45)"
                : "0 0 10px rgba(56, 189, 248, 0.16)",
            }}
          >
            <span
              className={`absolute inset-1 rounded-full border border-dashed ${
                inVoiceCall || clapStatus === "active" || wakeWordEnabled ? "animate-spin" : ""
              }`}
              style={{
                borderColor: "var(--m-accent)",
                animationDuration: inVoiceCall ? "4s" : "12s",
              }}
            />
            <Radar className="w-4 h-4 relative z-10" style={{ color: "var(--m-accent)" }} />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold tracking-wide">
                {aiName} Command Core
              </h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  inVoiceCall
                    ? "bg-sky-600 text-white border-sky-500"
                    : clapStatus === "active" || wakeWordEnabled
                      ? "bg-emerald-600 text-white border-emerald-500"
                      : clapStatus === "denied" || clapStatus === "error"
                        ? "bg-rose-600 text-white border-rose-500"
                        : "mayra-panel"
                }`}
              >
                {coreStatusLabel}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${micMeta.colorClass}`}>
                {micMeta.label}
              </span>
            </div>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Online for {userName} · {pendingTasksCount} goals/milestones &amp; {pendingRoutinesCount} routines pending
              {lastClapAt ? ` · Last clap ${lastClapAt}` : ""}
            </p>
          </div>
        </div>

        {/* Live Real Browser Telemetry */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular">
          <div className="mayra-panel px-2 py-1 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>
              {timeStr} · {dateStr}
            </span>
          </div>
          {hardware.cores && (
            <div className="mayra-panel px-2 py-1 flex items-center gap-1">
              <Cpu className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
              <span>{hardware.cores}C</span>
            </div>
          )}
          {hardware.memGb && (
            <div className="mayra-panel px-2 py-1 flex items-center gap-1">
              <HardDrive className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
              <span>{hardware.memGb}GB</span>
            </div>
          )}
          {battery && (
            <div className="mayra-panel px-2 py-1 flex items-center gap-1">
              {battery.charging ? (
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Battery className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              )}
              <span>{battery.levelPct}%</span>
            </div>
          )}
          <div className="mayra-panel px-2 py-1 flex items-center gap-1">
            {online ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span>{online ? "ONLINE" : "OFFLINE"}</span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            className="mayra-panel p-1.5 cursor-pointer"
            aria-label={expanded ? "Collapse command panel" : "Expand command panel"}
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Large Prominent Clap Mode Toggle & Activation Mode Bar */}
      <div className="mt-3 pt-3 flex flex-col gap-2.5" style={{ borderTop: "1px solid var(--m-border)" }}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleClapButton}
            className={`min-h-[44px] px-4 py-2 rounded-xl border-2 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0 ${
              clapEnabled
                ? "bg-emerald-600 hover:bg-emerald-700 border-emerald-500 text-white shadow-md"
                : "mayra-accent-btn border-transparent"
            }`}
          >
            {clapEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>{clapEnabled ? "Clap Mode ON" : "Clap Mode OFF"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleVoiceMode}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
              inVoiceCall ? "bg-sky-600 border-sky-500 text-white" : "mayra-panel"
            }`}
          >
            <Power className="w-4 h-4" style={inVoiceCall ? undefined : { color: "var(--m-accent)" }} />
            <span>{inVoiceCall ? "End Voice Mode" : "Start Voice Mode"}</span>
          </button>

          {(clapConfig.activationMode === "push_to_talk" || clapConfig.activationMode === "hybrid") && (
            <button
              type="button"
              onMouseDown={handlePttDown}
              onMouseUp={handlePttUp}
              onMouseLeave={handlePttUp}
              onTouchStart={handlePttDown}
              onTouchEnd={handlePttUp}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer select-none shrink-0 ${
                pttHeld
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "bg-amber-500 hover:bg-amber-600 border-amber-400 text-slate-950"
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>{pttHeld ? "Listening..." : "Hold to Talk"}</span>
            </button>
          )}

          {/* 5 Activation Modes */}
          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            {ACTIVATION_MODE_OPTIONS.map((opt) => {
              const active = clapConfig.activationMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectActivationMode(opt.id)}
                  title={opt.shortDesc}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition whitespace-nowrap ${
                    active ? "mayra-accent-btn border-transparent" : "mayra-panel"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clear Permission / Hardware Error Banner */}
        {clapError && (
          <div className="rounded-xl border border-rose-500 bg-rose-600/15 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <span className="font-medium">{clapError}</span>
            </div>
            {onRetryClap && (
              <button
                type="button"
                onClick={onRetryClap}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Mic</span>
              </button>
            )}
          </div>
        )}
      </div>

      {expanded && (
        <div className="mt-3 pt-3 grid grid-cols-1 lg:grid-cols-3 gap-3" style={{ borderTop: "1px solid var(--m-border)" }}>
          {/* 1. Clap & Wake Diagnostics */}
          <div className="mayra-panel p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Zap className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Clap Diagnostics &amp; Tuning</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => playFridayChime("activate")}
                  className="mayra-card text-[10px] font-semibold px-2 py-1 cursor-pointer"
                >
                  Test Chime
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!clapEnabled) {
                      handleToggleClapButton();
                    }
                    playFridayChime("confirm");
                    flashFeedback("Clap once near your mic to test detection!");
                  }}
                  className="mayra-accent-btn text-[10px] font-bold px-2 py-1 cursor-pointer"
                >
                  Test Clap
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => onUpdateClapConfig({ ...clapConfig, mode: "single" })}
                className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  clapConfig.mode === "single" ? "mayra-accent-btn border-transparent" : "mayra-card"
                }`}
              >
                1 Clap (Toggle)
              </button>
              <button
                type="button"
                onClick={() => onUpdateClapConfig({ ...clapConfig, mode: "double" })}
                className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  clapConfig.mode === "double" ? "mayra-accent-btn border-transparent" : "mayra-card"
                }`}
              >
                2 Claps (Safer)
              </button>
              <label className="ml-auto flex items-center gap-1.5 text-[10px] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={clapConfig.echoSuppression}
                  onChange={(e) =>
                    onUpdateClapConfig({ ...clapConfig, echoSuppression: e.target.checked })
                  }
                  style={{ accentColor: "var(--m-accent)" }}
                />
                <span>Echo guard</span>
              </label>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px]">
                <span style={{ color: "var(--m-muted)" }}>Clap Sensitivity</span>
                <span className="font-mono-tabular font-bold">{clapConfig.sensitivity}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={95}
                value={clapConfig.sensitivity}
                onChange={(e) =>
                  onUpdateClapConfig({ ...clapConfig, sensitivity: Number(e.target.value) })
                }
                className="w-full"
                style={{ accentColor: "var(--m-accent)" }}
                aria-label="Clap detection sensitivity"
              />
            </div>

            {/* Live Mic Impulse Meter */}
            <div className="space-y-1">
              <div
                className="h-2.5 w-full rounded-full overflow-hidden border"
                style={{ borderColor: "var(--m-border)", background: "rgba(15, 23, 42, 0.18)" }}
              >
                <div
                  className="h-full transition-all duration-75 rounded-full"
                  style={{
                    width: `${Math.round(Math.min(1, clapLevel) * 100)}%`,
                    background:
                      clapLevel > 0.45
                        ? "linear-gradient(90deg, #0ea5e9, #10b981, #f59e0b)"
                        : "linear-gradient(90deg, #0284c7, #38bdf8)",
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px]" style={{ color: "var(--m-muted)" }}>
                <span>Sound level: {Math.round(Math.min(1, clapLevel) * 100)}%</span>
                <span>{clapConfig.chimeEnabled ? "Chime ON" : "Chime OFF"}</span>
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 text-[10px] pt-0.5 cursor-pointer">
              <span style={{ color: "var(--m-muted)" }}>Speak short confirmation on clap</span>
              <input
                type="checkbox"
                checked={clapConfig.confirmSpeech}
                onChange={(e) =>
                  onUpdateClapConfig({ ...clapConfig, confirmSpeech: e.target.checked })
                }
                style={{ accentColor: "var(--m-accent)" }}
              />
            </label>
          </div>

          {/* 2. Quick Shopping, Song & App Launcher */}
          <div className="mayra-panel p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <ShoppingBag className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Instant Flipkart, Songs &amp; Apps</span>
            </div>
            <input
              type="text"
              value={actionQuery}
              onChange={(e) => setActionQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleFlipkartSearch();
              }}
              placeholder="Item, song name, or app (e.g. iPhone 15, Kesariya, Chrome)"
              className="mayra-input w-full px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={handleFlipkartSearch}
                className="px-2 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Flipkart</span>
              </button>
              <button
                type="button"
                onClick={handlePlaySong}
                className="mayra-accent-btn px-2 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Music2 className="w-3.5 h-3.5" />
                <span>Play Song</span>
              </button>
              <button
                type="button"
                onClick={handleOpenApp}
                className="px-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open App</span>
              </button>
            </div>
            <p className="text-[10px]" style={{ color: "var(--m-muted)" }}>
              Voice examples: &ldquo;Flipkart pe earbuds search karo&rdquo;, &ldquo;Play Kesariya song&rdquo;, &ldquo;Open Firefox&rdquo;.
            </p>
            {statusFeedback && (
              <p className="text-[10px] font-bold" style={{ color: "var(--m-accent)" }}>
                {statusFeedback}
              </p>
            )}
          </div>

          {/* 3. Quick Protocols & Studios */}
          <div className="mayra-panel p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Assistant Protocols</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onSpeakBriefing}
                className="mayra-accent-btn px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Voice Briefing</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("settings")}
                className="mayra-card px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Greeting Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("system_center")}
                className="mayra-card px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>System Health</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("linux")}
                className="mayra-card px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Power className="w-3.5 h-3.5 text-amber-500" />
                <span>Linux Tools</span>
              </button>
            </div>
            <p className="text-[10px]" style={{ color: "var(--m-muted)" }}>
              Click <strong>Install</strong> in the top bar for a 1-click Desktop App (with PC boot auto-open), or run <code className="px-1 rounded border" style={{ borderColor: "var(--m-border)" }}>bash install.sh</code> for full local Kali helper.
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
