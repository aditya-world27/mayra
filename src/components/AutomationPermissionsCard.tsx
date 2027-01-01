import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  OctagonX,
  Play,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import {
  ALWAYS_ALLOW_CATEGORIES,
  AlwaysAllowCategory,
  PERMISSION_PREFS_EVENT,
  PermissionPrefsState,
  loadPermissionPrefs,
  savePermissionPrefs,
  setAutomationPermissionsEnabled,
} from "../lib/permissionPrefs";
import { desktopBridge, useDesktopBridgeStatus } from "../lib/desktopBridge";
import type { OsCapabilities } from "../types/mayra";

interface AutomationPermissionsCardProps {
  osCapabilities?: OsCapabilities | null;
}

export const AutomationPermissionsCard: React.FC<AutomationPermissionsCardProps> = ({
  osCapabilities,
}) => {
  const [prefs, setPrefs] = useState<PermissionPrefsState>(() => loadPermissionPrefs());
  const bridge = useDesktopBridgeStatus();

  useEffect(() => {
    const sync = () => setPrefs(loadPermissionPrefs());
    window.addEventListener(PERMISSION_PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PERMISSION_PREFS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isOn = prefs.automationEnabled;

  const handleToggleMaster = () => {
    const next = setAutomationPermissionsEnabled(!isOn);
    setPrefs(next);
  };

  const handleToggleCategory = (key: AlwaysAllowCategory) => {
    const next: PermissionPrefsState = {
      ...prefs,
      alwaysAllowAll: false,
      categories: {
        ...prefs.categories,
        [key]: !prefs.categories[key],
      },
      updatedAt: new Date().toISOString(),
    };
    savePermissionPrefs(next);
    setPrefs(next);
  };

  const helperOnline = bridge.status === "connected" && !bridge.emergencyStopped;

  return (
    <section
      className="mayra-panel p-5 space-y-4 border"
      style={{ borderColor: isOn ? "var(--m-accent)" : "var(--m-border)" }}
      aria-label="Automation Permissions"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="text-xs font-medium" style={{ color: "var(--m-muted)" }}>
            Centralized Control · {bridge.emergencyStopped ? "Emergency Stopped" : isOn ? "Enabled" : "Disabled"}
          </div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            {isOn ? (
              <ShieldCheck className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            ) : (
              <ShieldOff className="w-5 h-5 text-rose-400" />
            )}
            <span>Automation Permissions</span>
          </h3>
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: "var(--m-muted)" }}>
            {isOn
              ? "Supported ordinary actions (open apps, click, type, scroll, navigate, search, read visible pages) execute without repeated dialogs."
              : "Automation is turned OFF. MAYRA cannot execute desktop or browser automation actions until you turn it back ON."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleMaster}
            className={`px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap border transition-colors ${
              isOn ? "mayra-accent-btn" : "mayra-card"
            }`}
            style={{ borderRadius: "var(--m-radius)" }}
            aria-pressed={isOn}
          >
            {isOn ? "Automation: ON" : "Automation: OFF"}
          </button>

          {bridge.emergencyStopped ? (
            <button
              type="button"
              onClick={() => void desktopBridge.resume()}
              className="px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 border border-emerald-500/45 bg-emerald-500/15 text-emerald-300 cursor-pointer whitespace-nowrap"
              style={{ borderRadius: "var(--m-radius)" }}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => desktopBridge.emergencyStop("button")}
              className="px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 border border-rose-500/45 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer whitespace-nowrap"
              style={{ borderRadius: "var(--m-radius)" }}
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span>Emergency Stop</span>
            </button>
          )}
        </div>
      </div>

      {/* Live status strip (honest reporting) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="mayra-card p-3 space-y-0.5">
          <div style={{ color: "var(--m-muted)" }}>Master Switch</div>
          <div className="font-semibold font-mono-tabular">
            {isOn ? "ON · Saved" : "OFF · Blocked"}
          </div>
        </div>
        <div className="mayra-card p-3 space-y-0.5">
          <div style={{ color: "var(--m-muted)" }}>Desktop Helper</div>
          <div className="font-semibold font-mono-tabular">
            {bridge.emergencyStopped
              ? "Stopped (Resume required)"
              : helperOnline
                ? "Connected (127.0.0.1:8765)"
                : bridge.status === "unauthorized"
                  ? "Token Required"
                  : "Offline"}
          </div>
        </div>
        <div className="mayra-card p-3 space-y-0.5">
          <div style={{ color: "var(--m-muted)" }}>OS Display</div>
          <div className="font-semibold font-mono-tabular">
            {osCapabilities
              ? osCapabilities.hasGuiDisplay
                ? `${osCapabilities.platform} · GUI Ready`
                : `${osCapabilities.platform} · Headless`
              : helperOnline
                ? "Helper GUI Active"
                : "Not Detected"}
          </div>
        </div>
      </div>

      {/* Category controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {ALWAYS_ALLOW_CATEGORIES.map((cat) => {
          const active = isOn && (prefs.alwaysAllowAll || prefs.categories[cat.key]);
          const osUnavailable =
            (cat.key === "accessibility" || cat.key === "application_control" || cat.key === "file_access") &&
            !helperOnline;
          return (
            <div
              key={cat.key}
              className="mayra-card p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{cat.label}</div>
                <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                  {osUnavailable ? "Desktop helper offline — OS control unavailable" : cat.desc}
                </div>
              </div>
              <button
                type="button"
                disabled={!isOn}
                onClick={() => handleToggleCategory(cat.key)}
                className="px-2.5 py-1 text-[11px] font-semibold cursor-pointer shrink-0 border disabled:opacity-40"
                style={{
                  borderRadius: "calc(var(--m-radius) - 4px)",
                  borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                  backgroundColor: active ? "var(--m-accent-soft)" : "transparent",
                  color: active ? "var(--m-accent)" : "var(--m-muted)",
                }}
              >
                {active ? "Allowed" : "Off"}
              </button>
            </div>
          );
        })}
      </div>

      <div
        className="p-3 text-[11px] leading-relaxed flex items-start gap-2 border"
        style={{
          borderRadius: "var(--m-radius)",
          borderColor: "var(--m-border)",
          color: "var(--m-muted)",
        }}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
        <span>
          Even when Automation Permissions is ON, MAYRA always asks an extra confirmation before payments, purchases, account deletion, irreversible file deletion, password changes, sending sensitive messages, or arbitrary shell commands — and never bypasses CAPTCHA/OTP.
        </span>
      </div>
    </section>
  );
};
