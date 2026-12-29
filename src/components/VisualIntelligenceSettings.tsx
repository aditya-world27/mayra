import React, { useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Info,
  MousePointer2,
  Play,
  ShieldCheck,
  Terminal,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_VISUAL_SETTINGS,
  VISUAL_FEATURE_CATALOG,
  type VisualFeatureFlags,
  type VisualFeatureKey,
} from "../types/visualIntelligence";
import {
  loadVisualSettings,
  previewVoiceIntent,
  saveVisualSettings,
  syncFeatureToggleToHelper,
} from "../lib/visualIntelligenceClient";

export interface VisualIntelligenceSettingsProps {
  settings?: VisualFeatureFlags;
  onChange?: (next: VisualFeatureFlags) => void;
  onTriggerDemoCursor?: () => void;
  onClearOverlay?: () => void;
  onRunVisualCommand?: (command: string) => string;
}

const INSTALL_CMD = "pip install -r desktop-helper/requirements-visual.txt";

/**
 * Standalone "VISUAL INTELLIGENCE & DESKTOP CONTROL" Settings section.
 * Persists safely in localStorage and optionally notifies the local helper (port 8771).
 */
export const VisualIntelligenceSettings: React.FC<VisualIntelligenceSettingsProps> = ({
  settings: controlledSettings,
  onChange,
  onTriggerDemoCursor,
  onClearOverlay,
  onRunVisualCommand,
}) => {
  const [internalSettings, setInternalSettings] = useState<VisualFeatureFlags>(() =>
    loadVisualSettings(),
  );
  const [syncMessage, setSyncMessage] = useState<string>("");
  const [commandResult, setCommandResult] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [commandInput, setCommandInput] = useState("highlight submit button");

  const activeSettings = controlledSettings ?? internalSettings;
  const preview = previewVoiceIntent(commandInput);

  const applySettings = (next: VisualFeatureFlags) => {
    saveVisualSettings(next);
    if (onChange) {
      onChange(next);
    } else {
      setInternalSettings(next);
    }
  };

  const handleToggle = async (key: VisualFeatureKey) => {
    const nextValue = !activeSettings[key];
    const next: VisualFeatureFlags = { ...activeSettings, [key]: nextValue };
    applySettings(next);
    const syncRes = await syncFeatureToggleToHelper(key, nextValue);
    if (syncRes.synced) {
      setSyncMessage(`'${key}' synced to local desktop helper.`);
    } else if (syncRes.error) {
      setSyncMessage(syncRes.error);
    } else {
      setSyncMessage(
        `${nextValue ? "Enabled" : "Disabled"} '${key}' in browser mode.`,
      );
    }
  };

  const handleRunCommand = () => {
    const cmd = commandInput.trim();
    if (!cmd) return;
    if (onRunVisualCommand) {
      setCommandResult(onRunVisualCommand(cmd));
      return;
    }
    setCommandResult(`Parsed '${preview.action}' (${preview.safety}).`);
  };

  const handleResetDefaults = () => {
    applySettings({ ...DEFAULT_VISUAL_SETTINGS });
    if (onClearOverlay) onClearOverlay();
    setCommandResult("");
    setSyncMessage("Restored privacy-first defaults (Vision, OCR, Automation, Wake OFF).");
  };

  const handleCopyInstall = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_CMD);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-labelledby="visual-intelligence-heading"
      className="mayra-card p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--m-border)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--m-accent)]" />
            <h3
              id="visual-intelligence-heading"
              className="text-sm font-semibold tracking-wider uppercase text-[var(--m-text)]"
            >
              Visual Intelligence &amp; Desktop Control
            </h3>
          </div>
          <p className="text-xs text-[var(--m-muted)] max-w-2xl">
            Optional OpenSkydive-style visual cursor, click-through screen overlay, floating
            explanation cards, and privacy-first PC automation. Core MAYRA features continue working
            normally even when all switches are OFF.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggle("mini_hud")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border border-[var(--m-border)] bg-[var(--m-input)] text-[var(--m-text)] hover:border-[var(--m-accent)] cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 text-[var(--m-accent)]" />
            {activeSettings.mini_hud ? "Hide Mini HUD" : "Open Mini HUD"}
          </button>
          {onTriggerDemoCursor && (
            <button
              type="button"
              onClick={onTriggerDemoCursor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border border-[var(--m-accent)] bg-[var(--m-accent-soft)] text-[var(--m-text)] hover:brightness-110 cursor-pointer"
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              Test Cursor
            </button>
          )}
          {onClearOverlay && (
            <button
              type="button"
              onClick={onClearOverlay}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border border-[var(--m-border)] text-[var(--m-muted)] hover:text-[var(--m-text)] hover:border-[var(--m-accent)] cursor-pointer"
              aria-label="Clear active overlay"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-1.5 rounded text-xs font-medium border border-[var(--m-border)] text-[var(--m-muted)] hover:text-[var(--m-text)] hover:border-[var(--m-accent)] cursor-pointer"
          >
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Quick 3-step verification guide */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
        <div className="px-3 py-2 rounded-lg border border-[var(--m-border)] bg-[var(--m-input)]">
          <span className="font-semibold text-[var(--m-accent)]">1. AI Cursor:</span>{" "}
          <span className="text-[var(--m-muted)]">Click <strong>Test Cursor</strong> above to glide MAYRA&apos;s own pointer with highlight &amp; arrow.</span>
        </div>
        <div className="px-3 py-2 rounded-lg border border-[var(--m-border)] bg-[var(--m-input)]">
          <span className="font-semibold text-[var(--m-accent)]">2. Mini HUD:</span>{" "}
          <span className="text-[var(--m-muted)]">Click <strong>Open Mini HUD</strong> or press <strong>Ctrl + Alt + H</strong> anywhere.</span>
        </div>
        <div className="px-3 py-2 rounded-lg border border-[var(--m-border)] bg-[var(--m-input)]">
          <span className="font-semibold text-[var(--m-accent)]">3. Image Search:</span>{" "}
          <span className="text-[var(--m-muted)]">In Chat ask <em>&quot;Taj Mahal dikhao&quot;</em> to see live photos, links &amp; <strong>Point Cursor</strong>.</span>
        </div>
      </div>

      {/* 10 Independent ON/OFF Switches */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {VISUAL_FEATURE_CATALOG.map((feature) => {
          const enabled = activeSettings[feature.key];
          return (
            <div
              key={feature.key}
              className="flex items-start justify-between gap-3 p-3.5 rounded-lg border border-[var(--m-border)] bg-[var(--m-input)]"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[var(--m-text)]">
                    {feature.label}
                  </span>
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                      enabled
                        ? "border-[var(--m-accent)] text-[var(--m-accent)] bg-[var(--m-accent-soft)]"
                        : "border-[var(--m-border)] text-[var(--m-muted)]"
                    }`}
                  >
                    {enabled ? "ON" : "OFF"}
                  </span>
                  {feature.privacySensitive && (
                    <span className="text-[10px] text-[var(--m-muted)]">Permission gated</span>
                  )}
                </div>
                <p className="text-[11px] leading-snug text-[var(--m-muted)]">
                  {feature.description}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-[var(--m-muted)]/90 pt-0.5">
                  <Info className="w-3 h-3 shrink-0" />
                  <span>{feature.permissionNote}</span>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={`Toggle ${feature.label}`}
                onClick={() => void handleToggle(feature.key)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                  enabled
                    ? "bg-[var(--m-accent)] border-[var(--m-accent)]"
                    : "bg-[var(--m-card)] border-[var(--m-border)]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    enabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      {syncMessage && (
        <div className="text-[11px] text-[var(--m-text)] px-3 py-2 rounded border border-[var(--m-border)] bg-[var(--m-input)]">
          {syncMessage}
        </div>
      )}

      {/* Interactive Voice Command Runner & Local Helper Install */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
        <div className="p-3.5 rounded-lg border border-[var(--m-border)] bg-[var(--m-input)] space-y-2">
          <div className="text-xs font-semibold text-[var(--m-text)]">
            Try Visual Command (Hindi / English / Hinglish)
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRunCommand();
              }}
              placeholder="e.g. show hud, highlight button, niche scroll karo, rm -rf /"
              className="flex-1 mayra-input px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleRunCommand}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold border border-[var(--m-accent)] bg-[var(--m-accent-soft)] text-[var(--m-text)] hover:brightness-110 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              Run
            </button>
          </div>
          <div className="text-[11px] text-[var(--m-muted)] font-mono-tabular flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>intent: {preview.intent}</span>
            <span>action: {preview.action}</span>
            <span>
              safety:{" "}
              <strong
                className={
                  preview.safety === "blocked"
                    ? "text-rose-400"
                    : preview.safety === "confirm"
                      ? "text-amber-300"
                      : "text-emerald-400"
                }
              >
                {preview.safety}
              </strong>
            </span>
          </div>
          {commandResult && (
            <div className="text-[11px] text-[var(--m-text)] px-2.5 py-1.5 rounded border border-[var(--m-border)] bg-[var(--m-card)]">
              {commandResult}
            </div>
          )}
          {preview.reason && !commandResult && (
            <div className="text-[10px] text-[var(--m-muted)]">{preview.reason}</div>
          )}
        </div>

        <div className="p-3.5 rounded-lg border border-[var(--m-border)] bg-[var(--m-input)] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--m-text)]">
            <Terminal className="w-3.5 h-3.5 text-[var(--m-accent)]" />
            Optional Local Linux Dependencies
          </div>
          <p className="text-[11px] text-[var(--m-muted)]">
            Run locally on Linux only when enabling OS-wide overlay, OCR, or hardware sensors:
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-[11px] px-2.5 py-1.5 rounded bg-[var(--m-card)] border border-[var(--m-border)] text-[var(--m-text)] overflow-x-auto whitespace-nowrap">
              {INSTALL_CMD}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyInstall()}
              className="p-1.5 rounded border border-[var(--m-border)] bg-[var(--m-card)] text-[var(--m-text)] hover:border-[var(--m-accent)] cursor-pointer"
              aria-label="Copy install command"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="text-[10px] text-[var(--m-muted)]">
            Shortcut: <strong>Ctrl + Alt + H</strong> toggles the floating Mini HUD anytime.
          </div>
        </div>
      </div>
    </section>
  );
};
