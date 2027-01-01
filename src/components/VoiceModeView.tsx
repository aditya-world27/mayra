import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Ghost,
  Keyboard,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PictureInPicture2,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  LanguageId,
  VoiceModelId,
  VoiceModelInfo,
  VoicePhase,
  VoiceTurnEntry,
} from "../types/mayra";
import { MicDiagnostics, VoiceSessionState } from "../lib/liveVoiceClient";
import { isDocumentPipSupported } from "./FloatingVoiceOrb";
import { MayraAvatar3D, type AvatarAnimAction } from "./MayraAvatar3D";
import { LiveScreenAgentBar } from "./LiveScreenAgentBar";

interface VoiceModeViewProps {
  aiName: string;
  phase: VoicePhase;
  sessionState?: VoiceSessionState;
  statusText: string;
  errorText?: string;
  liveTranscriptLine: string;
  turns: VoiceTurnEntry[];
  audioLevel: number;
  isMuted: boolean;
  isSpeakerMuted?: boolean;
  hauntedMode?: boolean;
  onToggleHauntedMode?: () => void;
  micDiagnostics?: MicDiagnostics | null;
  selectedMicDeviceId?: string;
  onSelectMicDevice?: (deviceId: string) => void;
  onToggleMute: () => void;
  onToggleSpeakerMute?: () => void;
  onInterrupt: () => void;
  onStartSession?: () => void;
  onSendTextCue: (text: string) => void;
  onReplayLast: () => void;
  onEndConversation: () => void;
  onClearError?: () => void;
  onToggleFloatingPip?: () => void;
  pipActive?: boolean;
  language?: LanguageId;
  onSelectLanguage?: (lang: LanguageId) => void;
  voiceModel?: VoiceModelId;
  onSelectVoiceModel?: (vm: VoiceModelId) => void;
  onPreviewVoice?: (vm: VoiceModelId) => void;
  voiceModels?: VoiceModelInfo[];
  voiceSpeed?: number;
  onChangeVoiceSpeed?: (n: number) => void;
  voicePitch?: number;
  onChangeVoicePitch?: (n: number) => void;
  voiceVolume?: number;
  onChangeVoiceVolume?: (n: number) => void;
  onSendVideoFrame?: (base64Jpeg: string) => boolean;
  onEmergencyStop?: () => void;
  ttsFallbackNotice?: string | null;
  onDismissTtsFallback?: () => void;
  allowHunterBrowserFallback?: boolean;
  onToggleAllowHunterBrowserFallback?: (enabled: boolean) => void;
}

import voiceStageImg from "../assets/images/mayra_voice_stage_1798810810729.jpg";

const VOICE_STAGE_IMG = voiceStageImg;

const QUICK_VOICE_CHIPS = [
  "Play Suzume song on YouTube",
  "Aaj ka mausam kaisa hai?",
  "Open GitHub",
  "Tell me a scary line",
];

const SEGMENT_COUNT = 72;
const EQ_BAR_COUNT = 36;

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const VoiceModeView: React.FC<VoiceModeViewProps> = ({
  aiName,
  phase,
  sessionState,
  statusText,
  errorText,
  liveTranscriptLine,
  turns,
  audioLevel,
  isMuted,
  isSpeakerMuted = false,
  hauntedMode = false,
  onToggleHauntedMode,
  selectedMicDeviceId = "",
  onSelectMicDevice,
  onToggleMute,
  onToggleSpeakerMute,
  onInterrupt,
  onStartSession,
  onSendTextCue,
  onReplayLast,
  onEndConversation,
  onClearError,
  onToggleFloatingPip,
  pipActive = false,
  language,
  onSelectLanguage,
  voiceModel,
  onSelectVoiceModel,
  onPreviewVoice,
  voiceModels,
  voiceSpeed = 0.98,
  onChangeVoiceSpeed,
  voicePitch = 1.02,
  onChangeVoicePitch,
  voiceVolume = 1.0,
  onChangeVoiceVolume,
  onSendVideoFrame,
  onEmergencyStop,
  ttsFallbackNotice = null,
  onDismissTtsFallback,
  allowHunterBrowserFallback = false,
  onToggleAllowHunterBrowserFallback,
}) => {
  const [cueInput, setCueInput] = useState("");
  const [showTextCue, setShowTextCue] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [showAvatar3D, setShowAvatar3D] = useState(false);
  const [avatarAction, setAvatarAction] = useState<AvatarAnimAction>("idle");
  const [audioDevices, setAudioDevices] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [waveTick, setWaveTick] = useState(0);
  const feedBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onAvatarCmd = (ev: Event) => {
      const detail = (ev as CustomEvent<{ action?: AvatarAnimAction; show?: boolean }>).detail;
      if (!detail) return;
      if (detail.show !== false) setShowAvatar3D(true);
      if (detail.action) setAvatarAction(detail.action);
    };
    window.addEventListener("mayra:avatar-command", onAvatarCmd);
    return () => window.removeEventListener("mayra:avatar-command", onAvatarCmd);
  }, []);

  const derivedState: VoiceSessionState =
    sessionState ||
    (isMuted
      ? "MUTED"
      : phase === "speaking"
        ? "SPEAKING"
        : phase === "thinking"
          ? "PROCESSING"
          : phase === "listening"
            ? "LISTENING"
            : "INACTIVE");

  const isLive =
    derivedState !== "INACTIVE" &&
    derivedState !== "ENDED" &&
    derivedState !== "ERROR";

  useEffect(() => {
    if (!isLive) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isLive]);

  // Smooth wave phase tick only when actively listening/speaking/thinking
  useEffect(() => {
    if (!isLive || isMuted) return;
    let rafId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      if (now - last >= 55) {
        last = now;
        setWaveTick((t) => (t + 0.24) % (Math.PI * 20));
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isLive, isMuted]);

  useEffect(() => {
    if (showTranscript) {
      feedBottomRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [turns.length, liveTranscriptLine, showTranscript]);

  useEffect(() => {
    if (!showQuickSettings || !navigator.mediaDevices?.enumerateDevices) return;
    let active = true;
    void navigator.mediaDevices
      .enumerateDevices()
      .then((list) => {
        if (!active) return;
        setAudioDevices(
          list
            .filter((d) => d.kind === "audioinput")
            .map((d, idx) => ({
              deviceId: d.deviceId,
              label: d.label || `Microphone ${idx + 1}`,
            }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showQuickSettings]);

  const handleSubmitCue = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cueInput.trim();
    if (!clean) return;
    onSendTextCue(clean);
    setCueInput("");
  };

  const handleCopyTurn = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1200);
  };

  const isBusy =
    derivedState === "SPEAKING" ||
    derivedState === "PROCESSING" ||
    phase === "speaking" ||
    phase === "thinking";
  const isInactiveOrEnded = derivedState === "INACTIVE" || derivedState === "ENDED";
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));

  const lastAssistantText = useMemo(
    () => [...turns].reverse().find((t) => t.role === "assistant")?.text || "",
    [turns]
  );

  const activeVoiceLabel = useMemo(() => {
    if (!voiceModels?.length) return "Studio Default";
    const found = voiceModels.find((v) => v.id === voiceModel) || voiceModels[0];
    return found.label.split("·")[0].trim();
  }, [voiceModels, voiceModel]);

  const stateLabel = isMuted
    ? "Muted"
    : derivedState === "SPEAKING" || phase === "speaking"
      ? "Speaking"
      : derivedState === "PROCESSING" || phase === "thinking"
        ? "Thinking"
        : derivedState === "LISTENING" || phase === "listening"
          ? "Listening"
          : derivedState === "INITIALIZING" || derivedState === "CONNECTING"
            ? "Connecting"
            : "Standby";

  // Stardog-inspired radial segment geometry
  const ringSegments = useMemo(() => {
    const cx = 170;
    const cy = 170;
    const baseR = 96;
    const activity = isMuted
      ? 0.04
      : isInactiveOrEnded
        ? 0.14
        : Math.max(0.18, clampedLevel * 1.15);
    const activeHueStart = hauntedMode
      ? 340
      : phase === "speaking"
        ? 300
        : phase === "thinking"
          ? 250
          : 190;

    return Array.from({ length: SEGMENT_COUNT }, (_, i) => {
      const angle = (i / SEGMENT_COUNT) * Math.PI * 2 - Math.PI / 2;
      const harmonic =
        Math.sin(angle * 4 + waveTick) * 0.45 +
        Math.cos(angle * 7 - waveTick * 1.3) * 0.35 +
        Math.sin(angle * 2 + waveTick * 0.6) * 0.2;
      const len =
        isMuted
          ? 12
          : isInactiveOrEnded
            ? 14 + Math.max(0, harmonic * 8)
            : 16 + Math.max(0, (harmonic * 0.5 + 0.5) * 34 * activity);
      const x1 = cx + Math.cos(angle) * baseR;
      const y1 = cy + Math.sin(angle) * baseR;
      const x2 = cx + Math.cos(angle) * (baseR + len);
      const y2 = cy + Math.sin(angle) * (baseR + len);
      const hue = hauntedMode
        ? (342 + (i / SEGMENT_COUNT) * 34) % 360
        : (activeHueStart + (i / SEGMENT_COUNT) * 165) % 360;
      const sat = isMuted ? 12 : hauntedMode ? 82 : 84;
      const light = isMuted ? 45 : 64;
      const alpha = isMuted ? 0.45 : isInactiveOrEnded ? 0.62 : 0.92;
      return {
        i,
        x1,
        y1,
        x2,
        y2,
        stroke: `hsla(${hue.toFixed(0)}, ${sat}%, ${light}%, ${alpha})`,
      };
    });
  }, [isMuted, isInactiveOrEnded, clampedLevel, waveTick, hauntedMode, phase]);

  // Live horizontal equalizer bars
  const eqBars = useMemo(() => {
    const activity = isMuted
      ? 0.08
      : isInactiveOrEnded
        ? 0.16
        : Math.max(0.24, clampedLevel * 1.2);
    return Array.from({ length: EQ_BAR_COUNT }, (_, i) => {
      const dist = Math.abs(i - (EQ_BAR_COUNT - 1) / 2) / (EQ_BAR_COUNT / 2);
      const env = Math.max(0.18, 1 - dist * 0.85);
      const osc = Math.abs(Math.sin(i * 0.45 + waveTick * 1.4));
      const h = 4 + osc * 28 * env * activity;
      return { i, h };
    });
  }, [isMuted, isInactiveOrEnded, clampedLevel, waveTick]);

  return (
    <div
      className="h-full w-full flex flex-col justify-between overflow-hidden rounded-[26px] relative select-none"
      style={{
        backgroundColor: hauntedMode ? "rgba(6, 3, 6, 0.14)" : "#06070b",
        color: "#f4f2f7",
        border: hauntedMode
          ? "1px solid rgba(244, 63, 94, 0.32)"
          : "1px solid rgba(255, 255, 255, 0.09)",
        boxShadow: "0 28px 72px -32px rgba(0, 0, 0, 0.85)",
      }}
    >
      {/* Atmospheric Studio Backdrop (faded back in Hunter Mode so rotating horror scenes fill the whole page) */}
      <img
        src={VOICE_STAGE_IMG}
        alt="Voice studio acoustic backdrop"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
        style={{ opacity: hauntedMode ? 0.05 : 0.42 }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: hauntedMode
            ? "radial-gradient(circle at 50% 48%, rgba(7, 3, 6, 0.26) 0%, rgba(127, 29, 29, 0.08) 54%, rgba(4, 2, 4, 0.42) 100%)"
            : "radial-gradient(circle at 50% 48%, #06070b 0%, #06070b 24%, rgba(88, 28, 135, 0.13) 56%, rgba(6, 7, 11, 0.94) 100%)",
        }}
      />

      {/* Minimal Studio Header */}
      <header className="flex items-center justify-between gap-2 px-5 sm:px-7 py-4 shrink-0 z-10 border-b border-white/[0.06]">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor: isMuted
                ? "#71717a"
                : hauntedMode
                  ? "#f43f5e"
                  : isLive
                    ? "#ec4899"
                    : "#64748b",
            }}
          />
          <span className="font-editorial text-xl font-medium tracking-tight truncate text-white">
            {aiName}
          </span>
          <span className="hidden sm:inline text-[11px] text-zinc-400">
            · {language === "English" ? "EN / Hinglish" : language || "Voice Studio"}
          </span>
          {isLive && (
            <span className="text-[11px] text-pink-300/90 font-mono-tabular whitespace-nowrap">
              · {formatTimer(elapsedSec)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAvatar3D((v) => !v)}
            className="h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1.5 cursor-pointer border transition-all"
            style={{
              borderColor: showAvatar3D ? "rgba(236,72,153,0.5)" : "rgba(255,255,255,0.12)",
              backgroundColor: showAvatar3D ? "rgba(236,72,153,0.18)" : "rgba(255,255,255,0.06)",
              color: showAvatar3D ? "#fce7f3" : "#e4e4e7",
            }}
            title="Switch between Radial Spectrum Ring and 3D Avatar"
          >
            <span>{showAvatar3D ? "3D Avatar" : "Spectrum"}</span>
          </button>

          {onSelectVoiceModel && voiceModels && voiceModels.length > 0 && (
            <button
              type="button"
              onClick={() => setShowQuickSettings((v) => !v)}
              className="h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1.5 cursor-pointer border border-white/12 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 transition-colors"
              title="Choose from studio voices"
            >
              <Volume2 className="w-3.5 h-3.5 text-pink-300" />
              <span className="hidden sm:inline">{voiceModels.length} Voices</span>
            </button>
          )}

          {onToggleFloatingPip && isDocumentPipSupported() && (
            <button
              type="button"
              onClick={onToggleFloatingPip}
              className="h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1.5 cursor-pointer border transition-colors"
              style={{
                borderColor: pipActive ? "rgba(236,72,153,0.45)" : "rgba(255,255,255,0.12)",
                backgroundColor: pipActive ? "rgba(236,72,153,0.18)" : "rgba(255,255,255,0.06)",
                color: "#f4f4f5",
              }}
              title="Float voice orb above other apps"
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{pipActive ? "Floating" : "Float"}</span>
            </button>
          )}

          {onToggleHauntedMode && (
            <button
              type="button"
              onClick={onToggleHauntedMode}
              className="h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1.5 cursor-pointer border transition-colors"
              style={{
                borderColor: hauntedMode ? "rgba(244,63,94,0.6)" : "rgba(255,255,255,0.12)",
                backgroundColor: hauntedMode ? "rgba(185,28,52,0.28)" : "rgba(255,255,255,0.06)",
                color: hauntedMode ? "#fecdd3" : "#d4d4d8",
              }}
              title="Toggle Ghost / Hunter Mode voice"
            >
              <Ghost className="w-3.5 h-3.5" style={{ color: hauntedMode ? "#fda4af" : undefined }} />
              <span className="hidden sm:inline">{hauntedMode ? "Hunter ON" : "Hunter"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border transition-colors"
            style={{
              borderColor: showTranscript ? "rgba(236,72,153,0.45)" : "rgba(255,255,255,0.12)",
              backgroundColor: showTranscript ? "rgba(236,72,153,0.2)" : "rgba(255,255,255,0.06)",
            }}
            title="Show live transcript"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Inline notices */}
      {(errorText || ttsFallbackNotice) && (
        <div className="relative z-20 flex flex-col items-center gap-1.5 px-4 pt-2">
          {errorText && (
            <div className="max-w-md px-3.5 py-1.5 rounded-full bg-zinc-950/90 border border-rose-500/35 text-rose-200 text-[11px] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">{errorText}</span>
              {onClearError && (
                <button type="button" onClick={onClearError} className="cursor-pointer opacity-75 hover:opacity-100">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
          {ttsFallbackNotice && (
            <div className="max-w-md px-3.5 py-1.5 rounded-full bg-amber-950/85 border border-amber-400/35 text-amber-100 text-[11px] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">{ttsFallbackNotice}</span>
              {onDismissTtsFallback && (
                <button type="button" onClick={onDismissTtsFallback} className="cursor-pointer opacity-75 hover:opacity-100">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== MAIN STARDOG RADIAL SPECTRUM STAGE ==================== */}
      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-5 py-3 relative z-10">
        {showAvatar3D ? (
          <MayraAvatar3D
            action={avatarAction}
            audioLevel={audioLevel}
            speaking={phase === "speaking"}
            hauntedMode={hauntedMode}
            onActionChange={setAvatarAction}
            size={230}
          />
        ) : (
          <div className="relative flex items-center justify-center w-full max-w-4xl">
            {/* Desktop Left Callouts (Stardog dotted leader lines) */}
            <div className="hidden lg:flex flex-col gap-10 w-44 pr-4 text-right text-[11px] shrink-0">
              <div className="space-y-0.5 relative">
                <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">State</div>
                <div className="font-medium text-white">{stateLabel}</div>
                <div className="w-16 h-px border-t border-dotted border-white/25 ml-auto mt-1.5" />
              </div>
              <div className="space-y-0.5 relative">
                <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">Voice</div>
                <div className="font-medium text-zinc-200 truncate">{activeVoiceLabel}</div>
                <div className="w-20 h-px border-t border-dotted border-white/25 ml-auto mt-1.5" />
              </div>
            </div>

            {/* Interactive 72-Segment Radial Spectrum Ring */}
            <button
              type="button"
              onClick={() => {
                if (isInactiveOrEnded && onStartSession) {
                  onStartSession();
                } else if (isBusy) {
                  onInterrupt();
                } else {
                  onToggleMute();
                }
              }}
              aria-label={
                isInactiveOrEnded
                  ? "Start voice conversation"
                  : isBusy
                    ? "Stop speaking"
                    : isMuted
                      ? "Unmute"
                      : "Mute"
              }
              className="relative flex items-center justify-center cursor-pointer focus:outline-none group shrink-0"
              style={{ width: "310px", height: "310px" }}
            >
              {/* Soft outer ambient bloom */}
              <div
                className="absolute inset-8 rounded-full pointer-events-none transition-opacity duration-300"
                style={{
                  background: hauntedMode
                    ? "radial-gradient(circle, rgba(244,63,94,0.22) 0%, transparent 72%)"
                    : phase === "speaking"
                      ? "radial-gradient(circle, rgba(236,72,153,0.26) 0%, rgba(124,58,237,0.12) 48%, transparent 72%)"
                      : "radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(168,85,247,0.08) 50%, transparent 72%)",
                  opacity: isMuted ? 0.35 : 0.95,
                }}
              />

              {/* SVG Radial Spectrum Segments */}
              <svg
                viewBox="0 0 340 340"
                className={`w-full h-full ${isLive && !isMuted ? "mayra-spectrum-spin" : ""}`}
                style={{ animationDuration: phase === "speaking" ? "26s" : "44s" }}
              >
                <circle
                  cx="170"
                  cy="170"
                  r="90"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1"
                  strokeDasharray="2 5"
                />
                {ringSegments.map((seg) => (
                  <line
                    key={seg.i}
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={seg.stroke}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                ))}
              </svg>

              {/* Dark Obsidian Inner Core Sphere */}
              <div
                className="absolute w-[158px] h-[158px] rounded-full flex flex-col items-center justify-center gap-1 border border-white/10 transition-transform duration-150 group-hover:scale-[1.03]"
                style={{
                  background:
                    "radial-gradient(circle at 38% 28%, rgba(36, 28, 48, 0.95) 0%, rgba(9, 8, 14, 0.98) 70%, #050508 100%)",
                  boxShadow:
                    "inset 0 1px 16px rgba(255,255,255,0.08), 0 0 36px rgba(0,0,0,0.85)",
                  transform: `scale(${isMuted ? 0.96 : 1 + clampedLevel * 0.06})`,
                }}
              >
                <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-400">
                  {stateLabel}
                </span>
                <span className="font-mono-tabular text-2xl font-medium text-white tracking-tight">
                  {isLive ? formatTimer(elapsedSec) : "00:00"}
                </span>
                <span className="text-[10px] text-zinc-500">
                  {isInactiveOrEnded
                    ? "Tap to begin"
                    : isBusy
                      ? "Tap to interrupt"
                      : isMuted
                        ? "Mic muted"
                        : "Live channel"}
                </span>
              </div>
            </button>

            {/* Desktop Right Callouts */}
            <div className="hidden lg:flex flex-col gap-10 w-44 pl-4 text-left text-[11px] shrink-0">
              <div className="space-y-0.5 relative">
                <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">Language</div>
                <div className="font-medium text-zinc-200">{language || "English"}</div>
                <div className="w-16 h-px border-t border-dotted border-white/25 mr-auto mt-1.5" />
              </div>
              <div className="space-y-0.5 relative">
                <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">Input Level</div>
                <div className="font-mono-tabular font-medium text-pink-300">
                  {isMuted ? "0%" : `${Math.round(clampedLevel * 100)}%`}
                </div>
                <div className="w-20 h-px border-t border-dotted border-white/25 mr-auto mt-1.5" />
              </div>
            </div>
          </div>
        )}

        {/* Live Equalizer Waveform Ribbon */}
        {!showAvatar3D && (
          <div
            className="flex items-center justify-center gap-[3px] h-9 mt-1 mb-2"
            aria-hidden="true"
          >
            {eqBars.map((bar) => (
              <span
                key={bar.i}
                className="w-[2.5px] rounded-full transition-all duration-75"
                style={{
                  height: `${bar.h.toFixed(1)}px`,
                  background: hauntedMode
                    ? "linear-gradient(180deg, #fda4af, #be123c)"
                    : "linear-gradient(180deg, #f9a8d4, #a855f7, #38bdf8)",
                  opacity: isMuted ? 0.25 : 0.85,
                }}
              />
            ))}
          </div>
        )}

        {/* Live Caption Line */}
        <div className="text-center space-y-1 max-w-xl px-4 pb-2 shrink-0">
          <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed min-h-[1.3rem] line-clamp-2">
            {liveTranscriptLine.trim() ||
              lastAssistantText.slice(0, 180) ||
              statusText ||
              "Speak naturally in Hindi, Hinglish, or English"}
          </p>
        </div>

        {/* Minimal Starter Prompts when idle */}
        {turns.length === 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2 max-w-lg">
            {QUICK_VOICE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSendTextCue(chip)}
                className="px-3.5 py-1.5 rounded-full text-[11px] text-zinc-200 hover:text-white border border-white/10 bg-white/[0.05] hover:bg-white/[0.11] hover:border-pink-400/40 transition-all cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {/* Slide-Over Live Transcript Drawer */}
        {showTranscript && (
          <div
            className="absolute right-4 top-3 bottom-3 w-80 max-w-[90vw] rounded-2xl border flex flex-col overflow-hidden shadow-2xl z-20"
            style={{
              backgroundColor: "rgba(10, 9, 16, 0.94)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              borderColor: "rgba(255, 255, 255, 0.12)",
            }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 text-xs font-semibold">
              <span>Live Transcript · {turns.length}</span>
              <button
                type="button"
                onClick={() => setShowTranscript(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center bg-white/5 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs">
              {turns.length === 0 ? (
                <p className="text-zinc-500 text-center py-10">
                  Conversation transcript appears here live.
                </p>
              ) : (
                turns.slice(-30).map((t) => (
                  <div
                    key={t.id}
                    className={`flex flex-col gap-0.5 ${t.role === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className="max-w-[92%] px-3.5 py-2.5 rounded-2xl leading-relaxed border"
                      style={{
                        backgroundColor:
                          t.role === "user"
                            ? "rgba(236,72,153,0.16)"
                            : "rgba(255,255,255,0.04)",
                        borderColor:
                          t.role === "user"
                            ? "rgba(236,72,153,0.28)"
                            : "rgba(255,255,255,0.08)",
                        color: "#f4f2f7",
                      }}
                    >
                      <p className="whitespace-pre-wrap">{t.text}</p>
                      <button
                        type="button"
                        onClick={() => handleCopyTurn(t.id, t.text)}
                        className="mt-1.5 opacity-50 hover:opacity-100 inline-flex items-center gap-1 text-[10px] cursor-pointer"
                      >
                        {copiedId === t.id ? (
                          <Check className="w-2.5 h-2.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-2.5 h-2.5" />
                        )}
                        <span>{copiedId === t.id ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
              <div ref={feedBottomRef} />
            </div>
          </div>
        )}
      </main>

      {/* ==================== FLOATING AESTHETIC CONTROL DOCK ==================== */}
      <footer className="relative px-4 pb-5 pt-2.5 flex flex-col items-center gap-2.5 shrink-0 z-20 border-t border-white/[0.06] bg-black/35 backdrop-blur-md">
        {onSendVideoFrame && onEmergencyStop && (
          <LiveScreenAgentBar
            isLiveConnected={isLive}
            onSendVideoFrame={onSendVideoFrame}
            onEmergencyStop={onEmergencyStop}
          />
        )}

        {/* Quick Voice & Mic Settings Panel */}
        {showQuickSettings && (
          <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-[min(94vw,640px)] max-h-[52vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0c0a14]/95 backdrop-blur-2xl shadow-2xl p-4 space-y-3.5 text-xs z-40">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">Voice &amp; Mic Settings</span>
              <button
                type="button"
                onClick={() => setShowQuickSettings(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {onSelectMicDevice && (
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">Microphone</span>
                  <select
                    value={selectedMicDeviceId}
                    onChange={(e) => onSelectMicDevice(e.target.value)}
                    className="w-full rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="">System Default</option>
                    {audioDevices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {onSelectLanguage && (
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">Language</span>
                  <select
                    value={language || "English"}
                    onChange={(e) => onSelectLanguage(e.target.value as LanguageId)}
                    className="w-full rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="English">English / Hinglish</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Japanese">Japanese</option>
                  </select>
                </label>
              )}
              {onSelectVoiceModel && voiceModels && voiceModels.length > 0 && (
                <div className="sm:col-span-2 space-y-2">
                  <span className="text-[11px] text-zinc-400">
                    Studio Voices ({voiceModels.length})
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {voiceModels.map((vm) => {
                      const active = (voiceModel || voiceModels[0].id) === vm.id;
                      const isHorror = vm.gender === "horror" || vm.id === "bhoot_hunter";
                      const tag = isHorror ? "☠ Bhoot" : vm.gender === "male" ? "Boy" : "Girl";
                      return (
                        <div
                          key={vm.id}
                          className="rounded-xl border p-2 flex flex-col gap-1 transition-colors"
                          style={{
                            backgroundColor: isHorror
                              ? active
                                ? "rgba(225, 29, 72, 0.32)"
                                : "rgba(120, 4, 24, 0.16)"
                              : active
                                ? "rgba(236, 72, 153, 0.22)"
                                : "rgba(255, 255, 255, 0.04)",
                            borderColor: isHorror
                              ? "rgba(244, 63, 94, 0.6)"
                              : active
                                ? "rgba(236, 72, 153, 0.65)"
                                : "rgba(255, 255, 255, 0.1)",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewVoice ? onPreviewVoice(vm.id) : onSelectVoiceModel(vm.id)
                            }
                            className="text-left cursor-pointer"
                          >
                            <div className="text-[11px] font-semibold text-white truncate">
                              {vm.label.split("·")[0].trim()}
                            </div>
                            <div className="text-[9px] text-zinc-400 truncate">
                              {tag} · {vm.language}
                            </div>
                          </button>
                          {onPreviewVoice && (
                            <button
                              type="button"
                              onClick={() => onPreviewVoice(vm.id)}
                              className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-zinc-100 cursor-pointer self-start"
                            >
                              {active ? "Replay" : "Try"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {onChangeVoiceSpeed && (
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">Speed {voiceSpeed.toFixed(2)}x</span>
                  <input
                    type="range"
                    min={0.75}
                    max={1.4}
                    step={0.02}
                    value={voiceSpeed}
                    onChange={(e) => onChangeVoiceSpeed(Number(e.target.value))}
                    className="w-full accent-pink-400"
                  />
                </label>
              )}
              {onChangeVoicePitch && (
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">Pitch {voicePitch.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0.65}
                    max={1.3}
                    step={0.02}
                    value={voicePitch}
                    onChange={(e) => onChangeVoicePitch(Number(e.target.value))}
                    className="w-full accent-pink-400"
                  />
                </label>
              )}
              {onChangeVoiceVolume && (
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">
                    Volume {Math.round(voiceVolume * 100)}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={voiceVolume}
                    onChange={(e) => onChangeVoiceVolume(Number(e.target.value))}
                    className="w-full accent-pink-400"
                  />
                </label>
              )}
            </div>
            {onToggleAllowHunterBrowserFallback && (
              <label className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-zinc-300 cursor-pointer">
                <span>Allow browser voice fallback in Hunter Mode</span>
                <input
                  type="checkbox"
                  checked={Boolean(allowHunterBrowserFallback)}
                  onChange={(e) => onToggleAllowHunterBrowserFallback(e.target.checked)}
                  className="accent-rose-500 cursor-pointer"
                />
              </label>
            )}
          </div>
        )}

        {/* Optional Quick Text Cue */}
        {showTextCue && (
          <form
            onSubmit={handleSubmitCue}
            className="w-full max-w-lg flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-white/[0.08] border border-white/15 backdrop-blur-xl"
          >
            <input
              type="text"
              value={cueInput}
              onChange={(e) => setCueInput(e.target.value)}
              placeholder={`Message ${aiName}...`}
              autoFocus
              className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!cueInput.trim()}
              className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center disabled:opacity-35 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        {/* Aesthetic Circular Control Pill Dock */}
        <div
          className="flex items-center justify-center gap-2.5 px-3 py-2 rounded-full border border-white/12"
          style={{
            backgroundColor: "rgba(15, 13, 22, 0.72)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
          }}
        >
          {isInactiveOrEnded && onStartSession ? (
            <button
              type="button"
              onClick={onStartSession}
              className="w-12 h-12 rounded-full bg-white text-[#0b0812] hover:scale-105 flex items-center justify-center cursor-pointer transition-transform shadow-lg"
              title="Start Voice Conversation"
            >
              <PhoneCall className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleMute}
              className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer border transition-all active:scale-95"
              style={{
                borderColor: isMuted ? "rgba(244,63,94,0.5)" : "rgba(255,255,255,0.16)",
                backgroundColor: isMuted ? "rgba(225,29,72,0.28)" : "rgba(255,255,255,0.1)",
                color: isMuted ? "#fda4af" : "#ffffff",
              }}
              title={isMuted ? "Unmute mic" : "Mute mic"}
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          )}

          {isBusy && (
            <button
              type="button"
              onClick={onInterrupt}
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
              title="Interrupt"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          )}

          {onToggleSpeakerMute && (
            <button
              type="button"
              onClick={onToggleSpeakerMute}
              className="w-11 h-11 rounded-full bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 flex items-center justify-center cursor-pointer transition-colors"
              style={{ color: isSpeakerMuted ? "#fbbf24" : "#e4e4e7" }}
              title={isSpeakerMuted ? "Unmute speaker" : "Mute speaker"}
            >
              {isSpeakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={onReplayLast}
            disabled={!lastAssistantText}
            className="w-11 h-11 rounded-full bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 text-zinc-200 disabled:opacity-30 flex items-center justify-center cursor-pointer transition-colors"
            title="Replay last reply"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowTextCue((s) => !s)}
            className="w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer transition-colors"
            style={{
              borderColor: showTextCue ? "#ffffff" : "rgba(255,255,255,0.1)",
              backgroundColor: showTextCue ? "#ffffff" : "rgba(255,255,255,0.07)",
              color: showTextCue ? "#0b0812" : "#e4e4e7",
            }}
            title="Type a message"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowQuickSettings((s) => !s)}
            className="w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer transition-colors"
            style={{
              borderColor: showQuickSettings ? "#ffffff" : "rgba(255,255,255,0.1)",
              backgroundColor: showQuickSettings ? "#ffffff" : "rgba(255,255,255,0.07)",
              color: showQuickSettings ? "#0b0812" : "#e4e4e7",
            }}
            title="Voice settings"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onEndConversation}
            className="w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer transition-transform active:scale-95 shadow-lg"
            title="End conversation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </footer>
    </div>
  );
};
