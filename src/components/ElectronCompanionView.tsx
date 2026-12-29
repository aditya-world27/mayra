import React, { useEffect, useState } from "react";
import {
  GripHorizontal,
  KeyRound,
  MessageSquare,
  Mic,
  Minimize2,
  Send,
  VolumeX,
  X,
} from "lucide-react";
import { VoicePhase } from "../types/mayra";
import { useAuth } from "../lib/authContext";
import {
  broadcastCompanionEvent,
  CompanionBridgeConnectionState,
  connectCompanionSyncSocket,
  isElectronCompanion,
  subscribeCompanionConnection,
  subscribeCompanionEvents,
} from "../lib/companionBridge";

interface ElectronCompanionViewProps {
  phase: VoicePhase;
  audioLevel?: number;
  isListening?: boolean;
  isThinking?: boolean;
  isSpeaking?: boolean;
  aiName: string;
  isAuthenticated?: boolean;
  lastReplyText?: string;
  statusMessage?: string;
  onStartVoiceListen: () => void;
  onStopSpeaking: () => void;
  onSendPrompt: (text: string) => void;
  onSessionSynced?: () => Promise<void> | void;
}

export const ElectronCompanionView: React.FC<ElectronCompanionViewProps> = ({
  phase,
  audioLevel = 0,
  isListening = false,
  isThinking = false,
  isSpeaking = false,
  aiName,
  isAuthenticated = false,
  lastReplyText = "",
  statusMessage = "",
  onStartVoiceListen,
  onStopSpeaking,
  onSendPrompt,
  onSessionSynced,
}) => {
  const { account, user } = useAuth();
  const [hovered, setHovered] = useState(false);
  const [showQuickChat, setShowQuickChat] = useState(false);
  const [quickPrompt, setQuickPrompt] = useState("");
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [pairingInput, setPairingInput] = useState("");
  const [pairingBusy, setPairingBusy] = useState(false);
  const [showPairingModal, setShowPairingModal] = useState(false);
  const [bridgeState, setBridgeState] = useState<CompanionBridgeConnectionState>("disconnected");
  const [mirroredPhase, setMirroredPhase] = useState<VoicePhase>(phase);
  const [mirroredReply, setMirroredReply] = useState<string>("");

  const effectiveAuthenticated = isAuthenticated || Boolean(account || user);
  const effectivePhase: VoicePhase =
    phase !== "idle"
      ? phase
      : isSpeaking
        ? "speaking"
        : isThinking
          ? "thinking"
          : isListening
            ? "listening"
            : mirroredPhase;

  const displayReply = (lastReplyText || mirroredReply || "").trim();

  const flashNotice = (msg: string) => {
    setNoticeText(msg);
    window.setTimeout(() => setNoticeText((prev) => (prev === msg ? null : prev)), 3200);
  };

  useEffect(() => {
    const unsubConn = subscribeCompanionConnection((state) => {
      setBridgeState(state);
    });
    const unsubSocket = connectCompanionSyncSocket("companion");
    const unsubEvents = subscribeCompanionEvents((ev) => {
      if (ev.type === "voice_phase") {
        setMirroredPhase(ev.phase);
      } else if (ev.type === "chat_turn" && ev.role === "assistant") {
        setMirroredReply(ev.text);
      }
    });
    return () => {
      unsubEvents();
      unsubSocket();
      unsubConn();
    };
  }, []);

  const handleExchangePairingToken = async () => {
    const tok = pairingInput.trim();
    if (!tok) return;
    setPairingBusy(true);
    try {
      const res = await fetch("/api/companion/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token: tok }),
      });
      if (res.ok) {
        setShowPairingModal(false);
        setPairingInput("");
        await onSessionSynced?.();
        flashNotice("Signed in to desktop companion");
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        flashNotice(d.error || "Invalid pairing token");
      }
    } catch {
      flashNotice("Unable to reach MAYRA server");
    } finally {
      setPairingBusy(false);
    }
  };

  const handleStartDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, input, textarea")) return;
    if (!isElectronCompanion() || !window.mayraDesktop?.moveWindow) return;
    let lastX = e.screenX;
    let lastY = e.screenY;
    const onMove = (me: PointerEvent) => {
      const dx = me.screenX - lastX;
      const dy = me.screenY - lastY;
      lastX = me.screenX;
      lastY = me.screenY;
      if (dx !== 0 || dy !== 0) {
        window.mayraDesktop?.moveWindow(dx, dy);
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const orbScale =
    effectivePhase === "speaking"
      ? 1.04 + clampedLevel * 0.16
      : effectivePhase === "listening"
        ? 1.02 + clampedLevel * 0.12
        : effectivePhase === "thinking"
          ? 0.98
          : 1;

  const phaseLabel =
    effectivePhase === "listening"
      ? "Listening..."
      : effectivePhase === "thinking"
        ? "Thinking..."
        : effectivePhase === "speaking"
          ? "Speaking..."
          : statusMessage || `${aiName} Ready`;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={handleStartDrag}
      className="relative h-screen w-screen overflow-hidden select-none flex flex-col items-center justify-center bg-transparent text-white"
    >
      {/* Top Drag & Window Controls */}
      <div
        className={`absolute top-2 inset-x-2 z-20 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-full backdrop-blur-md border transition-opacity duration-200 ${
          hovered || showQuickChat ? "opacity-100" : "opacity-0"
        }`}
        style={{
          backgroundColor: "rgba(6, 12, 26, 0.78)",
          borderColor: "rgba(56, 189, 248, 0.28)",
        }}
      >
        <div className="flex items-center gap-1.5 text-[11px] font-medium cursor-grab active:cursor-grabbing">
          <GripHorizontal className="w-3.5 h-3.5 text-sky-400" />
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              bridgeState === "connected" ? "bg-sky-400" : "bg-slate-400"
            }`}
          />
          <span className="truncate max-w-[120px]">{aiName}</span>
        </div>

        <div className="flex items-center gap-1">
          {!effectiveAuthenticated && (
            <button
              type="button"
              onClick={() => setShowPairingModal((s) => !s)}
              className="p-1 rounded-full hover:bg-white/10 text-amber-300 cursor-pointer"
              title="Pair with pairing token"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => window.mayraDesktop?.minimize?.()}
            className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
            title="Minimize"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => window.mayraDesktop?.hide?.()}
            className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
            title="Hide Companion"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Centered Glowing Blue Circular Orb */}
      <button
        type="button"
        onClick={() => {
          if (effectivePhase === "speaking") {
            onStopSpeaking();
            broadcastCompanionEvent({ type: "request_stop_speaking" });
          } else {
            onStartVoiceListen();
            broadcastCompanionEvent({ type: "request_voice_start" });
          }
        }}
        aria-label={effectivePhase === "speaking" ? "Interrupt speaking" : "Toggle voice listening"}
        className="relative w-36 h-36 rounded-full cursor-pointer focus:outline-none group"
        style={{
          transform: `scale(${orbScale.toFixed(3)})`,
          transition: "transform 160ms ease-out",
        }}
      >
        {/* Outer Halo */}
        <span
          className="absolute -inset-4 rounded-full pointer-events-none blur-xl transition-opacity duration-300"
          style={{
            background:
              "radial-gradient(circle, rgba(56,189,248,0.55) 0%, rgba(37,99,235,0.28) 55%, rgba(15,23,42,0) 75%)",
            opacity: effectivePhase === "idle" ? 0.55 : 0.92,
          }}
        />
        {/* Core Blue Sphere */}
        <span
          className="absolute inset-0 rounded-full block shadow-2xl"
          style={{
            background:
              "radial-gradient(circle at 32% 28%, #e0f2fe 0%, #7dd3fc 22%, #2563eb 62%, #0b2b7a 100%)",
            boxShadow:
              "0 0 42px rgba(56, 189, 248, 0.58), inset 0 -10px 24px rgba(15, 23, 42, 0.55)",
          }}
        />
      </button>

      {/* Live Phase Label + Optional Last Reply Snippet */}
      <div className="mt-4 px-4 text-center max-w-[260px] space-y-1.5">
        <div className="text-xs font-medium tracking-wide text-sky-200/90">{phaseLabel}</div>
        {displayReply && (
          <div
            className="text-[11px] leading-snug line-clamp-2 px-2.5 py-1.5 rounded-xl backdrop-blur-md"
            style={{ backgroundColor: "rgba(6, 12, 26, 0.72)", color: "#e2e8f0" }}
          >
            {displayReply}
          </div>
        )}
      </div>

      {/* Minimal Floating Controls */}
      <div
        className={`mt-3 flex items-center gap-2 transition-opacity duration-200 ${
          hovered || showQuickChat ? "opacity-100" : "opacity-80"
        }`}
      >
        <button
          type="button"
          onClick={onStartVoiceListen}
          className={`p-2 rounded-full backdrop-blur-md border cursor-pointer transition-colors ${
            effectivePhase === "listening"
              ? "bg-sky-500/80 border-sky-300 text-white"
              : "bg-slate-950/75 border-white/15 text-sky-200 hover:bg-slate-900"
          }`}
          title="Speak to MAYRA"
        >
          <Mic className="w-4 h-4" />
        </button>

        {effectivePhase === "speaking" && (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="p-2 rounded-full bg-amber-500/85 border border-amber-300/60 text-white cursor-pointer"
            title="Stop speaking"
          >
            <VolumeX className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowQuickChat((s) => !s)}
          className="p-2 rounded-full bg-slate-950/75 border border-white/15 text-slate-200 hover:bg-slate-900 cursor-pointer"
          title="Quick text prompt"
        >
          <MessageSquare className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Text Prompt */}
      {showQuickChat && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickPrompt.trim()) return;
            onSendPrompt(quickPrompt.trim());
            setQuickPrompt("");
          }}
          className="absolute bottom-3 inset-x-3 flex items-center gap-1.5 p-1.5 rounded-full backdrop-blur-md border"
          style={{
            backgroundColor: "rgba(6, 12, 26, 0.9)",
            borderColor: "rgba(56, 189, 248, 0.35)",
          }}
        >
          <input
            type="text"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder={`Ask ${aiName}...`}
            className="flex-1 bg-transparent px-2.5 text-xs text-white focus:outline-none"
          />
          <button
            type="submit"
            className="p-1.5 rounded-full bg-sky-500 text-white hover:bg-sky-400 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* Optional Pairing Modal */}
      {showPairingModal && (
        <div
          className="absolute inset-x-4 top-14 p-3 rounded-xl border backdrop-blur-md space-y-2 z-30"
          style={{
            backgroundColor: "rgba(6, 12, 26, 0.95)",
            borderColor: "rgba(56, 189, 248, 0.35)",
          }}
        >
          <div className="text-xs font-semibold">Desktop Companion Token</div>
          <input
            type="password"
            value={pairingInput}
            onChange={(e) => setPairingInput(e.target.value)}
            placeholder="Paste mayra_agent_... token"
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowPairingModal(false)}
              className="px-2.5 py-1 rounded text-[11px] bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={pairingBusy}
              onClick={() => void handleExchangePairingToken()}
              className="px-2.5 py-1 rounded text-[11px] bg-sky-500 text-white font-semibold cursor-pointer"
            >
              {pairingBusy ? "Pairing..." : "Connect"}
            </button>
          </div>
        </div>
      )}

      {noticeText && (
        <div className="absolute top-12 px-3 py-1 rounded-full bg-sky-950/90 border border-sky-400/40 text-[11px] text-sky-100">
          {noticeText}
        </div>
      )}
    </div>
  );
};
