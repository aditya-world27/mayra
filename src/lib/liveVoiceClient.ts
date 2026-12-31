import { LanguageId, VoiceModelId } from "../types/mayra";
import { SerializedAiToolDeclaration } from "../plugins/types";
import { computeVisemesFromFft, VisemeWeights } from "./audioFormantAnalyzer";
import { resolveApiUrl, getMobileDeviceSettings } from "./mobileRuntime";
import { HumanVoiceActivityDetector } from "./voiceActivityDetector";
import { loadMayraBrainConfig } from "./mayraBrain";
import { acquireMic, releaseMic } from "./micLifecycleManager";
import { getVoiceSpec } from "./voiceCatalog";
import { attachHauntedVoiceDsp } from "./hauntedAudio";

export type VoiceSessionState =
  | "INACTIVE"
  | "INITIALIZING"
  | "CONNECTING"
  | "LISTENING"
  | "PROCESSING"
  | "SPEAKING"
  | "MUTED"
  | "RECONNECTING"
  | "ERROR"
  | "ENDED";

export interface MicDiagnostics {
  deviceId: string;
  deviceLabel: string;
  sampleRate: number;
  rms: number;
  peak: number;
  clipping: boolean;
  micPausedForSpeech: boolean;
  reconnectAttempt: number;
}

export interface LiveToolCallItem {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface LiveToolResponseItem {
  id: string;
  name: string;
  response: Record<string, unknown>;
}

export interface LiveVoiceCallbacks {
  onStatusChange: (status: string) => void;
  onSessionStateChange?: (state: VoiceSessionState) => void;
  onDiagnostics?: (diag: MicDiagnostics) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onAudioLevel: (level: number) => void;
  onVisemeFrame?: (visemes: VisemeWeights) => void;
  onSpeakingChange: (speaking: boolean) => void;
  onListeningChange: (listening: boolean) => void;
  onBargeIn?: () => void;
  onToolCalls?: (calls: LiveToolCallItem[]) => Promise<LiveToolResponseItem[]>;
  onError: (error: string, fatal?: boolean) => void;
  onClose: (reason?: string) => void;
}

export interface LiveVoiceConnectOptions {
  voiceModel: VoiceModelId;
  language: LanguageId;
  userName: string;
  aiName: string;
  personality?: string;
  outputVolume?: number;
  micDeviceId?: string;
  contextSummary?: string;
  gfEnabled?: boolean;
  gfStyle?: string;
  gfAffection?: number;
  activeClientTools?: SerializedAiToolDeclaration[];
  enabledDesktopTools?: string[];
  brainPrompt?: string;
  geminiApiKey?: string;
  hauntedMode?: boolean;
}

function resampleFloat32(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (!Number.isFinite(fromRate) || fromRate <= 0 || Math.abs(fromRate - toRate) < 100) {
    return samples;
  }
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(samples.length - 1, idx0 + 1);
    const frac = srcIdx - idx0;
    out[i] = samples[idx0] * (1 - frac) + samples[idx1] * frac;
  }
  return out;
}

function float32ToBase64Pcm16(samples: Float32Array): string {
  const buf = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

function mapVoiceModelToPrebuilt(voiceModel: VoiceModelId): string {
  return getVoiceSpec(voiceModel).geminiVoice;
}

const MAX_RECONNECT_ATTEMPTS = 4;

export class LiveVoiceClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private silentGain: GainNode | null = null;
  private outputGain: GainNode | null = null;
  private outputInputNode: GainNode | null = null;
  private outputHauntedActive = false;
  private outputAnalyser: AnalyserNode | null = null;
  private outputFreqBuf: Uint8Array<ArrayBuffer> | null = null;
  private outputTimeBuf: Uint8Array<ArrayBuffer> | null = null;
  private outputRafId: number | null = null;
  private outputVolume = 1.0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private micEnabled = true;
  private closed = false;
  private manualDisconnect = false;
  private connectSeq = 0;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private keepaliveTimer: number | null = null;
  private processingWatchdogTimer: number | null = null;
  private outputIdleTimer: number | null = null;
  private lastOptions: LiveVoiceConnectOptions | null = null;
  private seenToolCallKeys = new Set<string>();
  private recentTurnsContext: string[] = [];
  private resumptionHandle = "";
  private lastInputTranscript = "";
  private lastOutputTranscript = "";
  private sessionState: VoiceSessionState = "INACTIVE";
  private lastDiagEmitMs = 0;
  private micDeviceLabel = "Default Microphone";
  private activeDeviceId = "";
  private vad = new HumanVoiceActivityDetector("sensitive");
  private humanVoiceOnly = false;
  private bargeInFrames = 0;
  private callbacks: LiveVoiceCallbacks;

  constructor(callbacks: LiveVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  private setState(next: VoiceSessionState): void {
    if (this.sessionState === next) return;
    this.sessionState = next;
    this.callbacks.onSessionStateChange?.(next);
  }

  public getSessionState(): VoiceSessionState {
    return this.sessionState;
  }

  public recordContextTurn(role: "user" | "assistant", text: string): void {
    const clean = text.trim();
    if (!clean) return;
    const prefix = role === "user" ? "User" : "MAYRA";
    this.recentTurnsContext.push(`${prefix}: ${clean.slice(0, 220)}`);
    if (this.recentTurnsContext.length > 10) {
      this.recentTurnsContext = this.recentTurnsContext.slice(-10);
    }
  }

  private clearProcessingWatchdog(): void {
    if (this.processingWatchdogTimer !== null) {
      window.clearTimeout(this.processingWatchdogTimer);
      this.processingWatchdogTimer = null;
    }
  }

  private armProcessingWatchdog(ms = 14000): void {
    this.clearProcessingWatchdog();
    this.processingWatchdogTimer = window.setTimeout(() => {
      this.processingWatchdogTimer = null;
      if (this.closed || this.manualDisconnect) return;
      if (this.activeSources.size > 0) return;
      if (this.sessionState === "PROCESSING") {
        this.lastInputTranscript = "";
        this.lastOutputTranscript = "";
        this.applyMicTrackPause(false);
        this.callbacks.onSpeakingChange(false);
        this.setState(this.micEnabled ? "LISTENING" : "MUTED");
        this.callbacks.onStatusChange(
          this.micEnabled ? "Ready · Listening again" : "Microphone Muted"
        );
      }
    }, ms);
  }

  private clearOutputIdleTimer(): void {
    if (this.outputIdleTimer !== null) {
      window.clearTimeout(this.outputIdleTimer);
      this.outputIdleTimer = null;
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.keepaliveTimer !== null) {
      window.clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    this.clearProcessingWatchdog();
    this.clearOutputIdleTimer();
  }

  private applyMicTrackPause(paused: boolean): void {
    if (!this.mediaStream) return;
    const shouldEnable = this.micEnabled && !paused;
    for (const track of this.mediaStream.getAudioTracks()) {
      track.enabled = shouldEnable;
    }
  }

  private emitDiagnostics(rms: number, peak: number): void {
    if (!this.callbacks.onDiagnostics) return;
    const now = performance.now();
    if (now - this.lastDiagEmitMs < 110) return;
    this.lastDiagEmitMs = now;
    this.callbacks.onDiagnostics({
      deviceId: this.activeDeviceId,
      deviceLabel: this.micDeviceLabel,
      sampleRate: this.inputCtx?.sampleRate || 16000,
      rms,
      peak,
      clipping: peak > 0.94,
      micPausedForSpeech: this.activeSources.size > 0,
      reconnectAttempt: this.reconnectAttempt,
    });
  }

  public async connect(options: LiveVoiceConnectOptions): Promise<void> {
    this.manualDisconnect = false;
    this.closed = false;
    this.clearTimers();
    this.seenToolCallKeys.clear();
    this.resumptionHandle = "";
    this.lastInputTranscript = "";
    this.lastOutputTranscript = "";
    this.lastOptions = { ...options };
    this.reconnectAttempt = 0;
    this.micEnabled = true;
    acquireMic("live_voice", () => {
      if (!this.closed) {
        this.disconnect();
      }
    });
    await this.openConnection(options, false);
  }

  private async openConnection(options: LiveVoiceConnectOptions, isReconnect: boolean): Promise<void> {
    const seq = ++this.connectSeq;
    this.cleanupSocketOnly();
    this.cleanupAudioOnly();

    const brainCfg = loadMayraBrainConfig();
    this.humanVoiceOnly = Boolean(brainCfg.humanVoiceOnly);
    // Keep Gemini Live's native VAD in control unless user specifically picks a gentler filter
    this.vad.setSensitivity(brainCfg.noiseSensitivity === "strict" ? "balanced" : brainCfg.noiseSensitivity);
    this.vad.reset();
    this.bargeInFrames = 0;

    if (typeof options.outputVolume === "number") {
      this.outputVolume = Math.max(0, Math.min(1, options.outputVolume));
    }

    this.setState(isReconnect ? "RECONNECTING" : "INITIALIZING");
    this.callbacks.onStatusChange(
      isReconnect
        ? `Reconnecting voice session (${this.reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS})...`
        : "Initializing audio..."
    );

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.inputCtx = new AudioCtx({ sampleRate: 16000 });
    this.outputCtx = new AudioCtx({ sampleRate: 24000 });
    this.outputAnalyser = this.outputCtx.createAnalyser();
    this.outputAnalyser.fftSize = 256;
    this.outputAnalyser.smoothingTimeConstant = 0.55;
    this.outputFreqBuf = new Uint8Array(new ArrayBuffer(this.outputAnalyser.frequencyBinCount));
    this.outputTimeBuf = new Uint8Array(new ArrayBuffer(this.outputAnalyser.frequencyBinCount));
    const useHorrorOutput = Boolean(options.hauntedMode) || options.voiceModel === "bhoot_hunter";
    this.outputHauntedActive = useHorrorOutput;
    this.outputGain = this.outputCtx.createGain();
    this.outputGain.gain.value = this.outputVolume;
    this.outputAnalyser.connect(this.outputGain);
    this.outputGain.connect(this.outputCtx.destination);
    if (useHorrorOutput) {
      this.outputInputNode = this.outputCtx.createGain();
      this.outputInputNode.gain.value = 1.0;
      attachHauntedVoiceDsp(this.outputCtx, this.outputInputNode, this.outputAnalyser);
    } else {
      this.outputInputNode = null;
    }
    if (this.inputCtx.state === "suspended") void this.inputCtx.resume().catch(() => {});
    if (this.outputCtx.state === "suspended") void this.outputCtx.resume().catch(() => {});

    try {
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        ...(options.micDeviceId ? { deviceId: { ideal: options.micDeviceId } } : {}),
      };
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      const activeTrack = this.mediaStream.getAudioTracks()[0];
      if (activeTrack) {
        this.micDeviceLabel = activeTrack.label || "Microphone";
        this.activeDeviceId = activeTrack.getSettings().deviceId || options.micDeviceId || "";
      }
    } catch {
      if (seq !== this.connectSeq || this.manualDisconnect) return;
      this.setState("ERROR");
      this.callbacks.onError("Microphone permission denied or selected device unavailable.", true);
      this.disconnect();
      return;
    }

    if (this.closed || this.manualDisconnect || seq !== this.connectSeq) {
      this.stopMediaTracks();
      return;
    }

    this.setState(isReconnect ? "RECONNECTING" : "CONNECTING");
    this.callbacks.onStatusChange(
      isReconnect
        ? `Reconnecting Gemini Live (${this.reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS})...`
        : "Connecting Gemini Live..."
    );

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const params = new URLSearchParams({
      voiceName: useHorrorOutput ? "Fenrir" : mapVoiceModelToPrebuilt(options.voiceModel),
      language: options.language,
      userName: options.userName,
      aiName: options.aiName,
      personality: useHorrorOutput ? "" : options.personality || "",
      gfEnabled: !useHorrorOutput && options.gfEnabled ? "true" : "false",
      gfStyle: options.gfStyle || "warm_playful",
      gfAffection: String(options.gfAffection ?? 75),
      hauntedMode: useHorrorOutput ? "true" : "false",
    });
    const resolvedHttp = resolveApiUrl(`/live?${params.toString()}`);
    const wsUrl = /^https?:\/\//i.test(resolvedHttp)
      ? resolvedHttp.replace(/^http/i, "ws")
      : `${proto}//${window.location.host}/live?${params.toString()}`;

    const ws = new WebSocket(wsUrl);
    this.ws = ws;
    let receivedError = false;
    let openedOnce = false;

    ws.onopen = () => {
      if (this.closed || this.manualDisconnect || seq !== this.connectSeq) {
        ws.close();
        return;
      }
      openedOnce = true;
      this.reconnectAttempt = 0;

      const preservedContext =
        this.recentTurnsContext.length > 0
          ? `\n\n[ACTIVE VOICE CONTEXT — continue seamlessly without greeting again]\n${this.recentTurnsContext.join("\n")}`
          : options.contextSummary
            ? `\n\n[ACTIVE VOICE CONTEXT]\n${options.contextSummary}`
            : "";

      const deviceKey = (options.geminiApiKey || getMobileDeviceSettings().geminiApiKey || "").trim();
      ws.send(
        JSON.stringify({
          type: "configure",
          geminiApiKey: deviceKey || undefined,
          activeClientTools: options.activeClientTools || [],
          enabledDesktopTools: options.enabledDesktopTools || [],
          brainPrompt: `${options.brainPrompt || ""}${preservedContext}`.trim(),
          sessionResumptionHandle: isReconnect && this.resumptionHandle ? this.resumptionHandle : undefined,
        })
      );

      this.startMicStreaming();
      this.keepaliveTimer = window.setInterval(() => {
        if (!this.closed && this.ws && this.ws.readyState === WebSocket.OPEN) {
          try {
            this.ws.send(JSON.stringify({ type: "ping", ts: Date.now() }));
          } catch {}
        }
      }, 20000);

      if (this.micEnabled) {
        this.setState("LISTENING");
        this.callbacks.onStatusChange("Gemini Live · Listening");
        this.callbacks.onListeningChange(true);
      } else {
        this.setState("MUTED");
        this.callbacks.onStatusChange("Microphone Muted");
        this.callbacks.onListeningChange(false);
      }
    };

    ws.onmessage = (event) => {
      if (this.closed || this.manualDisconnect || seq !== this.connectSeq) return;
      try {
        const msg = JSON.parse(String(event.data || "{}"));
        if (msg.type === "pong" || msg.type === "keepalive") {
          return;
        }
        if (msg.type === "ready") {
          this.lastInputTranscript = "";
          this.lastOutputTranscript = "";
          this.setState(this.micEnabled ? "LISTENING" : "MUTED");
          this.callbacks.onStatusChange(
            this.micEnabled
              ? msg.resumed
                ? "Gemini Live · Resumed & Listening"
                : "Gemini Live · Listening"
              : "Microphone Muted"
          );
        } else if (msg.type === "session_resumption" && typeof msg.handle === "string") {
          this.resumptionHandle = msg.handle;
        } else if (msg.type === "go_away") {
          if (typeof msg.handle === "string" && msg.handle) {
            this.resumptionHandle = msg.handle;
          }
          // Proactively rotate the Live WebSocket using the resumption handle before upstream drops
          if (!this.manualDisconnect && !this.closed && this.lastOptions && !this.reconnectTimer) {
            this.setState("RECONNECTING");
            this.callbacks.onStatusChange("Refreshing voice session seamlessly...");
            this.reconnectTimer = window.setTimeout(() => {
              this.reconnectTimer = null;
              if (!this.manualDisconnect && !this.closed && this.lastOptions) {
                void this.openConnection(this.lastOptions, true);
              }
            }, 250);
          }
        } else if (msg.type === "audio" && typeof msg.audio === "string") {
          this.clearProcessingWatchdog();
          this.scheduleOutputAudio(msg.audio);
        } else if (msg.type === "inputTranscript" && typeof msg.text === "string") {
          const isDup = msg.text.trim().length >= 4 && msg.text === this.lastInputTranscript;
          if (!isDup) {
            this.lastInputTranscript = msg.text;
            this.setState("PROCESSING");
            this.armProcessingWatchdog(14000);
            this.callbacks.onInputTranscript(msg.text);
          }
        } else if (msg.type === "outputTranscript" && typeof msg.text === "string") {
          this.clearProcessingWatchdog();
          const isDup = msg.text.trim().length >= 4 && msg.text === this.lastOutputTranscript;
          if (!isDup) {
            this.lastOutputTranscript = msg.text;
            this.callbacks.onOutputTranscript(msg.text);
          }
        } else if (msg.type === "tool_call" && Array.isArray(msg.calls)) {
          const incoming = msg.calls as LiveToolCallItem[];
          const uniqueCalls = incoming.filter((c) => {
            const key = `${c.id}:${c.name}`;
            if (this.seenToolCallKeys.has(key)) return false;
            this.seenToolCallKeys.add(key);
            if (this.seenToolCallKeys.size > 200) {
              const first = this.seenToolCallKeys.values().next().value;
              if (first) this.seenToolCallKeys.delete(first);
            }
            return true;
          });
          if (uniqueCalls.length > 0 && this.callbacks.onToolCalls) {
            this.setState("PROCESSING");
            this.armProcessingWatchdog(20000);
            this.callbacks.onStatusChange(`Running ${uniqueCalls.map((c) => c.name).join(", ")}...`);
            void this.callbacks
              .onToolCalls(uniqueCalls)
              .then((responses) => {
                if (!this.closed && this.ws && this.ws.readyState === WebSocket.OPEN) {
                  this.ws.send(JSON.stringify({ type: "tool_response", responses }));
                  this.armProcessingWatchdog(14000);
                }
              })
              .catch((err) => {
                if (!this.closed && this.ws && this.ws.readyState === WebSocket.OPEN) {
                  const errMsg = err instanceof Error ? err.message : "Tool execution error";
                  this.ws.send(
                    JSON.stringify({
                      type: "tool_response",
                      responses: uniqueCalls.map((c) => ({
                        id: c.id,
                        name: c.name,
                        response: { ok: false, error: errMsg },
                      })),
                    })
                  );
                  this.armProcessingWatchdog(12000);
                }
              });
          }
        } else if (msg.type === "interrupted") {
          this.clearProcessingWatchdog();
          this.clearOutputIdleTimer();
          this.lastOutputTranscript = "";
          this.interruptPlayback();
          this.callbacks.onStatusChange(this.micEnabled ? "Interrupted · Listening" : "Microphone Muted");
        } else if (msg.type === "turnComplete") {
          this.clearProcessingWatchdog();
          this.lastInputTranscript = "";
          this.lastOutputTranscript = "";
          if (this.activeSources.size === 0) {
            this.clearOutputIdleTimer();
            this.applyMicTrackPause(false);
            this.callbacks.onSpeakingChange(false);
            this.setState(this.micEnabled ? "LISTENING" : "MUTED");
            this.callbacks.onStatusChange(
              this.micEnabled ? "Gemini Live · Listening" : "Microphone Muted"
            );
          }
        } else if (msg.type === "error") {
          receivedError = true;
          const errText = String(msg.error || "Live session error");
          const fatal =
            msg.recoverable === false ||
            /API_KEY|not configured|permission|INVALID_ARGUMENT|NOT_FOUND/i.test(errText);
          if (fatal) {
            this.manualDisconnect = true;
            this.setState("ERROR");
            this.callbacks.onError(errText, true);
          } else {
            this.callbacks.onError(errText, false);
          }
        } else if (msg.type === "upstream_closed") {
          if (typeof msg.handle === "string" && msg.handle) {
            this.resumptionHandle = msg.handle;
          }
          // Will be handled cleanly by ws.onclose reconnect loop
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onerror = () => {
      receivedError = true;
    };

    ws.onclose = (ev) => {
      if (seq !== this.connectSeq) return;
      this.clearTimers();
      this.cleanupAudioOnly();
      if (this.manualDisconnect || this.closed) {
        releaseMic("live_voice");
        this.setState("ENDED");
        return;
      }

      // Do not spin-reconnect on explicit protocol/config errors (1007/1008)
      const nonRetryableClose = ev?.code === 1007 || ev?.code === 1008;
      if (!nonRetryableClose && this.lastOptions && this.reconnectAttempt < MAX_RECONNECT_ATTEMPTS) {
        this.reconnectAttempt += 1;
        const delayMs = this.resumptionHandle
          ? Math.min(4000, 500 * this.reconnectAttempt)
          : Math.min(8000, 900 * Math.pow(1.8, this.reconnectAttempt - 1));
        this.setState("RECONNECTING");
        this.callbacks.onStatusChange(
          this.resumptionHandle
            ? `Resuming session (${this.reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS})...`
            : `Connection dropped · Reconnecting (${this.reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS})...`
        );
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          if (!this.manualDisconnect && !this.closed && this.lastOptions) {
            void this.openConnection(this.lastOptions, true);
          }
        }, delayMs);
        return;
      }

      releaseMic("live_voice");
      this.setState("ERROR");
      const reason =
        ev?.reason ||
        (receivedError || !openedOnce
          ? "Live voice connection lost after retries."
          : "Voice connection closed.");
      this.callbacks.onError(reason, false);
      this.callbacks.onClose(reason);
    };
  }

  private startMicStreaming(): void {
    if (!this.inputCtx || !this.mediaStream) return;
    if (this.inputCtx.state === "suspended") {
      void this.inputCtx.resume().catch(() => {});
    }
    this.sourceNode = this.inputCtx.createMediaStreamSource(this.mediaStream);
    // 1024 samples (~64ms at 16kHz, ~21ms at 48kHz) keeps pickup snappy and turn latency low
    this.processor = this.inputCtx.createScriptProcessor(1024, 1, 1);
    this.silentGain = this.inputCtx.createGain();
    this.silentGain.gain.value = 0;

    this.processor.onaudioprocess = (ev) => {
      if (this.closed || this.manualDisconnect || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const rawSamples = ev.inputBuffer.getChannelData(0);
      const actualRate = this.inputCtx?.sampleRate || ev.inputBuffer.sampleRate || 16000;
      const samples = actualRate !== 16000 ? resampleFloat32(rawSamples, actualRate, 16000) : rawSamples;
      const isAssistantSpeaking = this.activeSources.size > 0;

      let peak = 0;
      let sumSq = 0;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        sumSq += s * s;
        const abs = Math.abs(s);
        if (abs > peak) peak = abs;
      }
      const rawRms = samples.length > 0 ? Math.sqrt(sumSq / samples.length) : 0;

      // Support natural barge-in while MAYRA speaks (echoCancellation protects against speaker feedback)
      if (isAssistantSpeaking) {
        this.emitDiagnostics(this.micEnabled ? rawRms : 0, this.micEnabled ? peak : 0);
        if (this.micEnabled && rawRms > 0.035) {
          this.bargeInFrames += 1;
          if (this.bargeInFrames >= 3) {
            this.bargeInFrames = 0;
            this.interruptPlayback();
            this.callbacks.onBargeIn?.();
            const base64 = float32ToBase64Pcm16(samples);
            this.ws.send(JSON.stringify({ type: "audio", audio: base64 }));
          }
        } else {
          this.bargeInFrames = 0;
        }
        return;
      }
      this.bargeInFrames = 0;

      const vadRes = this.vad.process(samples, 16000);
      this.emitDiagnostics(this.micEnabled ? rawRms : 0, this.micEnabled ? peak : 0);

      // Always reflect actual mic energy so users get immediate visual confirmation
      const uiLevel = this.micEnabled ? Math.min(1, rawRms * 10) : 0;
      this.callbacks.onAudioLevel(uiLevel);

      if (!this.micEnabled) return;
      // Only gate if user explicitly enabled strict noise filter AND it is dead silence/hiss
      if (this.humanVoiceOnly && !vadRes.gateOpen && rawRms < 0.012) return;

      const base64 = float32ToBase64Pcm16(samples);
      this.ws.send(JSON.stringify({ type: "audio", audio: base64 }));
    };

    this.sourceNode.connect(this.processor);
    this.processor.connect(this.silentGain);
    this.silentGain.connect(this.inputCtx.destination);
    this.applyMicTrackPause(false);
  }

  private startOutputPump(): void {
    if (this.outputRafId !== null) return;
    const pump = () => {
      if (this.closed || !this.outputAnalyser || !this.outputCtx || !this.outputFreqBuf || !this.outputTimeBuf) {
        this.outputRafId = null;
        return;
      }
      if (this.activeSources.size === 0) {
        this.outputRafId = null;
        this.callbacks.onAudioLevel(0);
        return;
      }
      this.outputAnalyser.getByteFrequencyData(this.outputFreqBuf);
      this.outputAnalyser.getByteTimeDomainData(this.outputTimeBuf);
      const visemes = computeVisemesFromFft(
        this.outputFreqBuf,
        this.outputTimeBuf,
        this.outputCtx.sampleRate,
        this.outputAnalyser.fftSize
      );
      this.callbacks.onAudioLevel(visemes.level);
      this.callbacks.onVisemeFrame?.(visemes);
      this.outputRafId = window.requestAnimationFrame(pump);
    };
    this.outputRafId = window.requestAnimationFrame(pump);
  }

  private stopOutputPump(): void {
    if (this.outputRafId !== null) {
      window.cancelAnimationFrame(this.outputRafId);
      this.outputRafId = null;
    }
  }

  private scheduleOutputAudio(base64: string): void {
    if (!this.outputCtx) return;
    if (this.outputCtx.state === "suspended") {
      void this.outputCtx.resume().catch(() => {});
    }
    const samples = base64Pcm16ToFloat32(base64);
    if (samples.length === 0) return;

    const buffer = this.outputCtx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = this.outputCtx.createBufferSource();
    source.buffer = buffer;
    const rate = this.outputHauntedActive ? 0.97 : 1.0;
    source.playbackRate.value = rate;
    if (this.outputInputNode) {
      source.connect(this.outputInputNode);
    } else if (this.outputAnalyser) {
      source.connect(this.outputAnalyser);
    } else if (this.outputGain) {
      source.connect(this.outputGain);
    } else {
      source.connect(this.outputCtx.destination);
    }

    const now = this.outputCtx.currentTime;
    if (this.nextStartTime < now) {
      this.nextStartTime = now;
    }
    const startAt = this.nextStartTime;
    this.nextStartTime = startAt + buffer.duration / rate;

    this.activeSources.add(source);
    // Keep mic track live (echoCancellation enabled) so user can naturally interrupt while MAYRA speaks
    this.applyMicTrackPause(false);
    this.startOutputPump();
    this.setState("SPEAKING");
    this.callbacks.onSpeakingChange(true);
    this.callbacks.onStatusChange(
      this.micEnabled ? "MAYRA is speaking · Speak to interrupt" : "MAYRA is speaking (Mic muted)"
    );

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && !this.closed && !this.manualDisconnect) {
        this.clearOutputIdleTimer();
        this.stopOutputPump();
        this.callbacks.onAudioLevel(0);
        this.callbacks.onSpeakingChange(false);
        this.applyMicTrackPause(false);
        this.setState(this.micEnabled ? "LISTENING" : "MUTED");
        this.callbacks.onStatusChange(
          this.micEnabled ? "Gemini Live · Listening" : "Microphone Muted"
        );
      }
    };

    // Safety fallback if a Web Audio source stalls or never fires onended
    const remainingMs = Math.max(2500, Math.round((this.nextStartTime - this.outputCtx.currentTime) * 1000) + 2500);
    this.clearOutputIdleTimer();
    this.outputIdleTimer = window.setTimeout(() => {
      this.outputIdleTimer = null;
      if (this.closed || this.manualDisconnect) return;
      if (this.activeSources.size > 0) {
        this.activeSources.clear();
      }
      this.stopOutputPump();
      this.callbacks.onAudioLevel(0);
      this.callbacks.onSpeakingChange(false);
      this.applyMicTrackPause(false);
      this.setState(this.micEnabled ? "LISTENING" : "MUTED");
      this.callbacks.onStatusChange(
        this.micEnabled ? "Gemini Live · Listening" : "Microphone Muted"
      );
    }, remainingMs);

    source.start(startAt);
  }

  public setMicEnabled(enabled: boolean): void {
    this.micEnabled = enabled;
    const isSpeaking = this.activeSources.size > 0;
    this.applyMicTrackPause(false);
    this.callbacks.onListeningChange(enabled && !isSpeaking);
    if (!enabled) {
      this.callbacks.onAudioLevel(0);
      this.setState("MUTED");
      this.callbacks.onStatusChange("Microphone Muted");
    } else if (!isSpeaking) {
      this.setState(this.isConnected() ? "LISTENING" : this.sessionState);
      this.callbacks.onStatusChange("Gemini Live · Listening");
    }
  }

  public setOutputVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.outputVolume = clamped;
    if (this.outputGain && this.outputCtx) {
      this.outputGain.gain.setValueAtTime(clamped, this.outputCtx.currentTime);
    }
  }

  public isMicEnabled(): boolean {
    return this.micEnabled;
  }

  public isConnected(): boolean {
    return Boolean(!this.closed && !this.manualDisconnect && this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  public isSpeaking(): boolean {
    return this.activeSources.size > 0;
  }

  public interruptPlayback(): void {
    this.clearOutputIdleTimer();
    this.stopOutputPump();
    for (const src of this.activeSources) {
      src.onended = null;
      try {
        src.stop();
      } catch {}
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.applyMicTrackPause(false);
    this.callbacks.onAudioLevel(0);
    this.callbacks.onSpeakingChange(false);
    if (!this.closed && !this.manualDisconnect) {
      this.setState(this.micEnabled ? "LISTENING" : "MUTED");
    }
  }

  public sendTextPrompt(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const clean = text.trim();
    if (!clean) return;
    this.recordContextTurn("user", clean);
    this.setState("PROCESSING");
    this.armProcessingWatchdog(14000);
    this.ws.send(JSON.stringify({ type: "text", text: clean }));
  }

  private stopMediaTracks(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
  }

  private cleanupSocketOnly(): void {
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onopen = null;
      old.onmessage = null;
      old.onerror = null;
      old.onclose = null;
      try {
        if (old.readyState === WebSocket.OPEN || old.readyState === WebSocket.CONNECTING) {
          old.close(1000, "client_reset");
        }
      } catch {}
    }
  }

  private cleanupAudioOnly(): void {
    this.stopOutputPump();
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {}
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    if (this.processor) {
      this.processor.onaudioprocess = null;
      try {
        this.processor.disconnect();
      } catch {}
      this.processor = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }
    if (this.silentGain) {
      try {
        this.silentGain.disconnect();
      } catch {}
      this.silentGain = null;
    }
    if (this.outputInputNode) {
      try {
        this.outputInputNode.disconnect();
      } catch {}
      this.outputInputNode = null;
    }
    this.outputHauntedActive = false;
    if (this.outputAnalyser) {
      try {
        this.outputAnalyser.disconnect();
      } catch {}
      this.outputAnalyser = null;
    }
    if (this.outputGain) {
      try {
        this.outputGain.disconnect();
      } catch {}
      this.outputGain = null;
    }
    this.stopMediaTracks();
    if (this.inputCtx) {
      void this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
    }
    this.callbacks.onListeningChange(false);
    this.callbacks.onSpeakingChange(false);
    this.callbacks.onAudioLevel(0);
  }

  /** Sends a single base64 JPEG frame (without data URL prefix) to the active Gemini Live session. */
  public sendVideoFrame(base64Jpeg: string): boolean {
    if (!base64Jpeg || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify({ video: base64Jpeg }));
      return true;
    } catch {
      return false;
    }
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    this.closed = true;
    this.connectSeq += 1;
    this.clearTimers();
    this.cleanupSocketOnly();
    this.cleanupAudioOnly();
    releaseMic("live_voice");
    this.setState("ENDED");
  }
}
