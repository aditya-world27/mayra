import React, { useEffect, useState } from "react";
import {
  Activity,
  Cpu,
  HardDrive,
  Layers,
  MousePointer2,
  Play,
  Shield,
  Thermometer,
  Wifi,
  X,
} from "lucide-react";
import { fetchHonestMetrics } from "../lib/visualIntelligenceClient";
import type {
  HonestSystemMetrics,
  VisualFeatureFlags,
  VisualFeatureKey,
} from "../types/visualIntelligence";

export interface MayraHudWidgetProps {
  visible: boolean;
  onToggleVisible: (next: boolean) => void;
  settings: VisualFeatureFlags;
  onToggleFeature: (key: VisualFeatureKey, next: boolean) => void;
  onTriggerDemoCursor?: () => void;
}

const INITIAL_METRICS: HonestSystemMetrics = {
  cpuPercent: "Unavailable",
  ramPercent: "Unavailable",
  diskPercent: "Unavailable",
  diskFreeGb: "Unavailable",
  gpuPercent: "Unavailable",
  gpuTempC: "Unavailable",
  cpuTempC: "Unavailable",
  networkStatus: "Unavailable",
  helperConnected: false,
  displaySession: "Browser Mode",
};

function fmtVal(val: number | "Unavailable", suffix: string): string {
  return val === "Unavailable" ? "Unavailable" : `${val}${suffix}`;
}

/**
 * Compact floating Mini HUD toggled with Ctrl + Alt + H.
 * Displays honest sensor metrics ('Unavailable' when not exposed) and quick feature toggles.
 */
export const MayraHudWidget: React.FC<MayraHudWidgetProps> = ({
  visible,
  onToggleVisible,
  settings,
  onToggleFeature,
  onTriggerDemoCursor,
}) => {
  const [metrics, setMetrics] = useState<HonestSystemMetrics>(INITIAL_METRICS);

  // Global keyboard shortcut: Ctrl + Alt + H (uses event.code for macOS/international keyboards)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isH = event.code === "KeyH" || event.key.toLowerCase() === "h";
      if (event.ctrlKey && event.altKey && isH) {
        event.preventDefault();
        onToggleVisible(!visible);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, onToggleVisible]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const poll = async () => {
      const next = await fetchHonestMetrics();
      if (active) setMetrics(next);
    };
    poll();
    const timer = window.setInterval(poll, 6000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [visible]);

  if (!visible) return null;

  const quickToggles: Array<{ key: VisualFeatureKey; label: string; icon: React.ReactNode }> = [
    { key: "visual_cursor", label: "Cursor", icon: <MousePointer2 className="w-3.5 h-3.5" /> },
    { key: "screen_overlay", label: "Overlay", icon: <Layers className="w-3.5 h-3.5" /> },
    { key: "screen_privacy_mode", label: "Privacy", icon: <Shield className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      role="region"
      aria-label="MAYRA Mini HUD"
      className="fixed top-4 right-4 z-[100] w-72 max-w-[calc(100vw-2rem)] mayra-panel p-3.5 backdrop-blur-md shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[var(--m-border)]">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-4 h-4 shrink-0 text-[var(--m-accent)]" />
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wide text-[var(--m-text)]">
              MAYRA Mini HUD
            </div>
            <div className="text-[10px] text-[var(--m-muted)] truncate">
              {metrics.helperConnected
                ? `Helper connected • ${metrics.displaySession}`
                : `${metrics.displaySession} • Ctrl+Alt+H`}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleVisible(false)}
          className="p-1 rounded hover:bg-[var(--m-hover)] text-[var(--m-muted)] hover:text-[var(--m-text)] cursor-pointer"
          aria-label="Hide Mini HUD"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px] mb-3 font-mono-tabular">
        <div className="p-2 rounded border border-[var(--m-border)] bg-[var(--m-card)]">
          <div className="flex items-center gap-1 text-[10px] text-[var(--m-muted)]">
            <Cpu className="w-3 h-3" /> CPU
          </div>
          <div className="font-semibold text-[var(--m-text)]">{fmtVal(metrics.cpuPercent, "%")}</div>
        </div>
        <div className="p-2 rounded border border-[var(--m-border)] bg-[var(--m-card)]">
          <div className="text-[10px] text-[var(--m-muted)]">RAM</div>
          <div className="font-semibold text-[var(--m-text)]">{fmtVal(metrics.ramPercent, "%")}</div>
        </div>
        <div className="p-2 rounded border border-[var(--m-border)] bg-[var(--m-card)]">
          <div className="flex items-center gap-1 text-[10px] text-[var(--m-muted)]">
            <HardDrive className="w-3 h-3" /> Disk
          </div>
          <div className="font-semibold text-[var(--m-text)]">
            {fmtVal(metrics.diskPercent, "%")}
          </div>
        </div>
        <div className="p-2 rounded border border-[var(--m-border)] bg-[var(--m-card)]">
          <div className="text-[10px] text-[var(--m-muted)]">GPU</div>
          <div className="font-semibold text-[var(--m-text)]">{fmtVal(metrics.gpuPercent, "%")}</div>
        </div>
        <div className="p-2 rounded border border-[var(--m-border)] bg-[var(--m-card)]">
          <div className="flex items-center gap-1 text-[10px] text-[var(--m-muted)]">
            <Thermometer className="w-3 h-3" /> Temp
          </div>
          <div className="font-semibold text-[var(--m-text)]">
            {metrics.cpuTempC !== "Unavailable"
              ? `${metrics.cpuTempC}°C`
              : metrics.gpuTempC !== "Unavailable"
                ? `${metrics.gpuTempC}°C`
                : "Unavailable"}
          </div>
        </div>
        <div className="p-2 rounded border border-[var(--m-border)] bg-[var(--m-card)]">
          <div className="flex items-center gap-1 text-[10px] text-[var(--m-muted)]">
            <Wifi className="w-3 h-3" /> Net
          </div>
          <div className="font-semibold text-[var(--m-text)] truncate">{metrics.networkStatus}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {quickToggles.map((item) => {
          const active = settings[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggleFeature(item.key, !active)}
              className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                active
                  ? "border-[var(--m-accent)] bg-[var(--m-accent-soft)] text-[var(--m-text)]"
                  : "border-[var(--m-border)] bg-[var(--m-card)] text-[var(--m-muted)] hover:text-[var(--m-text)]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
        {onTriggerDemoCursor && (
          <button
            type="button"
            onClick={onTriggerDemoCursor}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-[11px] font-semibold border border-[var(--m-accent)] bg-[var(--m-accent-soft)] text-[var(--m-text)] hover:brightness-110 cursor-pointer"
          >
            <Play className="w-3 h-3" />
            <span>Demo</span>
          </button>
        )}
      </div>
    </div>
  );
};
