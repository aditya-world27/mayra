import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  MonitorDown,
  Smartphone,
  Terminal,
  X,
} from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../lib/usePWAInstall";
import { isCapacitorNative } from "../lib/mobileRuntime";
import {
  detectUserOs,
  downloadLinuxDesktopShortcut,
  downloadWindowsAppLauncher,
  downloadWindowsAutoStartInstaller,
  getOneLineKaliInstallCommand,
} from "../lib/desktopLauncherDownload";

interface PWAInstallButtonProps {
  compact?: boolean;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  label = "Install App",
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [downloadedMsg, setDownloadedMsg] = useState<string | null>(null);

  if (isCapacitorNative() || isInstalled) {
    return null;
  }

  const os = typeof navigator !== "undefined" ? detectUserOs() : "linux";
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const handlePrimaryClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowModal(true);
  };

  const flashDownload = (msg: string) => {
    setDownloadedMsg(msg);
    window.setTimeout(() => setDownloadedMsg(null), 4000);
  };

  const oneLineKaliCmd =
    typeof window !== "undefined"
      ? getOneLineKaliInstallCommand()
      : 'curl -fsSL "http://127.0.0.1:3000/install-kali.sh" | bash';

  const copyLinuxCmd = async () => {
    try {
      await navigator.clipboard.writeText(oneLineKaliCmd);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePrimaryClick}
        className={
          compact
            ? "mayra-accent-btn h-9 px-2.5 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer whitespace-nowrap"
            : "mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        }
        title="Install MAYRA AI as a standalone Desktop App"
      >
        <MonitorDown className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>

      {showModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowModal(false)}
          >
            <div
              className="w-full max-w-md mayra-panel p-5 space-y-4 shadow-2xl border"
              style={{ borderColor: "var(--m-border)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: "linear-gradient(135deg, rgba(56,189,248,0.22), rgba(14,165,233,0.08))",
                      border: "1px solid rgba(56,189,248,0.35)",
                    }}
                  >
                    <Laptop className="w-5 h-5 text-sky-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold">Install MAYRA AI Desktop App</h3>
                    <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Zero ZIP, zero Node/Electron, no domain cost — auto-opens on boot.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                  aria-label="Close install dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <div className="mayra-card p-3.5 text-xs space-y-1.5 leading-relaxed">
                  <div className="font-bold flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-sky-400" />
                    <span>iPhone / iPad App Install</span>
                  </div>
                  <p style={{ color: "var(--m-muted)" }}>
                    1. Tap the <strong>Share</strong> button in Safari.<br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                    3. Tap <strong>Add</strong> — MAYRA opens full-screen like a native app.
                  </p>
                </div>
              ) : (
                <>
                  {inIframe && (
                    <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-[11px] flex items-center justify-between gap-2">
                      <span className="text-amber-100">
                        Open in a full browser tab to enable the 1-click browser install popup.
                      </span>
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-amber-400 text-black font-bold flex items-center gap-1 shrink-0"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {/* Option 1: Browser Native Install (Best & Easiest) */}
                  <div className="mayra-card p-3.5 space-y-1.5">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <MonitorDown className="w-3.5 h-3.5 text-sky-400" />
                      <span>Method 1: Instant Browser App Install (Easiest)</span>
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                      In Chrome, Edge, Brave, or Chromium, click the{" "}
                      <strong className="text-white">Install icon (⊕ / computer)</strong> on the right side
                      of the address bar — or open Menu (⋮) →{" "}
                      <strong className="text-white">Install MAYRA AI</strong>.
                    </p>
                  </div>

                  {/* Option 2: Zero-ZIP 1-Line Kali Auto-Setup + Windows Launcher */}
                  <div className="mayra-card p-3.5 space-y-2.5">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Method 2: Kali Auto-Start + Full PC Control (1 Line)</span>
                    </div>

                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                      Paste this single command in your Kali terminal once. It installs the full Python helper,
                      enables standalone Chromium boot auto-open, and pairs automatically (no ZIP needed).
                    </p>

                    <div className="flex items-center justify-between gap-2 rounded-lg bg-black/40 border border-sky-400/30 px-2.5 py-2">
                      <code className="text-[10px] font-mono-tabular truncate text-sky-200">
                        {oneLineKaliCmd}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyLinuxCmd()}
                        className="text-[10px] px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedCmd ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedCmd ? "Copied!" : "Copy"}</span>
                      </button>
                    </div>

                    <p className="text-[10px] text-amber-200/85 leading-snug">
                      Tip: When Chromium opens, click <strong>Allow</strong> once if asked for local network access.
                      Future web/AI updates arrive automatically with zero extra steps.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          downloadWindowsAutoStartInstaller();
                          flashDownload(
                            "Downloaded MAYRA-AI-Setup-Windows.bat — double-click it to install Desktop icon + Auto-start!"
                          );
                        }}
                        className={`px-3 py-2 rounded-xl border text-left cursor-pointer transition ${
                          os === "windows"
                            ? "border-sky-400/60 bg-sky-500/15 hover:bg-sky-500/25"
                            : "border-white/10 bg-white/5 hover:bg-white/10"
                        }`}
                      >
                        <div className="text-[11px] font-bold flex items-center gap-1.5">
                          <Laptop className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Windows App Setup</span>
                        </div>
                        <div className="text-[10px] opacity-75 mt-0.5">
                          Double-click .bat · Auto-opens on boot
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          downloadLinuxDesktopShortcut();
                          flashDownload("Downloaded MAYRA-AI.desktop shortcut.");
                        }}
                        className="px-3 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-left cursor-pointer transition"
                      >
                        <div className="text-[11px] font-bold flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5 text-sky-300" />
                          <span>Only Linux .desktop</span>
                        </div>
                        <div className="text-[10px] opacity-75 mt-0.5">
                          Web window only (no helper)
                        </div>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          downloadWindowsAppLauncher();
                          flashDownload("Downloaded MAYRA-AI.bat launcher.");
                        }}
                        className="px-2 py-1 rounded border border-white/10 hover:bg-white/10 cursor-pointer"
                      >
                        Only Windows .bat
                      </button>
                    </div>

                    {downloadedMsg && (
                      <p className="text-[11px] font-semibold text-emerald-300">{downloadedMsg}</p>
                    )}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="mayra-accent-btn w-full py-2 text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500/95 px-3 py-1.5 text-xs font-bold text-black shadow-lg">
      <span className="h-2 w-2 rounded-full bg-black animate-pulse" />
      <span>Offline Mode — Local cached shell active</span>
    </div>
  );
};
