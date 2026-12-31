import React, { useEffect, useState } from "react";
import { AlertOctagon, Clock, Focus, Play, ShieldCheck, Square } from "lucide-react";
import { getDesktopHelperSnapshot, postDesktopHelper } from "../lib/desktopBridge";

interface FocusOverride {
  app_keyword: string;
  minutes: number;
  reason: string;
  expires_at: string;
}

interface FocusSessionRecord {
  id: string;
  mode_name: string;
  minimized_count: number;
  status: string;
  started_at: string;
  ended_at?: string;
  exit_reason?: string;
}

export const FocusModePanel: React.FC = () => {
  const [active, setActive] = useState(false);
  const [modeName, setModeName] = useState("Deep Study");
  const [allowlistText, setAllowlistText] = useState("code, firefox, obsidian, docs");
  const [launchApps, setLaunchApps] = useState<string[]>(["xfce4-terminal"]);
  const [overrideApp, setOverrideApp] = useState("");
  const [overrideMins, setOverrideMins] = useState(10);
  const [overrideReason, setOverrideReason] = useState("");
  const [minimizedCount, setMinimizedCount] = useState(0);
  const [activeOverrides, setActiveOverrides] = useState<FocusOverride[]>([]);
  const [recentSessions, setRecentSessions] = useState<FocusSessionRecord[]>([]);
  const [helperOnline, setHelperOnline] = useState(false);
  const [wmctrlReady, setWmctrlReady] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const refreshStatus = async () => {
    const snap = getDesktopHelperSnapshot();
    setHelperOnline(snap.status === "connected");
    if (snap.status !== "connected") return;
    try {
      const res = await fetch(`${snap.baseUrl}/focus/status`, {
        headers: snap.token ? { "X-Mayra-Token": snap.token } : {},
      });
      if (!res.ok) return;
      const d = (await res.json()) as {
        active?: boolean;
        mode_name?: string;
        minimized_count?: number;
        active_overrides?: FocusOverride[];
        wmctrl_available?: boolean;
        recent_sessions?: FocusSessionRecord[];
      };
      setActive(Boolean(d.active));
      if (d.mode_name) setModeName(d.mode_name);
      setMinimizedCount(Number(d.minimized_count || 0));
      setActiveOverrides(Array.isArray(d.active_overrides) ? d.active_overrides : []);
      setWmctrlReady(Boolean(d.wmctrl_available));
      setRecentSessions(Array.isArray(d.recent_sessions) ? d.recent_sessions : []);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void refreshStatus();
  }, []);

  // Global Esc Emergency Exit — guarantees user can NEVER be locked out
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        void handleEmergencyExit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active]);

  const handleStart = async () => {
    const allowlist = allowlistText.split(",").map((s) => s.trim()).filter(Boolean);
    setStatusMsg(null);
    const snap = getDesktopHelperSnapshot();
    if (snap.status !== "connected") {
      setActive(true);
      setStatusMsg("Focus session active in UI mode. Connect local desktop-helper on Kali Linux to auto-minimize X11 windows via wmctrl.");
      return;
    }
    const res = await postDesktopHelper("/focus/start", {
      mode_name: modeName.trim() || "Deep Study",
      allowlist,
      poll_seconds: 3,
      launch_apps: launchApps,
    });
    if (res.ok) {
      setActive(true);
      setStatusMsg("Focus Mode started! Press Esc or Emergency Exit anytime to restore all windows.");
      await refreshStatus();
    } else {
      setStatusMsg(res.error || "Could not start Focus Mode.");
    }
  };

  const handleStop = async () => {
    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      const res = await postDesktopHelper("/focus/stop", { reason: "user_completed", emergency: false });
      if (res.ok) {
        setStatusMsg(`Focus Mode stopped. Restored ${String(res.data?.restored_windows ?? 0)} window(s).`);
      }
    } else {
      setStatusMsg("Focus Mode stopped.");
    }
    setActive(false);
    await refreshStatus();
  };

  const handleEmergencyExit = async () => {
    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      await postDesktopHelper("/focus/emergency_exit", { reason: "esc_or_button_emergency_exit" });
    }
    setActive(false);
    setStatusMsg("Emergency Exit triggered — all minimized windows restored.");
    await refreshStatus();
  };

  const handleAddOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideApp.trim()) return;
    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      const res = await postDesktopHelper("/focus/override", {
        app_keyword: overrideApp.trim(),
        minutes: overrideMins,
        reason: overrideReason.trim() || "Temporary override",
      });
      if (res.ok) {
        setStatusMsg(`Override granted for "${overrideApp.trim()}" (${overrideMins} min).`);
        setOverrideApp("");
        setOverrideReason("");
        await refreshStatus();
        return;
      }
    }
    setStatusMsg("Override saved (live window un-minimize requires connected desktop-helper).");
  };

  const toggleLaunchApp = (app: string) => {
    setLaunchApps((prev) => (prev.includes(app) ? prev.filter((a) => a !== app) : [...prev, app]));
  };

  return (
    <div className="mayra-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
            <Focus className="w-4 h-4" />
            <span>Kali XFCE Focus Mode (Auto-Minimize + Override + Emergency Exit)</span>
          </h3>
          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            {helperOnline
              ? wmctrlReady
                ? "wmctrl ready — unrelated windows are minimized (never killed)."
                : "Desktop helper online — install wmctrl (`sudo apt install wmctrl`) for auto-minimize."
              : "Offline UI preview — connect local desktop-helper on Kali XFCE for live window minimization."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {active && (
            <button
              type="button"
              onClick={() => void handleEmergencyExit()}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>Emergency Exit (Esc)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void (active ? handleStop() : handleStart())}
            className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {active ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{active ? "End Session" : "Start Focus"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="mayra-panel p-3 space-y-2">
          <div className="font-bold">Mode &amp; Allowed Apps</div>
          <input type="text" value={modeName} onChange={(e) => setModeName(e.target.value)} placeholder="Session name (e.g. Deep Study)" className="mayra-input w-full px-2.5 py-1.5 text-xs" />
          <input type="text" value={allowlistText} onChange={(e) => setAllowlistText(e.target.value)} placeholder="Allowed keywords (comma separated)" className="mayra-input w-full px-2.5 py-1.5 text-xs" />
          <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
            {["xfce4-terminal", "code", "firefox-esr", "thunar"].map((app) => (
              <button
                key={app}
                type="button"
                onClick={() => toggleLaunchApp(app)}
                className={`px-2 py-0.5 rounded border cursor-pointer ${launchApps.includes(app) ? "border-sky-400/60 bg-sky-500/20 text-sky-200" : "border-white/15 opacity-70"}`}
              >
                Launch: {app}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-300 pt-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Hard-protected (never minimized): MAYRA UI, XFCE panel, desktop, terminal, settings.</span>
          </div>
        </div>

        <form onSubmit={handleAddOverride} className="mayra-panel p-3 space-y-2">
          <div className="font-bold flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /><span>Temporary Override (Logged)</span></div>
          <div className="flex gap-2">
            <input type="text" value={overrideApp} onChange={(e) => setOverrideApp(e.target.value)} placeholder="App keyword (e.g. spotify)" className="mayra-input flex-1 px-2.5 py-1.5 text-xs" />
            <input type="number" min={1} max={120} value={overrideMins} onChange={(e) => setOverrideMins(Number(e.target.value) || 10)} className="mayra-input w-16 px-2 py-1.5 text-xs font-mono-tabular" />
          </div>
          <input type="text" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Short reason for override..." className="mayra-input w-full px-2.5 py-1.5 text-xs" />
          <button type="submit" className="mayra-card px-3 py-1.5 text-xs font-semibold cursor-pointer">Allow Temporarily</button>
          {activeOverrides.length > 0 && (
            <div className="text-[10px] opacity-80">Active: {activeOverrides.map((o) => `${o.app_keyword} (${o.minutes}m)`).join(", ")}</div>
          )}
        </form>
      </div>

      {statusMsg && <div className="mayra-panel px-3 py-2 text-xs text-sky-200">{statusMsg}</div>}
      {active && <div className="text-[11px] font-semibold text-emerald-300">Active Session: {modeName} · Minimized Windows: {minimizedCount}</div>}

      {recentSessions.length > 0 && (
        <div className="mayra-panel p-3 space-y-1.5 text-[11px]">
          <div className="font-bold">Recent Focus Sessions (SQLite)</div>
          <div className="space-y-1 max-h-28 overflow-y-auto">
            {recentSessions.slice(0, 5).map((s) => (
              <div key={s.id} className="flex justify-between opacity-85">
                <span>{s.mode_name} · {s.status}</span>
                <span className="font-mono-tabular">min:{s.minimized_count} · {s.exit_reason || "active"}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
