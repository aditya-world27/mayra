import React, { useRef, useState } from "react";
import {
  ArrowUp,
  AudioLines,
  AudioWaveform,
  Check,
  Copy,
  FileText,
  ImagePlus,
  Mic,
  MicOff,
  Plus,
  Radio,
  Sparkles,
  Square,
  Upload,
  X,
} from "lucide-react";
import { getAllPlugins, getPluginStatus, parsePluginMention } from "../plugins/registry";
import { isPluginEnabled, usePluginStore } from "../plugins/store";

export type TranscribeStatus = "idle" | "recording" | "transcribing";

interface InputDockProps {
  value: string;
  onChange: (val: string) => void;
  onSend: () => void;
  isThinking?: boolean;
  onStopGeneration?: () => void;
  isListening: boolean;
  isSpeaking: boolean;
  wakeWordEnabled?: boolean;
  onToggleWakeWord?: () => void;
  onToggleMic: () => void;
  onStartVoiceOrb: () => void;
  transcribeStatus?: TranscribeStatus;
  transcribeSeconds?: number;
  lastTranscript?: string | null;
  transcribeError?: string | null;
  onToggleTranscribeMic?: () => void;
  onCancelTranscribeMic?: () => void;
  onTranscribeAudioFile?: (file: File) => void;
  onClearTranscriptBanner?: () => void;
  attachedImagePreview: string | null;
  attachedAttachmentName?: string | null;
  attachedAttachmentMime?: string | null;
  onAttachImage: (file: File) => void;
  onClearImage: () => void;
  aiName: string;
  inputStyle?: "default" | "glass" | "underlined" | "pill";
  composerPaddingPx?: number;
}

const WAVE_HEIGHTS = [
  8, 12, 16, 11, 20, 26, 16, 30, 24, 36, 28, 40, 28, 34, 26, 40, 30, 34, 24, 28, 18, 24, 14, 20,
  12, 16, 10, 8,
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const InputDock: React.FC<InputDockProps> = ({
  value,
  onChange,
  onSend,
  isThinking = false,
  onStopGeneration,
  isListening,
  isSpeaking,
  wakeWordEnabled = false,
  onToggleWakeWord,
  onToggleMic,
  onStartVoiceOrb,
  transcribeStatus = "idle",
  transcribeSeconds = 0,
  lastTranscript,
  transcribeError,
  onToggleTranscribeMic,
  onCancelTranscribeMic,
  onTranscribeAudioFile,
  onClearTranscriptBanner,
  attachedImagePreview,
  attachedAttachmentName,
  attachedAttachmentMime,
  onAttachImage,
  onClearImage,
  aiName,
  inputStyle = "default",
  composerPaddingPx = 8,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);
  const pluginState = usePluginStore();

  const mentionTypingMatch = value.match(/^@([a-z0-9_-]*)$/i);
  const mentionFilter = mentionTypingMatch ? mentionTypingMatch[1].toLowerCase() : null;
  const allPluginsList = React.useMemo(() => {
    void pluginState;
    return getAllPlugins();
  }, [pluginState]);
  const mentionSuggestions = React.useMemo(() => {
    if (mentionFilter === null) return [];
    return allPluginsList.filter(
      (p) =>
        !mentionFilter ||
        p.id.toLowerCase().includes(mentionFilter) ||
        p.name.toLowerCase().includes(mentionFilter)
    );
  }, [allPluginsList, mentionFilter]);
  const activeMention = React.useMemo(() => parsePluginMention(value).matchedPlugin, [value, pluginState]);

  const applyMentionPick = (pluginId: string) => {
    onChange(`@${pluginId} `);
    setMentionIndex(0);
    const el = document.querySelector<HTMLInputElement>("[data-mayra-composer]");
    el?.focus();
  };

  const isRecordingTranscribe = transcribeStatus === "recording";
  const isProcessingTranscribe = transcribeStatus === "transcribing";
  const waveActive = isListening || isSpeaking || isRecordingTranscribe;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onAttachImage(file);
    e.target.value = "";
  };

  const handleAudioFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onTranscribeAudioFile) {
      onTranscribeAudioFile(file);
    }
    e.target.value = "";
  };

  const handleCopyTranscript = async () => {
    if (!lastTranscript) return;
    try {
      await navigator.clipboard.writeText(lastTranscript);
      setCopiedTranscript(true);
      setTimeout(() => setCopiedTranscript(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-1.5 sm:space-y-2 z-20 shrink-0">
      {/* Live Reactive Waveform */}
      <div className="flex items-center justify-center gap-1 h-5 sm:h-8 px-2 sm:px-4 overflow-hidden" aria-hidden="true">
        {WAVE_HEIGHTS.map((h, idx) => (
          <span
            key={idx}
            className={`w-[3px] rounded-full transition-all duration-150 ${
              waveActive ? "wave-bar-active opacity-100" : "opacity-60"
            }`}
            style={{
              backgroundImage: "linear-gradient(to top, var(--m-accent), var(--m-accent-2))",
              height: `${waveActive ? h : Math.max(5, Math.round(h * 0.6))}px`,
              animationDelay: `${idx * 45}ms`,
            }}
          />
        ))}
      </div>

      {/* Audio Transcription Recording / Result Bar */}
      {(isRecordingTranscribe || isProcessingTranscribe || lastTranscript || transcribeError) && (
        <div className="px-3">
          <div className="mayra-card px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            {isRecordingTranscribe && (
              <>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                  <span className="font-semibold text-rose-400">
                    Recording Microphone ({formatDuration(transcribeSeconds)})
                  </span>
                  <span className="text-[11px] hidden sm:inline" style={{ color: "var(--m-muted)" }}>
                    Click Stop to transcribe with Gemini 3.5 Transcribe
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleTranscribeMic}
                    className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    <span>Stop &amp; Transcribe</span>
                  </button>
                  {onCancelTranscribeMic && (
                    <button
                      type="button"
                      onClick={onCancelTranscribeMic}
                      className="mayra-panel px-2 py-1 text-[11px] cursor-pointer"
                      style={{ color: "var(--m-muted)" }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </>
            )}

            {isProcessingTranscribe && (
              <div className="flex items-center gap-2">
                <AudioLines className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                <span className="font-medium">
                  Transcribing audio via gemini-3.5-transcribe...
                </span>
              </div>
            )}

            {!isRecordingTranscribe && !isProcessingTranscribe && transcribeError && (
              <div className="flex items-center justify-between w-full gap-2">
                <span className="text-rose-400 text-[11px] truncate">{transcribeError}</span>
                {onClearTranscriptBanner && (
                  <button
                    type="button"
                    onClick={onClearTranscriptBanner}
                    className="opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                    title="Dismiss"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {!isRecordingTranscribe && !isProcessingTranscribe && !transcribeError && lastTranscript && (
              <div className="flex items-center justify-between w-full gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AudioLines className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                  <span className="text-[11px] truncate">
                    <strong className="mr-1">Transcribed:</strong>
                    {lastTranscript}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyTranscript}
                    className="mayra-panel px-2 py-1 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    title="Copy transcription"
                  >
                    {copiedTranscript ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTranscript ? "Copied" : "Copy"}</span>
                  </button>
                  {onClearTranscriptBanner && (
                    <button
                      type="button"
                      onClick={onClearTranscriptBanner}
                      className="opacity-75 hover:opacity-100 cursor-pointer"
                      title="Dismiss"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Attached image / PDF / document preview chip */}
      {(attachedImagePreview || attachedAttachmentName) && (
        <div className="flex items-center gap-2 px-3">
          <div className="mayra-card relative inline-flex items-center gap-2 p-1.5 pr-7">
            {attachedImagePreview && (!attachedAttachmentMime || attachedAttachmentMime.startsWith("image/")) ? (
              <img
                src={attachedImagePreview}
                alt="Upload preview"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-lg object-cover"
              />
            ) : (
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: "var(--m-accent-soft)", color: "var(--m-accent)" }}
              >
                <FileText className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[11px] font-semibold truncate max-w-[200px]">
                {attachedAttachmentName || "Image attached"}
              </div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                {attachedAttachmentMime === "application/pdf"
                  ? "PDF attached for explanation"
                  : attachedImagePreview
                    ? "Ready for MAYRA Vision"
                    : "Document attached"}
              </div>
            </div>
            <button
              type="button"
              onClick={onClearImage}
              className="absolute right-1.5 top-1.5 opacity-75 hover:opacity-100 cursor-pointer"
              title="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Input Row */}
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={onToggleMic}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer border-2 ${
            isListening ? "bg-rose-600 border-rose-300 text-white animate-pulse" : "mayra-accent-btn"
          }`}
          style={!isListening ? { borderRadius: "9999px", borderColor: "var(--m-border)" } : undefined}
          title={isListening ? "Stop voice input" : "Speak to MAYRA"}
        >
          {isListening ? <MicOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Mic className="w-4 h-4 sm:w-5 sm:h-5" />}
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mentionSuggestions.length > 0 && mentionTypingMatch) {
              const pick = mentionSuggestions[Math.min(mentionIndex, mentionSuggestions.length - 1)];
              if (pick) {
                applyMentionPick(pick.id);
                return;
              }
            }
            onSend();
          }}
          className={`mayra-input relative flex-1 min-w-0 flex items-center gap-1 sm:gap-2 px-2.5 sm:px-4 ${
            inputStyle === "glass" ? "backdrop-blur-xl bg-white/5" : ""
          }`}
          style={{
            paddingTop: `${Math.max(4, Math.min(20, composerPaddingPx))}px`,
            paddingBottom: `${Math.max(4, Math.min(20, composerPaddingPx))}px`,
            borderRadius:
              inputStyle === "pill"
                ? "9999px"
                : inputStyle === "underlined"
                  ? "0px"
                  : undefined,
            borderTop: inputStyle === "underlined" ? "none" : undefined,
            borderLeft: inputStyle === "underlined" ? "none" : undefined,
            borderRight: inputStyle === "underlined" ? "none" : undefined,
            backgroundColor: inputStyle === "underlined" ? "transparent" : undefined,
          }}
        >
          {/* @plugin Autocomplete Popup */}
          {mentionSuggestions.length > 0 && (
            <div
              className="absolute bottom-full left-0 mb-2 w-80 max-w-[92vw] mayra-panel p-1.5 space-y-1 z-50 border shadow-2xl"
              style={{ borderColor: "var(--m-border)" }}
            >
              <div className="px-2 py-1 text-[10px] font-bold flex items-center justify-between" style={{ color: "var(--m-muted)" }}>
                <span>Scoped Plugin Mention (@plugin)</span>
                <span>Tab / Enter</span>
              </div>
              {mentionSuggestions.map((p, idx) => {
                const enabled = isPluginEnabled(p.id, p.defaultEnabled ?? true);
                const st = getPluginStatus(p).status;
                const active = idx === Math.min(mentionIndex, mentionSuggestions.length - 1);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyMentionPick(p.id);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs cursor-pointer ${
                      active ? "mayra-card" : "hover:bg-white/5"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold flex items-center gap-1.5">
                        <span style={{ color: "var(--m-accent)" }}>@{p.id}</span>
                        <span className="truncate">{p.name}</span>
                      </div>
                      <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                        {p.tools.length} tool{p.tools.length === 1 ? "" : "s"} · {p.category}
                      </div>
                    </div>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                        !enabled
                          ? "bg-white/10 text-zinc-400"
                          : st === "connected"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {!enabled ? "disabled" : st}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (!value.startsWith("@")) {
                onChange(`@${value}`);
              }
              const el = document.querySelector<HTMLInputElement>("[data-mayra-composer]");
              el?.focus();
            }}
            className={`hidden sm:inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-bold cursor-pointer shrink-0 transition-colors ${
              activeMention ? "mayra-card" : "opacity-65 hover:opacity-100"
            }`}
            style={{ color: "var(--m-accent)" }}
            title="Pick a plugin (@gmail, @calendar, @drive, @tasks, @desktop)"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {activeMention && <span>@{activeMention.id}</span>}
          </button>

          <input
            type="text"
            data-mayra-composer="1"
            value={value}
            onChange={(e) => {
              setMentionIndex(0);
              onChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (mentionSuggestions.length > 0) {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setMentionIndex((i) => (i + 1) % mentionSuggestions.length);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setMentionIndex((i) => (i - 1 + mentionSuggestions.length) % mentionSuggestions.length);
                } else if (e.key === "Tab") {
                  e.preventDefault();
                  const pick = mentionSuggestions[Math.min(mentionIndex, mentionSuggestions.length - 1)];
                  if (pick) applyMentionPick(pick.id);
                }
              }
            }}
            placeholder={
              isRecordingTranscribe
                ? `Recording for Gemini 3.5 Transcribe (${formatDuration(transcribeSeconds)})...`
                : isListening
                  ? "Listening... speak naturally in Hindi, English, or Japanese"
                  : `Ask ${aiName} anything or type @plugin...`
            }
            className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm py-1.5 focus:outline-none"
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.txt,.md,.csv,.json,.py,.ts,.tsx,.js"
            onChange={handleFileChange}
            className="hidden"
          />

          <input
            ref={audioFileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleAudioFileChange}
            className="hidden"
          />

          {onToggleTranscribeMic && (
            <button
              type="button"
              onClick={onToggleTranscribeMic}
              disabled={isProcessingTranscribe}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isRecordingTranscribe
                  ? "bg-rose-500/20 text-rose-400"
                  : "opacity-75 hover:opacity-100"
              }`}
              style={!isRecordingTranscribe ? { color: "var(--m-accent)" } : undefined}
              title={
                isRecordingTranscribe
                  ? "Stop recording & transcribe audio"
                  : "Transcribe microphone audio (gemini-3.5-transcribe)"
              }
            >
              {isRecordingTranscribe ? (
                <Square className="w-4 h-4" />
              ) : (
                <AudioLines className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Single Consolidated Attachment Menu (Files, Images, PDF, Code, or Audio) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                if (onTranscribeAudioFile) {
                  setAttachMenuOpen((o) => !o);
                } else {
                  fileInputRef.current?.click();
                }
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center opacity-80 hover:opacity-100 hover:bg-white/10 transition-all cursor-pointer"
              title="Attach image, PDF, code, or audio file"
            >
              <Plus className="w-[18px] h-[18px] stroke-[2.2]" />
            </button>
            {attachMenuOpen && (
              <div className="absolute bottom-full right-0 mb-2 w-56 mayra-panel p-1.5 space-y-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg hover:bg-white/10 text-left cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                  <span>Attach Image, PDF or Code</span>
                </button>
                {onTranscribeAudioFile && (
                  <button
                    type="button"
                    disabled={isProcessingTranscribe || isRecordingTranscribe}
                    onClick={() => {
                      setAttachMenuOpen(false);
                      audioFileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg hover:bg-white/10 text-left cursor-pointer disabled:opacity-40"
                  >
                    <Upload className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>Upload Audio to Transcribe</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {onToggleWakeWord && (
            <button
              type="button"
              onClick={onToggleWakeWord}
              className={`hidden md:inline-flex w-8 h-8 rounded-full items-center justify-center transition-all cursor-pointer ${
                wakeWordEnabled
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                  : "opacity-70 hover:opacity-100 hover:bg-white/10"
              }`}
              title={wakeWordEnabled ? 'Background voice active ("Hey MAYRA" + hot commands)' : 'Enable background wake word & hot commands'}
            >
              <Radio className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onStartVoiceOrb}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white bg-white/12 hover:bg-white/22 ring-1 ring-white/15 transition-all cursor-pointer shrink-0"
            title="Start Live Voice Conversation"
          >
            <AudioWaveform className="w-4 h-4" />
          </button>

          {isThinking && onStopGeneration ? (
            <button
              type="button"
              onClick={onStopGeneration}
              className="w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer shrink-0 transition-transform active:scale-95"
              title="Stop generation"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              className="w-9 h-9 rounded-full bg-white text-slate-950 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0 transition-all active:scale-95 shadow-sm"
              style={{ borderRadius: "9999px" }}
              title="Send Message"
            >
              <ArrowUp className="w-[18px] h-[18px] stroke-[2.5]" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
