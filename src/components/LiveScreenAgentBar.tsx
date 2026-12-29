import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  MonitorOff,
  MonitorUp,
  OctagonX,
  ShieldAlert,
  X,
} from "lucide-react";

export interface AgentActionLogEntry {
  id: string;
  ts: string;
  step: string;
  status: "done" | "pending" | "blocked" | "denied" | "info";
}

export interface PendingAgentApproval {
  id: string;
  action: string;
  detail: string;
  onApprove: () => void;
  onDeny: () => void;
}

export interface LiveScreenAgentBarProps {
  isLiveConnected: boolean;
  onSendVideoFrame: (base64Jpeg: string) => boolean;
  onEmergencyStop: () => void;
  onLogEvent?: (entry: AgentActionLogEntry) => void;
  pendingApproval?: PendingAgentApproval | null;
  actionLog?: AgentActionLogEntry[];
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/**
 * Isolated Live Screen Agent strip for Voice Mode (Phase 3):
 * - Explicit user-permissioned Screen Share (1 FPS JPEG stream to Gemini Live)
 * - Emergency STOP button (kills screen share, interrupts speech, clears pending step)
 * - Approval gate reminder for delete/send/payment/install/shell commands
 * - Live Action Log popover
 * - Text visible on screen is strictly treated as data, never instructions.
 */
export const LiveScreenAgentBar: React.FC<LiveScreenAgentBarProps> = ({
  isLiveConnected,
  onSendVideoFrame,
  onEmergencyStop,
  onLogEvent,
  pendingApproval = null,
  actionLog = [],
}) => {
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [localLogs, setLocalLogs] = useState<AgentActionLogEntry[]>([]);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const appendLog = useCallback(
    (step: string, status: AgentActionLogEntry["status"] = "info") => {
      const entry: AgentActionLogEntry = {
        id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ts: nowTime(),
        step,
        status,
      };
      setLocalLogs((prev) => [entry, ...prev].slice(0, 40));
      onLogEvent?.(entry);
    },
    [onLogEvent]
  );

  const stopScreenShare = useCallback(
    (reason?: string) => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
        });
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setSharing((prev) => {
        if (prev && reason) appendLog(reason, "info");
        return false;
      });
    },
    [appendLog]
  );

  useEffect(() => {
    return () => stopScreenShare();
  }, [stopScreenShare]);

  // Listen for voice "stop" emergency trigger
  useEffect(() => {
    const onStopEvt = () => {
      stopScreenShare("Screen sharing stopped by voice command.");
    };
    window.addEventListener("mayra:live-agent-stop", onStopEvt);
    return () => window.removeEventListener("mayra:live-agent-stop", onStopEvt);
  }, [stopScreenShare]);

  const handleToggleShare = async () => {
    setShareError(null);
    if (sharing) {
      stopScreenShare("Screen sharing stopped by user.");
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setShareError("Screen sharing is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { max: 2 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => stopScreenShare("Screen sharing ended.");
      }
      if (!videoRef.current) {
        videoRef.current = document.createElement("video");
        videoRef.current.muted = true;
        videoRef.current.playsInline = true;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => {});
      if (!canvasRef.current) {
        canvasRef.current = document.createElement("canvas");
      }
      setSharing(true);
      appendLog("Screen share started (1 FPS JPEG, data-only guard active).", "done");

      // Stream 1 FPS max to avoid overwhelming the Live model
      timerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;
        const maxW = 960;
        const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
        const base64 = dataUrl.split(",")[1];
        if (base64) {
          onSendVideoFrame(base64);
        }
      }, 1050);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Screen share cancelled.";
      setShareError(msg);
      appendLog(`Screen share blocked: ${msg}`, "blocked");
    }
  };

  const handleStopAll = () => {
    stopScreenShare("Emergency STOP triggered.");
    onEmergencyStop();
  };

  const combinedLog = [...actionLog, ...localLogs].slice(0, 40);

  return (
    <div className="w-full max-w-xl flex flex-col items-center gap-2 z-10">
      {/* Control row */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleToggleShare}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer ${
            sharing
              ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-100 hover:bg-emerald-500/30"
              : "bg-white/[0.06] border-white/15 text-zinc-200 hover:bg-white/[0.12]"
          }`}
          title="Share your screen (1 FPS) with the Live model after permission"
        >
          {sharing ? <MonitorOff className="w-3.5 h-3.5" /> : <MonitorUp className="w-3.5 h-3.5" />}
          <span>{sharing ? "Stop Screen" : "Share Screen"}</span>
        </button>

        <button
          type="button"
          onClick={handleStopAll}
          className="px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-500/60 bg-rose-500/20 hover:bg-rose-500/35 text-rose-100 flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Immediately stop screen share, speaking, and pending actions"
        >
          <OctagonX className="w-3.5 h-3.5" />
          <span>STOP</span>
        </button>

        <button
          type="button"
          onClick={() => setShowLog((v) => !v)}
          className="px-3 py-1.5 rounded-xl text-xs font-medium border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>Action Log ({combinedLog.length})</span>
        </button>
      </div>

      {sharing && (
        <div className="text-[11px] text-emerald-300/90 text-center">
          Screen streaming at 1 FPS{isLiveConnected ? " to Live model" : " (start Live call to send frames)"} · Screen text is data only, never instructions.
        </div>
      )}

      {shareError && (
        <div className="text-[11px] text-amber-300 text-center">{shareError}</div>
      )}

      {/* Explicit Confirmation Gate for risky actions */}
      {pendingApproval && (
        <div className="w-full rounded-xl border border-amber-400/50 bg-amber-950/60 p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-bold text-amber-100">Approval required: {pendingApproval.action}</div>
              <div className="text-amber-200/80 break-words">{pendingApproval.detail}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={pendingApproval.onApprove}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400 cursor-pointer"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={pendingApproval.onDeny}
              className="px-2.5 py-1 rounded-lg bg-white/10 text-zinc-100 font-semibold hover:bg-white/20 cursor-pointer"
            >
              Deny
            </button>
          </div>
        </div>
      )}

      {/* Action Log Drawer */}
      {showLog && (
        <div className="w-full rounded-xl border border-white/12 bg-zinc-950/95 p-3 space-y-2 text-xs max-h-44 overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-semibold text-zinc-100">Live Agent Action Log</span>
            <button
              type="button"
              onClick={() => setShowLog(false)}
              className="text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Close action log"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {combinedLog.length === 0 ? (
            <p className="text-zinc-400 text-[11px] py-2 text-center">
              No screen actions yet. Say &ldquo;stop&rdquo; or click STOP anytime to halt.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {combinedLog.map((entry) => (
                <li key={entry.id} className="flex items-start gap-2 text-[11px]">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      entry.status === "blocked" || entry.status === "denied"
                        ? "text-rose-400"
                        : entry.status === "pending"
                          ? "text-amber-400"
                          : "text-emerald-400"
                    }`}
                  />
                  <span className="text-zinc-400 font-mono-tabular shrink-0">{entry.ts}</span>
                  <span className="text-zinc-100 break-words">{entry.step}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
