import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  Brain,
  Check,
  Cpu,
  Eye,
  Mic,
  MicOff,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Zap,
} from "lucide-react";
import {
  DEFAULT_MAYRA_BRAIN_CONFIG,
  loadMayraBrainConfig,
  saveMayraBrainConfig,
  type ContextPriorityMode,
  type MayraBrainConfig,
  type MayraBrainRule,
  type NoiseSensitivity,
} from "../lib/mayraBrain";
import { HumanVoiceActivityDetector, type VadFrameResult } from "../lib/voiceActivityDetector";
import { LongTermMemoryPanel } from "./LongTermMemoryPanel";

interface MayraBrainViewProps {
  aiName: string;
  onNotify?: (message: string) => void;
  onOpenVoiceMode?: () => void;
}

const PIPELINE_NODES = [
  { id: "mic", title: "Mic Capture", desc: "Raw 16kHz audio", icon: Mic },
  { id: "vad", title: "Noise Filter (VAD)", desc: "Rejects PC fan/hiss", icon: ShieldCheck },
  { id: "context", title: "Context Memory", desc: "Conversation first", icon: Brain },
  { id: "router", title: "Intent Router", desc: "Smart agent picking", icon: Cpu },
  { id: "actions", title: "Hands-Free Tools", desc: "Screen, browser & YT", icon: Zap },
  { id: "voice", title: "Voice Output", desc: "Echo-safe speech", icon: Volume2 },
] as const;

export const MayraBrainView: React.FC<MayraBrainViewProps> = ({
  aiName,
  onNotify,
  onOpenVoiceMode,
}) => {
  const [config, setConfig] = useState<MayraBrainConfig>(() => loadMayraBrainConfig());
  const [savedFlag, setSavedFlag] = useState(false);
  const [newRuleLabel, setNewRuleLabel] = useState("");
  const [newRuleText, setNewRuleText] = useState("");
  const [activeNode, setActiveNode] = useState<string>("vad");

  // Real-time Microphone Noise vs Human Speech Tester
  const [testingMic, setTestingMic] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [vadReading, setVadReading] = useState<VadFrameResult | null>(null);
  const testCtxRef = useRef<AudioContext | null>(null);
  const testStreamRef = useRef<MediaStream | null>(null);
  const testProcRef = useRef<ScriptProcessorNode | null>(null);
  const testVadRef = useRef<HumanVoiceActivityDetector>(
    new HumanVoiceActivityDetector(config.noiseSensitivity)
  );

  useEffect(() => {
    testVadRef.current.setSensitivity(config.noiseSensitivity);
  }, [config.noiseSensitivity]);

  const stopMicTester = () => {
    try {
      testProcRef.current?.disconnect();
    } catch {}
    testProcRef.current = null;
    if (testStreamRef.current) {
      testStreamRef.current.getTracks().forEach((t) => t.stop());
      testStreamRef.current = null;
    }
    if (testCtxRef.current) {
      void testCtxRef.current.close().catch(() => {});
      testCtxRef.current = null;
    }
    setTestingMic(false);
  };

  useEffect(() => {
    return () => stopMicTester();
  }, []);

  const toggleMicTester = async () => {
    if (testingMic) {
      stopMicTester();
      return;
    }
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx({ sampleRate: 16000 });
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      const silent = ctx.createGain();
      silent.gain.value = 0;

      testVadRef.current.setSensitivity(config.noiseSensitivity);
      testVadRef.current.reset();

      let lastUiTs = 0;
      proc.onaudioprocess = (ev) => {
        const samples = ev.inputBuffer.getChannelData(0);
        const res = testVadRef.current.process(samples, ctx.sampleRate || 16000);
        const now = performance.now();
        if (now - lastUiTs > 85) {
          lastUiTs = now;
          setVadReading(res);
        }
      };

      src.connect(proc);
      proc.connect(silent);
      silent.connect(ctx.destination);

      testStreamRef.current = stream;
      testCtxRef.current = ctx;
      testProcRef.current = proc;
      setTestingMic(true);
    } catch {
      setMicError("Microphone permission denied or unavailable.");
      stopMicTester();
    }
  };

  const commitConfig = (next: MayraBrainConfig, toast?: string) => {
    setConfig(next);
    saveMayraBrainConfig(next);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
    if (toast) onNotify?.(toast);
  };

  const addCustomRule = () => {
    const label = newRuleLabel.trim();
    const instruction = newRuleText.trim();
    if (!label || !instruction) return;
    const rule: MayraBrainRule = {
      id: `rule-${Date.now()}`,
      label,
      enabled: true,
      instruction,
    };
    commitConfig({ ...config, coreRules: [...config.coreRules, rule] }, `Added rule "${label}"`);
    setNewRuleLabel("");
    setNewRuleText("");
  };

  const activeRulesCount = config.coreRules.filter((r) => r.enabled).length;

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-5 max-w-5xl mx-auto pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center border"
            style={{
              backgroundColor: "var(--m-accent-soft)",
              borderColor: "var(--m-accent)",
              color: "var(--m-accent)",
            }}
          >
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight" style={{ color: "var(--m-text)" }}>
              {aiName || "MAYRA"} Brain Studio
            </h1>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Design how MAYRA filters PC noise, keeps conversation context, plays YouTube, and acts hands-free.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedFlag && (
            <span className="text-xs font-medium text-emerald-400 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Live saved
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              commitConfig(DEFAULT_MAYRA_BRAIN_CONFIG, "Reset MAYRA Brain to smart defaults.")
            }
            className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          {onOpenVoiceMode && (
            <button
              type="button"
              onClick={onOpenVoiceMode}
              className="mayra-accent-btn px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Test Voice Mode</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Cognitive Pipeline Architecture */}
      <div className="mayra-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--m-muted)" }}>
            Live Brain Signal Flow
          </div>
          <span className="text-[11px] font-mono-tabular" style={{ color: "var(--m-accent)" }}>
            {activeRulesCount} active rules
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {PIPELINE_NODES.map((node, i) => {
            const Icon = node.icon;
            const selected = activeNode === node.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setActiveNode(node.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                  selected ? "mayra-accent-btn" : "mayra-panel hover:opacity-100 opacity-90"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] opacity-65 font-mono-tabular">0{i + 1}</span>
                </div>
                <div className="text-xs font-semibold leading-tight">{node.title}</div>
                <div className="text-[10px] opacity-75 leading-snug">{node.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-Time Human Voice vs PC Noise Filter Tester */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Human Voice vs PC Noise Filter (Live Tester)</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
              Detects vocal frequencies (220Hz–3.4kHz) and blocks constant PC fan hum, static hiss, and clicks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void toggleMicTester()}
            className={`${testingMic ? "bg-rose-500/20 text-rose-300 border-rose-500/40" : "mayra-accent-btn"} px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer`}
          >
            {testingMic ? <MicOff className="w-3.5 h-3.5" /> : <Activity className="w-3.5 h-3.5" />}
            <span>{testingMic ? "Stop Mic Test" : "Test My Room Noise"}</span>
          </button>
        </div>

        {micError && <div className="text-xs text-rose-400">{micError}</div>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {(["strict", "balanced", "sensitive"] as NoiseSensitivity[]).map((mode) => {
            const active = config.noiseSensitivity === mode;
            const desc =
              mode === "strict"
                ? "Best for noisy PC fans / static hiss"
                : mode === "balanced"
                  ? "Normal room background noise"
                  : "Very quiet room / soft voice";
            return (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  commitConfig({ ...config, noiseSensitivity: mode }, `Noise filter set to ${mode}`)
                }
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  active ? "mayra-accent-btn" : "mayra-panel"
                }`}
              >
                <div className="font-semibold capitalize">{mode}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{desc}</div>
              </button>
            );
          })}
        </div>

        {testingMic && vadReading && (
          <div className="mayra-panel p-4 rounded-xl space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`font-bold ${
                  vadReading.gateOpen ? "text-emerald-400" : "text-amber-300"
                }`}
              >
                {vadReading.isSpeech
                  ? "HUMAN SPEECH DETECTED (Sent to MAYRA)"
                  : vadReading.gateOpen
                    ? "SPEECH HANGOVER (Keeping sentence open)"
                    : `NOISE BLOCKED (${vadReading.reason.replace("_", " ").toUpperCase()})`}
              </span>
              <span className="font-mono-tabular opacity-75">
                SNR {vadReading.snr.toFixed(1)}x · Vocal {Math.round(vadReading.vocalRatio * 100)}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/40 overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.min(100, Math.round(vadReading.rms * 650))}%`,
                  backgroundColor: vadReading.gateOpen ? "#10b981" : "#f59e0b",
                }}
              />
            </div>
            <div className="flex justify-between text-[11px] opacity-70 font-mono-tabular">
              <span>Floor: {vadReading.noiseFloor.toFixed(4)}</span>
              <span>Level: {vadReading.rms.toFixed(4)}</span>
              <span>ZCR: {vadReading.zcr.toFixed(2)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Core Switches */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="mayra-card p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold">Never Auto-Cut Voice Conversation</div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
              Stays connected continuously until you click End Call or say &quot;stop voice mode&quot;.
            </div>
          </div>
          <input
            type="checkbox"
            checked={!config.voiceAutoCutEnabled}
            onChange={(e) =>
              commitConfig({
                ...config,
                voiceAutoCutEnabled: !e.target.checked,
                voiceAutoCutMinutes: e.target.checked ? 0 : 5,
              })
            }
          />
        </label>

        <label className="mayra-card p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold">Human Voice Only (Drop PC Noise)</div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
              Blocks steady PC fan hiss and random ambient static before Gemini hears it.
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.humanVoiceOnly}
            onChange={(e) => commitConfig({ ...config, humanVoiceOnly: e.target.checked })}
          />
        </label>

        <label className="mayra-card p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold">Ignore Echo While MAYRA Speaks</div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
              Stops speakers from feeding MAYRA&apos;s own voice back as fake commands.
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.ignoreEchoWhileSpeaking}
            onChange={(e) =>
              commitConfig({ ...config, ignoreEchoWhileSpeaking: e.target.checked })
            }
          />
        </label>

        <label className="mayra-card p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Direct YouTube Auto-Play</span>
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
              Resolves and opens the actual song video URL with autoplay instead of search page.
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.youtubeDirectAutoPlay}
            onChange={(e) => commitConfig({ ...config, youtubeDirectAutoPlay: e.target.checked })}
          />
        </label>

        <label className="mayra-card p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Screen-Aware Hands-Free Reading</span>
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
              Allows explaining visible pages, temples, errors, or clicking items from active screen.
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.screenAwareMode}
            onChange={(e) => commitConfig({ ...config, screenAwareMode: e.target.checked })}
          />
        </label>

        <label className="mayra-card p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold">Prevent Random Tool Hijacks</div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
              Stops casual chat mentions from accidentally launching YouTube or folders.
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.preventUnrequestedToolHijack}
            onChange={(e) =>
              commitConfig({ ...config, preventUnrequestedToolHijack: e.target.checked })
            }
          />
        </label>
      </div>

      {/* Priority Mode & Persona */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Conversation Priority &amp; Core Thinking</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
              Controls whether MAYRA stays focused on your active chat topic before triggering shortcuts.
            </p>
          </div>
          <select
            value={config.contextPriorityMode}
            onChange={(e) =>
              commitConfig({
                ...config,
                contextPriorityMode: e.target.value as ContextPriorityMode,
              })
            }
            className="mayra-input px-3 py-1.5 text-xs font-medium"
          >
            <option value="conversation_first">Conversation First (Recommended)</option>
            <option value="balanced">Balanced</option>
            <option value="action_first">Action First</option>
          </select>
        </div>

        <textarea
          rows={3}
          value={config.customPersonaNote}
          onChange={(e) => commitConfig({ ...config, customPersonaNote: e.target.value })}
          placeholder="Write custom thinking instructions for MAYRA's brain..."
          className="mayra-input w-full p-3 text-xs leading-relaxed"
        />
      </div>

      {/* Editable Brain Rules */}
      <div className="mayra-card p-5 space-y-4">
        <h2 className="text-sm font-semibold">Custom Brain Rules ({activeRulesCount}/{config.coreRules.length} active)</h2>

        <div className="space-y-2.5">
          {config.coreRules.map((rule) => (
            <div key={rule.id} className="mayra-panel p-3.5 rounded-xl flex items-start gap-3">
              <input
                type="checkbox"
                checked={rule.enabled}
                onChange={(e) =>
                  commitConfig({
                    ...config,
                    coreRules: config.coreRules.map((r) =>
                      r.id === rule.id ? { ...r, enabled: e.target.checked } : r
                    ),
                  })
                }
                className="mt-1"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-semibold">{rule.label}</div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                  {rule.instruction}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  commitConfig({
                    ...config,
                    coreRules: config.coreRules.filter((r) => r.id !== rule.id),
                  })
                }
                className="p-1 opacity-55 hover:text-rose-400 hover:opacity-100 cursor-pointer"
                title="Remove rule"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t space-y-2.5" style={{ borderColor: "var(--m-border)" }}>
          <div className="text-xs font-semibold">Add Custom Rule</div>
          <input
            type="text"
            value={newRuleLabel}
            onChange={(e) => setNewRuleLabel(e.target.value)}
            placeholder="Rule title (e.g., Always reply in Hinglish first)"
            className="mayra-input w-full px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={newRuleText}
            onChange={(e) => setNewRuleText(e.target.value)}
            placeholder="Instruction for MAYRA's brain..."
            className="mayra-input w-full px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={!newRuleLabel.trim() || !newRuleText.trim()}
            onClick={addCustomRule}
            className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Brain Rule</span>
          </button>
        </div>
      </div>

      <LongTermMemoryPanel />
    </div>
  );
};
