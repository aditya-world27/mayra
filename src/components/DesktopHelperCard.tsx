import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clipboard,
  Copy,
  Eye,
  EyeOff,
  Keyboard,
  Laptop,
  Maximize2,
  Mic,
  Monitor,
  OctagonX,
  Play,
  Power,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Square,
  Terminal,
} from "lucide-react";
import {
  autoPairLocalDesktopToken,
  desktopBridge,
  useDesktopBridgeStatus,
} from "../lib/desktopBridge";
import { getOneLineKaliInstallCommand } from "../lib/desktopLauncherDownload";

function isVersionOlder(current?: string, latest?: string): boolean {
  if (!current || !latest) return false;
  const parse = (v: string) =>
    v
      .split(".")
      .slice(0, 3)
      .map((n) => parseInt(n, 10) || 0);
  const c = parse(current);
  const l = parse(latest);
  for (let i = 0; i < 3; i += 1) {
    if (c[i] < l[i]) return true;
    if (c[i] > l[i]) return false;
  }
  return false;
}

interface DesktopHelperCardProps {
  compact?: boolean;
  onOpenFullSettings?: () => void;
}

export const DesktopHelperCard: React.FC<DesktopHelperCardProps> = ({
  compact = false,
  onOpenFullSettings,
}) => {
  const snap = useDesktopBridgeStatus();
  const [tokenInput, setTokenInput] = useState(snap.token);
  const [urlInput, setUrlInput] = useState(snap.baseUrl);
  const [showToken, setShowToken] = useState(false);
  const [checking, setChecking] = useState(false);
  const [savingPref, setSavingPref] = useState(false);
  const [prefFeedback, setPrefFeedback] = useState<string | null>(null);
  const [hotkeyInput, setHotkeyInput] = useState("<super>+m");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [latestHelperVersion, setLatestHelperVersion] = useState<string | null>(null);

  useEffect(() => {
    if (snap.health?.hotkey_combo) {
      setHotkeyInput(snap.health.hotkey_combo);
    }
  }, [snap.health?.hotkey_combo]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/desktop/helper/meta", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; version?: string } | null) => {
        if (!cancelled && d?.ok && d.version) {
          setLatestHelperVersion(d.version);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const oneLineKaliCmd =
    typeof window !== "undefined"
      ? getOneLineKaliInstallCommand()
      : 'curl -fsSL "http://127.0.0.1:3000/install-kali.sh" | bash';
  const helperUpdateAvailable =
    snap.status === "connected" &&
    Boolean(latestHelperVersion) &&
    isVersionOlder(snap.health?.version, latestHelperVersion || undefined);

  const applyRuntimePatch = async (patch: Record<string, unknown>, label: string) => {
    setSavingPref(true);
    setPrefFeedback(null);
    try {
      const res = await desktopBridge.updateConfig(patch);
      if (res.ok) {
        setPrefFeedback(`${label} saved to ~/.config/mayra/config.json`);
      } else {
        setPrefFeedback(res.error || `Failed to update ${label}`);
      }
    } finally {
      setSavingPref(false);
    }
  };

  useEffect(() => {
    setTokenInput(snap.token);
  }, [snap.token]);

  useEffect(() => {
    setUrlInput(snap.baseUrl);
  }, [snap.baseUrl]);

  const handleSaveAndTest = async (e?: React.FormEvent) => {
    e?.preventDefault();
    desktopBridge.saveConfig({ baseUrl: urlInput, token: tokenInput });
    setChecking(true);
    try {
      await desktopBridge.checkHealth();
    } finally {
      setChecking(false);
    }
  };

  const handleAutoPairLocal = async () => {
    setChecking(true);
    setPrefFeedback(null);
    try {
      const tok = await autoPairLocalDesktopToken();
      if (tok) {
        setTokenInput(tok);
        await desktopBridge.checkHealth();
        setPrefFeedback("Auto-paired token from local ~/.config/mayra/token");
      } else {
        setPrefFeedback("Auto-pair works when opening MAYRA on http://127.0.0.1:3000 on the same PC.");
      }
    } finally {
      setChecking(false);
    }
  };

  const copyCmd = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const statusMeta = (() => {
    if (snap.status === "connected") {
      return {
        label: "Connected",
        color: "#22c55e",
        bg: "rgba(34, 197, 94, 0.14)",
      };
    }
    if (snap.status === "stopped") {
      return {
        label: "Emergency Stopped",
        color: "#f43f5e",
        bg: "rgba(244, 63, 94, 0.16)",
      };
    }
    if (snap.status === "unauthorized") {
      return {
        label: snap.token ? "Invalid Token" : "Token Required",
        color: "#f59e0b",
        bg: "rgba(245, 158, 11, 0.15)",
      };
    }
    return {
      label: "Offline",
      color: "#94a3b8",
      bg: "rgba(148, 163, 184, 0.14)",
    };
  })();

  if (compact) {
    return (
      <div className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Laptop className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
            <div className="min-w-0">
              <div className="text-xs font-bold">Kali Linux Desktop Helper (127.0.0.1:8765)</div>
              <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                Paste your token from <code className="font-mono-tabular">~/.config/mayra/token</code>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1"
              style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: statusMeta.color }}
              />
              {statusMeta.label}
            </span>
            {onOpenFullSettings && (
              <button
                type="button"
                onClick={onOpenFullSettings}
                className="mayra-panel px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                Full Setup
              </button>
            )}
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveAndTest(e)} className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="compact-desktop-helper-token">
            Desktop Helper token
          </label>
          <input
            id="compact-desktop-helper-token"
            type={showToken ? "text" : "password"}
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Desktop Helper token (cat ~/.config/mayra/token)"
            className="mayra-input flex-1 min-w-[200px] px-3 py-1.5 text-xs font-mono-tabular"
          />
          <button
            type="button"
            onClick={() => setShowToken((v) => !v)}
            className="mayra-panel p-1.5 cursor-pointer"
            title={showToken ? "Hide token" : "Show token"}
          >
            {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          <button
            type="submit"
            disabled={checking}
            className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${checking ? "animate-spin" : ""}`} />
            <span>Save &amp; Test</span>
          </button>
          {snap.emergencyStopped ? (
            <button
              type="button"
              onClick={() => void desktopBridge.resume()}
              className="mayra-panel px-3 py-1.5 text-xs font-bold text-emerald-400 flex items-center gap-1 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => desktopBridge.emergencyStop()}
              className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <OctagonX className="w-3 h-3" />
              <span>Emergency Stop</span>
            </button>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="mayra-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
            <Laptop className="w-4 h-4" />
            <span>Desktop Helper (`mayra-desktop` · Kali Linux &amp; Windows 10/11 · 127.0.0.1:8765)</span>
          </h3>
          <p className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
            Direct local HTTP bridge for apps, folders, click-anywhere, browser tasks, OCR + screen vision, keyboard/window control, audio, media, and double-clap wake.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5"
            style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: statusMeta.color }}
            />
            {statusMeta.label}
          </span>

          {snap.emergencyStopped ? (
            <button
              type="button"
              onClick={() => void desktopBridge.resume()}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Resume Bridge</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => desktopBridge.emergencyStop()}
              className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/35 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title="Immediately disable all desktop helper calls"
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span>Emergency Stop</span>
            </button>
          )}
        </div>
      </div>

      {(snap.status === "offline" || helperUpdateAvailable) && (
        <div
          className="rounded-xl p-3 border space-y-2"
          style={{
            borderColor: helperUpdateAvailable ? "rgba(251, 191, 36, 0.35)" : "rgba(56, 189, 248, 0.3)",
            backgroundColor: helperUpdateAvailable ? "rgba(245, 158, 11, 0.08)" : "rgba(14, 165, 233, 0.08)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-bold">
              {helperUpdateAvailable
                ? `Helper Update Available (v${snap.health?.version} -> v${latestHelperVersion})`
                : "1-Line Zero-ZIP Kali Setup (Helper + Auto-Start Chromium Window)"}
            </div>
            <button
              type="button"
              onClick={() => copyCmd("oneline-kali", oneLineKaliCmd)}
              className="mayra-panel px-2.5 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              {copiedKey === "oneline-kali" ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedKey === "oneline-kali" ? "Copied!" : "Copy Command"}</span>
            </button>
          </div>
          <code className="block text-[10px] font-mono-tabular break-all opacity-90">
            {oneLineKaliCmd}
          </code>
          <p className="text-[10px]" style={{ color: "var(--m-muted)" }}>
            Run once in Kali terminal. Installs the Python helper, enables standalone Chromium boot auto-open, and pairs your token automatically.
          </p>
        </div>
      )}

      <form onSubmit={(e) => void handleSaveAndTest(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-7 space-y-1">
          <label
            htmlFor="desktop-helper-token-input"
            className="block text-[11px] font-semibold"
          >
            Desktop Helper token
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="desktop-helper-token-input"
              type={showToken ? "text" : "password"}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste token from: cat ~/.config/mayra/token"
              className="mayra-input flex-1 px-3 py-2 text-xs font-mono-tabular"
            />
            <button
              type="button"
              onClick={() => setShowToken((v) => !v)}
              className="mayra-panel p-2 cursor-pointer"
              title={showToken ? "Hide token" : "Show token"}
            >
              {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="md:col-span-3 space-y-1">
          <label
            htmlFor="desktop-helper-url-input"
            className="block text-[11px] font-semibold"
          >
            Helper URL (localhost only)
          </label>
          <input
            id="desktop-helper-url-input"
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="http://127.0.0.1:8765"
            className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular"
          />
        </div>

        <div className="md:col-span-2 flex items-end">
          <button
            type="submit"
            disabled={checking}
            className="mayra-accent-btn w-full py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
            <span>{checking ? "Testing..." : "Save & Test"}</span>
          </button>
        </div>
      </form>

      {snap.lastError && snap.status !== "connected" && (
        <div className="mayra-panel p-3 text-xs flex flex-wrap items-start justify-between gap-2 text-amber-300 border border-amber-500/30">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold">{snap.lastError}</div>
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Run <code className="font-mono-tabular">bash install.sh</code> once on Kali, or click Auto-Pair if running on localhost.
              </div>
            </div>
          </div>
          {typeof window !== "undefined" &&
            (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") && (
              <button
                type="button"
                disabled={checking}
                onClick={() => void handleAutoPairLocal()}
                className="mayra-accent-btn px-3 py-1.5 text-[11px] font-bold shrink-0 cursor-pointer"
              >
                Auto-Pair Local Token
              </button>
            )}
        </div>
      )}

      {snap.status === "connected" && snap.health && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="mayra-panel p-2.5 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold">HTTP API</div>
                <div style={{ color: "var(--m-muted)" }}>127.0.0.1:{snap.health.port ?? 8765}</div>
              </div>
            </div>
            <div className="mayra-panel p-2.5 flex items-center gap-2">
              <Radio
                className="w-3.5 h-3.5 shrink-0"
                style={{
                  color: snap.health.wake_running
                    ? "#22c55e"
                    : snap.health.wake_word_enabled
                      ? "#f59e0b"
                      : "var(--m-muted)",
                }}
              />
              <div>
                <div className="font-bold">Wake Word</div>
                <div style={{ color: "var(--m-muted)" }}>
                  {snap.health.wake_running
                    ? `Active (${snap.health.wake_engine || "vosk"})`
                    : snap.health.wake_word_enabled
                      ? "Model Missing"
                      : "Off (Default)"}
                </div>
              </div>
            </div>
            <div className="mayra-panel p-2.5 flex items-center gap-2">
              <Mic
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: snap.health.clap_running ? "#22c55e" : "var(--m-muted)" }}
              />
              <div>
                <div className="font-bold">Double-Clap</div>
                <div style={{ color: "var(--m-muted)" }}>
                  {snap.health.clap_running
                    ? "Mic Active"
                    : snap.health.clap_enabled === false
                      ? "Disabled"
                      : snap.health.mic_available
                        ? "Standby"
                        : "No Mic"}
                </div>
              </div>
            </div>
            <div className="mayra-panel p-2.5 flex items-center gap-2">
              <Keyboard
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: snap.health.hotkey_running ? "#22c55e" : "#f59e0b" }}
              />
              <div>
                <div className="font-bold">Push-to-Talk</div>
                <div style={{ color: "var(--m-muted)" }}>
                  {snap.health.hotkey_enabled === false
                    ? "Off"
                    : snap.health.hotkey_running
                      ? snap.health.hotkey_combo || "Super+M"
                      : "X11 Standby"}
                </div>
              </div>
            </div>
          </div>

          {/* Always-on Voice Controls (Mini-Orb popup removed per user preference) */}
          <div className="mayra-panel p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Always-On Voice Controls</span>
              </div>
              <button
                type="button"
                onClick={() => void desktopBridge.closeMiniOrb()}
                className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span>Dismiss Any Orb</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Offline Wake Word (&quot;Hey Mayra&quot;)</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Continuous offline Vosk listener (default OFF)
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref}
                  checked={Boolean(snap.health.wake_word_enabled)}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { wake_word_enabled: e.target.checked },
                      "Wake word"
                    )
                  }
                />
              </label>

              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Double-Clap Trigger</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Adaptive noise-floor double-clap wake
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref}
                  checked={snap.health.clap_enabled !== false}
                  onChange={(e) =>
                    void applyRuntimePatch({ clap_enabled: e.target.checked }, "Double-clap")
                  }
                />
              </label>

              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Global Push-to-Talk Hotkey</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Activate voice from any Kali window ({snap.health.hotkey_combo || "<super>+m"})
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref}
                  checked={snap.health.hotkey_enabled !== false}
                  onChange={(e) =>
                    void applyRuntimePatch({ hotkey_enabled: e.target.checked }, "Hotkey")
                  }
                />
              </label>

              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">Mini-Orb Popup Window</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Permanently disabled — stays inside main app
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-emerald-400">Off</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={hotkeyInput}
                  onChange={(e) => setHotkeyInput(e.target.value)}
                  placeholder="<super>+m"
                  aria-label="Global Push-to-Talk hotkey combo"
                  className="mayra-input flex-1 px-2.5 py-1.5 text-[11px] font-mono-tabular"
                />
                <button
                  type="button"
                  disabled={savingPref}
                  onClick={() =>
                    void applyRuntimePatch({ hotkey_combo: hotkeyInput }, "Hotkey shortcut")
                  }
                  className="mayra-card px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                >
                  Apply Key
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 mayra-card px-3 py-1.5">
                <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Silence Auto-Sleep
                </span>
                <select
                  aria-label="Silence Auto-Sleep seconds"
                  value={snap.health.auto_sleep_sec ?? 0}
                  disabled={savingPref}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { auto_sleep_sec: Number(e.target.value) },
                      "Auto-sleep timeout"
                    )
                  }
                  className="mayra-input px-2 py-1 text-[11px]"
                >
                  <option value={0}>Never (Stay On)</option>
                  <option value={60}>60s</option>
                  <option value={120}>2 min</option>
                  <option value={300}>5 min</option>
                </select>
              </div>
            </div>

            {(snap.health.wake_error || snap.health.hotkey_error || prefFeedback) && (
              <div className="text-[11px] space-y-1">
                {snap.health.wake_error && (
                  <div className="text-amber-300">Wake word note: {snap.health.wake_error}</div>
                )}
                {snap.health.hotkey_error && (
                  <div className="text-amber-300">Hotkey note: {snap.health.hotkey_error}</div>
                )}
                {prefFeedback && <div className="text-emerald-400">{prefFeedback}</div>}
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] pt-1 border-t border-white/10" style={{ color: "var(--m-muted)" }}>
              <span>
                Shell Guard: {snap.health.allow_shell ? "allow_shell=true" : "Disabled (Safe)"} · Display {snap.health.display || ":0"}
              </span>
              <span>
                Orb: {snap.health.voice_phase || "idle"}
              </span>
            </div>
          </div>

          {/* Phase 2: Screen Context, Region Select & Secret-Filtered Clipboard Controls */}
          <div className="mayra-panel p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <Monitor className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Screen Context &amp; Clipboard Tools (Default OFF)</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-screen-context"))}
                  className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Monitor className="w-3 h-3" />
                  <span>Screen Context</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("mayra:capture-region"))}
                  className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                  <span>Select Region</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-clipboard-tools"))}
                  className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                  <span>Clipboard</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Screen Context Mode (Screen + Region)</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Explicit capture + visible sharing indicator (default OFF)
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref}
                  checked={Boolean(snap.health.screen_context_enabled)}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { screen_context_enabled: e.target.checked },
                      "Screen Context"
                    )
                  }
                />
              </label>

              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Clipboard Tools &amp; Local History</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Last 50 non-secret entries only; secrets auto-blocked (default OFF)
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref}
                  checked={Boolean(snap.health.clipboard_enabled)}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { clipboard_enabled: e.target.checked },
                      "Clipboard tools"
                    )
                  }
                />
              </label>
            </div>
          </div>

          {/* Phase 3: Agent Mode (Multi-Step Tasks, Tiered Confirmations & Audit Undo) */}
          <div className="mayra-panel p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <Bot className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Agent Mode · Multi-Step Tasks &amp; Undo (Default OFF)</span>
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-agent-mode"))}
                className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Bot className="w-3 h-3" />
                <span>Open Agent Mode</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Agent Mode</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Trash deletes + file moves/writes + Undo (default OFF)
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref}
                  checked={Boolean(snap.health.agent_mode_enabled)}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { agent_mode_enabled: e.target.checked },
                      "Agent Mode"
                    )
                  }
                />
              </label>

              <div className="flex items-center justify-between gap-2 mayra-card px-3 py-2">
                <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Max Steps
                </span>
                <select
                  aria-label="Agent Max Steps"
                  value={snap.health.agent_max_steps ?? 12}
                  disabled={savingPref}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { agent_max_steps: Number(e.target.value) },
                      "Agent max steps"
                    )
                  }
                  className="mayra-input px-2 py-1 text-[11px]"
                >
                  <option value={6}>6 steps</option>
                  <option value={12}>12 steps (Default)</option>
                  <option value={20}>20 steps</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 mayra-card px-3 py-2">
                <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Task Timeout
                </span>
                <select
                  aria-label="Agent Task Timeout"
                  value={snap.health.agent_task_timeout_sec ?? 180}
                  disabled={savingPref}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { agent_task_timeout_sec: Number(e.target.value) },
                      "Agent timeout"
                    )
                  }
                  className="mayra-input px-2 py-1 text-[11px]"
                >
                  <option value={60}>60s</option>
                  <option value={180}>180s (Default)</option>
                  <option value={300}>300s</option>
                </select>
              </div>
            </div>

            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
              Audit entries logged locally: {snap.health.audit_count ?? 0} · Trash folder: <code className="font-mono-tabular">~/.local/share/mayra/trash</code>
            </div>
          </div>
          {/* PC Boot Auto-Start & Desktop Launcher */}
          <div className="mayra-panel p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <Power className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Start Automatically on PC Boot (XFCE / Windows Startup)</span>
              </div>
              <span
                className="text-[10px] px-2 py-0.5 rounded font-semibold"
                style={{
                  backgroundColor:
                    snap.health.autostart_enabled !== false
                      ? "rgba(34, 197, 94, 0.14)"
                      : "rgba(148, 163, 184, 0.14)",
                  color: snap.health.autostart_enabled !== false ? "#22c55e" : "var(--m-muted)",
                }}
              >
                {snap.health.autostart_enabled !== false ? "Boot Autostart ON" : "Boot Autostart OFF"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Auto-Start on PC Turn On</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Starts MAYRA on XFCE desktop login
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref}
                  checked={snap.health.autostart_enabled !== false}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { autostart_enabled: e.target.checked },
                      "PC Boot Autostart"
                    )
                  }
                />
              </label>

              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Start Local Server (:3000)</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Boots MAYRA backend automatically too
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref || snap.health.autostart_enabled === false}
                  checked={snap.health.autostart_start_server !== false}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { autostart_start_server: e.target.checked },
                      "Local server boot"
                    )
                  }
                />
              </label>

              <label className="mayra-card px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold">Open MAYRA Window on Boot</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    Auto-launch app window after login
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={savingPref || snap.health.autostart_enabled === false}
                  checked={Boolean(snap.health.autostart_open_app)}
                  onChange={(e) =>
                    void applyRuntimePatch(
                      { autostart_open_app: e.target.checked },
                      "Open window on boot"
                    )
                  }
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Full Desktop Automation Power Deck */}
      <div className="mayra-panel p-3.5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold">Full Desktop Automation Controls</span>
            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
              1-click apps, media, volume, window controls, file organization, OCR &amp; system actions.
            </div>
          </div>
          {prefFeedback && (
            <span className="text-[10px] text-emerald-400 font-medium">{prefFeedback}</span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {[
            { label: "Firefox", fn: () => desktopBridge.call("/open_app", { name: "firefox" }, { skipConfirm: true }) },
            { label: "Chrome", fn: () => desktopBridge.call("/open_app", { name: "google-chrome" }, { skipConfirm: true }) },
            { label: "VS Code", fn: () => desktopBridge.call("/open_app", { name: "code" }, { skipConfirm: true }) },
            { label: "Terminal", fn: () => desktopBridge.call("/open_app", { name: "qterminal" }, { skipConfirm: true }) },
            { label: "Open Downloads", fn: () => desktopBridge.call("/open_path", { path: "~/Downloads" }, { skipConfirm: true }) },
            { label: "Organize Downloads", fn: () => desktopBridge.call("/organize_dir", { path: "~/Downloads" }, { skipConfirm: false }) },
            { label: "Vol +10%", fn: () => desktopBridge.call("/volume", { action: "up", value: 10 }, { skipConfirm: true }) },
            { label: "Vol -10%", fn: () => desktopBridge.call("/volume", { action: "down", value: 10 }, { skipConfirm: true }) },
            { label: "Mute / Unmute", fn: () => desktopBridge.call("/volume", { action: "toggle" }, { skipConfirm: true }) },
            { label: "Play / Pause", fn: () => desktopBridge.call("/media", { action: "play_pause" }, { skipConfirm: true }) },
            { label: "Next Track", fn: () => desktopBridge.call("/media", { action: "next" }, { skipConfirm: true }) },
            { label: "Prev Track", fn: () => desktopBridge.call("/media", { action: "prev" }, { skipConfirm: true }) },
            { label: "Read Screen (OCR)", fn: () => desktopBridge.call("/screen_read", {}, { skipConfirm: true }) },
            { label: "List Windows", fn: () => desktopBridge.call("/list_windows", {}, { skipConfirm: true }) },
            { label: "Alt+Tab Switch", fn: () => desktopBridge.call("/press_key", { key: "alt+Tab" }, { skipConfirm: false }) },
            { label: "Lock Screen", fn: () => desktopBridge.call("/lock_screen", {}, { skipConfirm: false }) },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={snap.status !== "connected"}
              onClick={async () => {
                setPrefFeedback(`Running ${item.label}...`);
                const r = await item.fn();
                setPrefFeedback(r.ok ? `${item.label} done` : r.error || `${item.label} unavailable`);
              }}
              className="mayra-card px-2.5 py-2 text-[11px] font-medium hover:border-white/30 disabled:opacity-45 cursor-pointer text-left truncate transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Easy One-Command Desktop Setup & Launch (Kali Linux & Windows) */}
      <div className="mayra-panel p-3.5 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold">Desktop Helper Setup (Kali Linux &amp; Windows)</span>
            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
              Starts local Desktop automation bridge (:8765) and PC Boot auto-open.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 mayra-card px-3 py-2">
          <code className="text-[11px] font-mono-tabular truncate">
            bash install.sh
          </code>
          <button
            type="button"
            onClick={() => copyCmd("install", "bash install.sh")}
            className="mayra-panel px-2 py-1 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {copiedKey === "install" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedKey === "install" ? "Copied" : "Linux"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 mayra-card px-3 py-2">
          <code className="text-[11px] font-mono-tabular truncate">
            bash install.sh --skip-helper --skip-db
          </code>
          <button
            type="button"
            onClick={() => copyCmd("install-fast", "bash install.sh --skip-helper --skip-db")}
            className="mayra-panel px-2 py-1 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {copiedKey === "install-fast" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedKey === "install-fast" ? "Copied" : "Fast / Safe"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 mayra-card px-3 py-2">
          <code className="text-[11px] font-mono-tabular truncate">
            install-windows.bat
          </code>
          <button
            type="button"
            onClick={() => copyCmd("win-install", "install-windows.bat")}
            className="mayra-panel px-2 py-1 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {copiedKey === "win-install" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedKey === "win-install" ? "Copied" : "Windows"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 mayra-card px-3 py-2">
          <code className="text-[11px] font-mono-tabular truncate">
            ./start-mayra.sh
          </code>
          <button
            type="button"
            onClick={() => copyCmd("start", "./start-mayra.sh")}
            className="mayra-panel px-2 py-1 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {copiedKey === "start" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedKey === "start" ? "Copied" : "Copy"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 mayra-card px-3 py-2">
          <code className="text-[11px] font-mono-tabular truncate">
            cat ~/.config/mayra/token
          </code>
          <button
            type="button"
            onClick={() => copyCmd("token", "cat ~/.config/mayra/token")}
            className="mayra-panel px-2 py-1 text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {copiedKey === "token" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedKey === "token" ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
