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
  Skull,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { playCreepyLaughter, playHorrorScream } from "../lib/hauntedAudio";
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
}

const QUICK_VOICE_CHIPS = [
  "Play Suzume song on YouTube",
  "Aaj ka mausam kaisa hai?",
  "Open GitHub",
  "Tell me a scary line",
];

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
  const orbScale = isInactiveOrEnded
    ? 1
    : isMuted
      ? 0.96
      : 1 + clampedLevel * (phase === "speaking" ? 0.22 : 0.14);

  const lastAssistantText = useMemo(
    () => [...turns].reverse().find((t) => t.role === "assistant")?.text || "",
    [turns]
  );

  const stateLabel = isMuted
    ? "Muted"
    : derivedState === "SPEAKING" || phase === "speaking"
      ? `${aiName} is speaking`
      : derivedState === "PROCESSING" || phase === "thinking"
        ? "Thinking..."
        : derivedState === "LISTENING" || phase === "listening"
          ? "Listening..."
          : derivedState === "INITIALIZING" || derivedState === "CONNECTING"
            ? "Connecting..."
            : "Tap orb to talk";

  return (
    <div
      className="h-full w-full flex flex-col justify-between overflow-hidden rounded-2xl relative select-none"
      style={{
        backgroundColor: hauntedMode ? "#020104" : "#0d0d0d",
        color: "#ececec",
        border: hauntedMode
          ? "1px solid rgba(255, 30, 66, 0.35)"
          : "1px solid rgba(255, 255, 255, 0.08)",
      }}
    >
      {/* Top Minimal ChatGPT Header */}
      <header className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 shrink-0 z-10">
        <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-200 min-w-0">
          <span className="truncate">{aiName}</span>
          {language && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-200 whitespace-nowrap">
              {language === "English" ? "Hinglish/EN Lock" : `${language} Lock`}
            </span>
          )}
          {isLive && (
            <span className="text-xs text-zinc-400 font-mono-tabular whitespace-nowrap">
              · {formatTimer(elapsedSec)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAvatar3D((v) => !v)}
            className="h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: showAvatar3D ? "rgba(56, 189, 248, 0.25)" : "rgba(255,255,255,0.07)",
              color: showAvatar3D ? "#bae6fd" : "#f4f4f5",
            }}
            title="Switch between Voice Orb and animated 3D Avatar"
          >
            <span>{showAvatar3D ? "3D Avatar" : "Orb"}</span>
          </button>
          {onSelectVoiceModel && voiceModels && voiceModels.length > 0 && (
            <button
              type="button"
              onClick={() => setShowQuickSettings((v) => !v)}
              className="h-9 px-3 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: showQuickSettings ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.07)",
                color: "#f4f4f5",
              }}
              title="Choose from 10 voices (5 Girl, 4 Boy, 1 Bhoot)"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{voiceModels.length} Voices</span>
            </button>
          )}
          {onToggleFloatingPip && isDocumentPipSupported() && (
            <button
              type="button"
              onClick={onToggleFloatingPip}
              className="h-9 px-3 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: pipActive ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.07)",
                color: "#f4f4f5",
              }}
              title="Keep a small floating voice orb visible even when you switch to another app"
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{pipActive ? "Floating" : "Float Orb"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => playCreepyLaughter(0.88)}
            className="h-9 px-2.5 rounded-full text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors hover:bg-white/15"
            style={{
              backgroundColor: "rgba(255,255,255,0.07)",
              color: "#f4f4f5",
            }}
            title="Play creepy ghost laughter (Hasi)"
          >
            <span>Hasi</span>
          </button>

          <button
            type="button"
            onClick={() => playHorrorScream(0.9)}
            className="h-9 px-2.5 rounded-full text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors hover:bg-rose-500/30"
            style={{
              backgroundColor: "rgba(255, 30, 66, 0.16)",
              color: "#fecdd3",
            }}
            title="Play horror scream (Cheekh)"
          >
            <Skull className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cheekh</span>
          </button>

          {onToggleHauntedMode && (
            <button
              type="button"
              onClick={onToggleHauntedMode}
              className="h-9 px-3 rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: hauntedMode ? "rgba(255, 30, 66, 0.28)" : "rgba(255,255,255,0.07)",
                color: hauntedMode ? "#fecdd3" : "#d4d4d8",
              }}
              title="Toggle terrifying Hunter Mode voice"
            >
              <Ghost className="w-3.5 h-3.5" style={{ color: hauntedMode ? "#ff4d6d" : undefined }} />
              <span className="hidden sm:inline">{hauntedMode ? "Hunter ON" : "Hunter"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-white/15"
            style={{
              backgroundColor: showTranscript ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.07)",
            }}
            title="Show live transcript"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Subtle inline notice only when needed */}
      {errorText && (
        <div className="mx-auto max-w-md px-3.5 py-2 rounded-xl bg-zinc-900/95 border border-rose-500/35 text-rose-200 text-xs flex items-center gap-2 z-10">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span className="truncate">{errorText}</span>
          {onClearError && (
            <button type="button" onClick={onClearError} className="cursor-pointer opacity-75 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
      {ttsFallbackNotice && (
        <div className="mx-auto max-w-md px-3.5 py-1.5 rounded-xl bg-amber-950/80 border border-amber-400/40 text-amber-100 text-[11px] flex items-center gap-2 z-10">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">{ttsFallbackNotice}</span>
          {onDismissTtsFallback && (
            <button type="button" onClick={onDismissTtsFallback} className="cursor-pointer opacity-75 hover:opacity-100">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Main Centered Stage: Voice Orb or 3D Animated Avatar */}
      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-6 py-3 relative">
        {showAvatar3D ? (
          <MayraAvatar3D
            action={avatarAction}
            audioLevel={audioLevel}
            speaking={phase === "speaking"}
            hauntedMode={hauntedMode}
            onActionChange={setAvatarAction}
            size={210}
          />
        ) : (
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
          aria-label={isInactiveOrEnded ? "Start voice conversation" : isBusy ? "Stop speaking" : isMuted ? "Unmute" : "Mute"}
          className="relative flex items-center justify-center cursor-pointer focus:outline-none group shrink-0"
          style={{ width: "210px", height: "210px" }}
        >
          {/* Ambient soft halo */}
          <div
            className="absolute rounded-full transition-transform duration-150 pointer-events-none"
            style={{
              width: "240px",
              height: "240px",
              transform: `scale(${(orbScale * 1.12).toFixed(3)})`,
              background: hauntedMode
                ? "radial-gradient(circle, rgba(255, 30, 66, 0.32) 0%, rgba(120, 4, 24, 0.1) 50%, transparent 72%)"
                : phase === "speaking"
                  ? "radial-gradient(circle, rgba(125, 211, 252, 0.28) 0%, rgba(56, 189, 248, 0.08) 52%, transparent 74%)"
                  : "radial-gradient(circle, rgba(255, 255, 255, 0.14) 0%, transparent 68%)",
            }}
          />

          {/* Main Smooth Fluid Sphere */}
          <div
            className={`relative rounded-full transition-transform duration-100 ${
              !isMuted && !isInactiveOrEnded && !hauntedMode ? "chatgpt-orb-breathe" : ""
            } ${hauntedMode ? "hunter-orb-pulse" : ""}`}
            style={{
              width: "196px",
              height: "196px",
              transform: `scale(${orbScale.toFixed(3)})`,
              background: hauntedMode
                ? "radial-gradient(circle at 38% 30%, #ff4d6d 0%, #990a24 38%, #26030b 72%, #050104 100%)"
                : isMuted
                  ? "radial-gradient(circle at 35% 28%, #52525b 0%, #27272a 58%, #18181b 100%)"
                  : phase === "speaking"
                    ? "radial-gradient(circle at 34% 28%, #ffffff 0%, #e0f2fe 26%, #7dd3fc 52%, #0ea5e9 78%, #075985 100%)"
                    : "radial-gradient(circle at 34% 28%, #ffffff 0%, #f4f4f5 28%, #a1a1aa 62%, #27272a 94%)",
              boxShadow: hauntedMode
                ? "0 0 60px -6px rgba(255, 30, 66, 0.72), inset 0 0 36px rgba(0, 240, 210, 0.36)"
                : phase === "speaking"
                  ? "0 0 58px -8px rgba(56, 189, 248, 0.52), inset -12px -18px 34px rgba(12, 74, 110, 0.45)"
                  : isMuted
                    ? "0 0 24px -8px rgba(0,0,0,0.8)"
                    : "0 0 46px -12px rgba(255, 255, 255, 0.32), inset -10px -16px 32px rgba(24, 24, 27, 0.45)",
            }}
          >
            {/* Subtle glossy internal cloud sheen */}
            <div
              className="absolute inset-3 rounded-full pointer-events-none"
              style={{
                background: hauntedMode
                  ? "radial-gradient(circle at 36% 42%, rgba(255, 255, 255, 0.25) 0%, transparent 12%), radial-gradient(circle at 64% 42%, rgba(255, 30, 66, 0.65) 0%, transparent 14%)"
                  : "radial-gradient(ellipse at 32% 24%, rgba(255,255,255,0.68) 0%, transparent 45%)",
              }}
            />
          </div>
        </button>
        )}

        {/* Clean Minimal Caption */}
        <div className="mt-3 text-center space-y-1 max-w-xl px-4 pb-2 shrink-0">
          <p className="text-sm font-medium text-zinc-200 tracking-wide">
            {stateLabel}
          </p>
          <p className="text-xs text-zinc-300 leading-relaxed min-h-[1.25rem] line-clamp-3">
            {liveTranscriptLine.trim() || lastAssistantText.slice(0, 180) || statusText || "Speak in Hindi, Hinglish, or English"}
          </p>
        </div>

        {/* Quiet Quick Prompt Chips when idle */}
        {turns.length === 0 && (
          <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-md">
            {QUICK_VOICE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSendTextCue(chip)}
                className="px-3 py-1.5 rounded-full text-xs text-zinc-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {/* Collapsible Transcript Slide-Over Drawer */}
        {showTranscript && (
          <div
            className="absolute right-4 top-2 bottom-2 w-80 max-w-[90vw] rounded-2xl border flex flex-col overflow-hidden shadow-2xl z-20"
            style={{
              backgroundColor: hauntedMode ? "rgba(8, 2, 5, 0.96)" : "rgba(23, 23, 23, 0.96)",
              borderColor: hauntedMode ? "rgba(255, 30, 66, 0.35)" : "rgba(255, 255, 255, 0.12)",
            }}
          >
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/10 text-xs font-semibold">
              <span>Transcript ({turns.length})</span>
              <button
                type="button"
                onClick={() => setShowTranscript(false)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
              {turns.length === 0 ? (
                <p className="text-zinc-500 text-center py-8">Conversation messages appear here.</p>
              ) : (
                turns.slice(-30).map((t) => (
                  <div
                    key={t.id}
                    className={`flex flex-col gap-0.5 ${t.role === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className="group max-w-[92%] px-3 py-2 rounded-2xl leading-relaxed"
                      style={{
                        backgroundColor:
                          t.role === "user" ? "#2f2f2f" : "rgba(255,255,255,0.04)",
                        color: "#f4f4f5",
                      }}
                    >
                      <p className="whitespace-pre-wrap">{t.text}</p>
                      <button
                        type="button"
                        onClick={() => handleCopyTurn(t.id, t.text)}
                        className="mt-1 opacity-45 hover:opacity-100 inline-flex items-center gap-1 text-[10px] cursor-pointer"
                      >
                        {copiedId === t.id ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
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

      {/* Bottom Minimal Dock + Live Screen Agent Strip */}
      <footer className="relative px-4 pb-5 pt-2 flex flex-col items-center gap-2.5 shrink-0 z-20 border-t border-white/5 bg-black/25">
        {onSendVideoFrame && onEmergencyStop && (
          <LiveScreenAgentBar
            isLiveConnected={isLive}
            onSendVideoFrame={onSendVideoFrame}
            onEmergencyStop={onEmergencyStop}
          />
        )}
        {showQuickSettings && (
          <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-[min(94vw,620px)] max-h-[52vh] overflow-y-auto rounded-2xl border border-white/15 bg-zinc-900/98 backdrop-blur-xl shadow-2xl p-3.5 space-y-3 text-xs z-40">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-100">Voice &amp; Mic Settings</span>
              <button
                type="button"
                onClick={() => setShowQuickSettings(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {onSelectMicDevice && (
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">Microphone</span>
                  <select
                    value={selectedMicDeviceId}
                    onChange={(e) => onSelectMicDevice(e.target.value)}
                    className="w-full rounded-lg bg-zinc-800 border border-white/10 px-2 py-1.5 text-xs text-white"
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
                    className="w-full rounded-lg bg-zinc-800 border border-white/10 px-2 py-1.5 text-xs text-white"
                  >
                    <option value="English">English / Hinglish</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Japanese">Japanese</option>
                  </select>
                </label>
              )}
              {onSelectVoiceModel && voiceModels && voiceModels.length > 0 && (
                <div className="sm:col-span-3 space-y-1.5">
                  <span className="text-[11px] text-zinc-400">
                    Choose Voice (15 Voices: 3 HI · 3 JA · 3 EN Girls · 6 Boys + ☠ Hunter)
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
                                ? "rgba(255, 30, 66, 0.34)"
                                : "rgba(120, 4, 24, 0.18)"
                              : active
                                ? "rgba(255, 255, 255, 0.16)"
                                : "rgba(255, 255, 255, 0.04)",
                            borderColor: isHorror
                              ? "rgba(255, 30, 66, 0.65)"
                              : active
                                ? "rgba(255, 255, 255, 0.55)"
                                : "rgba(255, 255, 255, 0.10)",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (onPreviewVoice) {
                                onPreviewVoice(vm.id);
                              } else {
                                onSelectVoiceModel(vm.id);
                              }
                            }}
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
                              className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-zinc-100 cursor-pointer self-start"
                            >
                              {active ? "Active · Replay" : "Try Voice"}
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
                    className="w-full accent-zinc-100"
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
                    className="w-full accent-zinc-100"
                  />
                </label>
              )}
              {onChangeVoiceVolume && (
                <label className="space-y-1">
                  <span className="text-[11px] text-zinc-400">Volume {Math.round(voiceVolume * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={voiceVolume}
                    onChange={(e) => onChangeVoiceVolume(Number(e.target.value))}
                    className="w-full accent-zinc-100"
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {showTextCue && (
          <form
            onSubmit={handleSubmitCue}
            className="w-full max-w-lg flex items-center gap-2 px-4 py-2 rounded-full bg-[#2f2f2f] border border-white/10"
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

        {/* Signature ChatGPT Circular Action Buttons */}
        <div className="flex items-center justify-center gap-3">
          {isInactiveOrEnded && onStartSession ? (
            <button
              type="button"
              onClick={onStartSession}
              className="w-13 h-13 rounded-full bg-white text-black hover:bg-zinc-200 flex items-center justify-center cursor-pointer transition-transform active:scale-95"
              title="Start Voice Conversation"
            >
              <PhoneCall className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleMute}
              className="w-13 h-13 rounded-full flex items-center justify-center cursor-pointer transition-colors"
              style={{
                backgroundColor: isMuted ? "rgba(244, 63, 94, 0.25)" : "#2f2f2f",
                color: isMuted ? "#fda4af" : "#f4f4f5",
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
              className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              title="Interrupt"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          )}

          {onToggleSpeakerMute && (
            <button
              type="button"
              onClick={onToggleSpeakerMute}
              className="w-12 h-12 rounded-full bg-[#2f2f2f] hover:bg-zinc-700 flex items-center justify-center cursor-pointer"
              style={{ color: isSpeakerMuted ? "#fbbf24" : "#e4e4e7" }}
              title={isSpeakerMuted ? "Unmute speaker" : "Mute speaker"}
            >
              {isSpeakerMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          )}

          <button
            type="button"
            onClick={onReplayLast}
            disabled={!lastAssistantText}
            className="w-12 h-12 rounded-full bg-[#2f2f2f] hover:bg-zinc-700 text-zinc-200 disabled:opacity-30 flex items-center justify-center cursor-pointer"
            title="Replay last reply"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowTextCue((s) => !s)}
            className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: showTextCue ? "#ffffff" : "#2f2f2f",
              color: showTextCue ? "#0d0d0d" : "#e4e4e7",
            }}
            title="Type a message"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowQuickSettings((s) => !s)}
            className="w-12 h-12 rounded-full flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: showQuickSettings ? "#ffffff" : "#2f2f2f",
              color: showQuickSettings ? "#0d0d0d" : "#e4e4e7",
            }}
            title="Voice settings"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onEndConversation}
            className="w-13 h-13 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            title="End conversation"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      </footer>
    </div>
  );
};
