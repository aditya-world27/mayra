// Real Web Audio API Clap / Double-Clap Detector, Activation Modes & F.R.I.D.A.Y. Chime Synthesizer

export type ClapMode = "single" | "double";

export type ActivationMode = "clap" | "wake_word" | "manual" | "push_to_talk" | "hybrid";

export type ClapMicStatus =
  | "idle"
  | "requesting"
  | "active"
  | "denied"
  | "unavailable"
  | "disconnected"
  | "error";

export interface ClapDetectorConfig {
  enabled: boolean;
  activationMode: ActivationMode;
  mode: ClapMode;
  sensitivity: number; // 15..95 (higher = more sensitive)
  chimeEnabled: boolean;
  confirmSpeech: boolean;
  echoSuppression: boolean;
  wakeWordPhrase: string;
}

const STORAGE_KEY = "mayra_clap_config_v1";

export const DEFAULT_CLAP_CONFIG: ClapDetectorConfig = {
  enabled: false,
  activationMode: "manual",
  mode: "single",
  sensitivity: 68,
  chimeEnabled: true,
  confirmSpeech: false,
  echoSuppression: true,
  wakeWordPhrase: "Hey Mayra",
};

export const ACTIVATION_MODE_OPTIONS: Array<{
  id: ActivationMode;
  label: string;
  shortDesc: string;
}> = [
  { id: "clap", label: "Clap Mode", shortDesc: "Clap once to activate/deactivate" },
  { id: "wake_word", label: "Wake Word", shortDesc: "Say 'Hey Mayra' or 'Hey Friday'" },
  { id: "manual", label: "Manual", shortDesc: "Click button to start/stop" },
  { id: "push_to_talk", label: "Push-to-Talk", shortDesc: "Hold button while speaking" },
  { id: "hybrid", label: "Hybrid", shortDesc: "Clap, wake word, or manual" },
];

export function loadClapConfig(): ClapDetectorConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CLAP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ClapDetectorConfig>;
    const validModes: ActivationMode[] = ["clap", "wake_word", "manual", "push_to_talk", "hybrid"];
    const activationMode: ActivationMode =
      parsed.activationMode && validModes.includes(parsed.activationMode)
        ? parsed.activationMode
        : parsed.enabled
          ? "clap"
          : DEFAULT_CLAP_CONFIG.activationMode;
    return {
      enabled: Boolean(parsed.enabled) || activationMode === "clap" || activationMode === "hybrid",
      activationMode,
      mode: parsed.mode === "double" ? "double" : "single",
      sensitivity:
        typeof parsed.sensitivity === "number"
          ? Math.max(15, Math.min(95, Math.round(parsed.sensitivity)))
          : DEFAULT_CLAP_CONFIG.sensitivity,
      chimeEnabled: parsed.chimeEnabled !== false,
      confirmSpeech: Boolean(parsed.confirmSpeech),
      echoSuppression: parsed.echoSuppression !== false,
      wakeWordPhrase:
        typeof parsed.wakeWordPhrase === "string" && parsed.wakeWordPhrase.trim()
          ? parsed.wakeWordPhrase.trim().slice(0, 40)
          : DEFAULT_CLAP_CONFIG.wakeWordPhrase,
    };
  } catch {
    return DEFAULT_CLAP_CONFIG;
  }
}

export function saveClapConfig(cfg: ClapDetectorConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors
  }
}

export function isClapModeActive(cfg: ClapDetectorConfig): boolean {
  return cfg.enabled || cfg.activationMode === "clap" || cfg.activationMode === "hybrid";
}

export function isWakeModeActive(cfg: ClapDetectorConfig): boolean {
  return cfg.activationMode === "wake_word" || cfg.activationMode === "hybrid";
}

export function getMicStatusMeta(status: ClapMicStatus): { label: string; colorClass: string } {
  switch (status) {
    case "active":
      return { label: "Mic Active", colorClass: "bg-emerald-600 text-white border-emerald-500" };
    case "requesting":
      return { label: "Requesting Mic...", colorClass: "bg-sky-600 text-white border-sky-500" };
    case "denied":
      return { label: "Permission Denied", colorClass: "bg-rose-600 text-white border-rose-500" };
    case "unavailable":
      return { label: "No Mic Found", colorClass: "bg-amber-500 text-slate-950 border-amber-400" };
    case "disconnected":
      return { label: "Mic Disconnected", colorClass: "bg-amber-500 text-slate-950 border-amber-400" };
    case "error":
      return { label: "Mic Error", colorClass: "bg-rose-600 text-white border-rose-500" };
    default:
      return { label: "Mic Idle", colorClass: "mayra-panel border" };
  }
}

export interface ClapFrameMetrics {
  peak: number;
  rms: number;
  crestFactor: number;
  highBandRatio: number;
  isSharpClap: boolean;
}

/**
 * Pure clap transient evaluator tuned for real laptop/Linux mics (PipeWire/PulseAudio).
 * Uses RMS energy, clamped adaptive baseline ratio, crest factor, and palm-slap band (450-6500Hz).
 */
export function evaluateClapFrame(input: {
  peak: number;
  rms: number;
  baselineEnergy: number;
  highBandRatio: number;
  sensitivity: number;
  suppressed?: boolean;
}): ClapFrameMetrics {
  const { peak, rms, baselineEnergy, highBandRatio, sensitivity, suppressed } = input;
  const crestFactor = rms > 0.0001 ? peak / rms : 0;

  if (suppressed) {
    return { peak, rms, crestFactor, highBandRatio, isSharpClap: false };
  }

  // Calibrated for real laptop mics: 15 => strict (0.31), 68 => effortless clap (0.14), 95 => ultra (0.06)
  const norm = Math.max(0, Math.min(1, sensitivity / 100));
  const minPeak = Math.max(0.055, 0.36 - norm * 0.32);
  const ratioNeeded = Math.max(1.45, 2.8 - norm * 1.4);
  const minCrest = Math.max(1.35, 2.1 - norm * 0.78);
  const minHighRatio = Math.max(0.08, 0.22 - norm * 0.14);

  const clampedBase = Math.min(0.06, Math.max(0.008, baselineEnergy));
  const isSharpClap =
    peak >= minPeak &&
    rms > Math.max(0.009, clampedBase * ratioNeeded) &&
    crestFactor >= minCrest &&
    highBandRatio >= minHighRatio;

  return { peak, rms, crestFactor, highBandRatio, isSharpClap };
}

export function playFridayChime(kind: "activate" | "standby" | "confirm" = "activate") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const notes =
      kind === "activate"
        ? [523.25, 659.25, 880] // C5 -> E5 -> A5 futuristic wake chord
        : kind === "standby"
          ? [659.25, 493.88, 392] // E5 -> B4 -> G4 descending standby
          : [783.99, 1046.5]; // G5 -> C6 quick confirm

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.26);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 650);
  } catch {
    // Autoplay or audio context unavailable
  }
}

export interface ClapDetectorHandle {
  stop: () => void;
  updateConfig: (cfg: ClapDetectorConfig) => void;
}

// Track active hardware stream globally so rapid toggles can never create duplicate mic streams
let activeStreamRef: MediaStream | null = null;
let startGeneration = 0;

function releaseGlobalStream() {
  if (activeStreamRef) {
    try {
      activeStreamRef.getTracks().forEach((t) => t.stop());
    } catch {
      // Ignore
    }
    activeStreamRef = null;
  }
}

export async function startBrowserClapDetector(params: {
  config: ClapDetectorConfig;
  onClapTrigger: (metrics: ClapFrameMetrics) => void;
  onLevel?: (level: number) => void;
  onStatus?: (status: ClapMicStatus) => void;
  onError?: (msg: string) => void;
  shouldIgnoreAudio?: () => boolean;
}): Promise<ClapDetectorHandle | null> {
  const myGen = ++startGeneration;
  releaseGlobalStream();

  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    params.onStatus?.("unavailable");
    params.onError?.("Microphone API is unavailable in this browser. Try Chrome, Edge, or Chromium on HTTPS/localhost.");
    return null;
  }

  params.onStatus?.("requesting");

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
  } catch (err: unknown) {
    if (myGen !== startGeneration) return null;
    const errName = err instanceof Error ? err.name : "";
    if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
      params.onStatus?.("denied");
      params.onError?.(
        "Microphone permission denied. Click the lock/mic icon in your browser address bar, set Microphone to Allow, then click Retry."
      );
    } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
      params.onStatus?.("unavailable");
      params.onError?.("No microphone device found. Connect a mic or headset and try again.");
    } else if (errName === "NotReadableError" || errName === "TrackStartError") {
      params.onStatus?.("error");
      params.onError?.("Microphone is busy in another app. Close other mic apps and retry.");
    } else {
      params.onStatus?.("error");
      params.onError?.("Could not start microphone for Clap detection. Check browser audio permissions.");
    }
    return null;
  }

  // If another start/stop happened while waiting for permission prompt, discard cleanly
  if (myGen !== startGeneration) {
    stream.getTracks().forEach((t) => t.stop());
    return null;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    stream.getTracks().forEach((t) => t.stop());
    params.onStatus?.("error");
    params.onError?.("Web Audio API is unavailable in this browser.");
    return null;
  }

  activeStreamRef = stream;
  const ctx = new AudioCtx();
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.08;
  source.connect(analyser);

  const timeData = new Uint8Array(analyser.fftSize);
  const freqData = new Uint8Array(analyser.frequencyBinCount);
  const sampleRate = ctx.sampleRate || 48000;
  const hzPerBin = sampleRate / analyser.fftSize;
  const highStartBin = Math.max(1, Math.floor(450 / hzPerBin));
  const highEndBin = Math.min(freqData.length - 1, Math.ceil(6500 / hzPerBin));

  let cfg = { ...params.config };
  let stopped = false;
  let timerId = 0;

  let baselineEnergy = 0.015;
  let lastSpikeAt = 0;
  let firstClapAt = 0;
  let lastTriggerAt = 0;
  let lastLevelEmit = 0;
  let suppressedUntil = 0;

  const handleTrackEnded = () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(timerId);
    params.onLevel?.(0);
    params.onStatus?.("disconnected");
    params.onError?.("Microphone was disconnected. Reconnect your mic and turn Clap Mode back ON.");
    releaseGlobalStream();
    void ctx.close().catch(() => {});
  };

  stream.getAudioTracks().forEach((t) => {
    t.addEventListener("ended", handleTrackEnded);
  });

  params.onStatus?.("active");

  const loop = () => {
    if (stopped) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
      return;
    }
    analyser.getByteTimeDomainData(timeData);
    analyser.getByteFrequencyData(freqData);

    let peak = 0;
    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      const sample = (timeData[i] - 128) / 128;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / timeData.length);

    let totalSpec = 0;
    let highSpec = 0;
    for (let i = 1; i < freqData.length; i++) {
      const v = freqData[i];
      totalSpec += v;
      if (i >= highStartBin && i <= highEndBin) {
        highSpec += v;
      }
    }
    const highBandRatio = totalSpec > 0 ? highSpec / totalSpec : 0;

    const now = performance.now();
    if (params.onLevel && now - lastLevelEmit > 60) {
      lastLevelEmit = now;
      params.onLevel(Math.min(1, peak * 1.45));
    }

    const assistantSpeaking = cfg.echoSuppression && Boolean(params.shouldIgnoreAudio?.());
    if (assistantSpeaking) {
      suppressedUntil = now + 450; // Prevent echo/tail of assistant voice from triggering
    }
    const isSuppressed = now < suppressedUntil;

    const metrics = evaluateClapFrame({
      peak,
      rms,
      baselineEnergy,
      highBandRatio,
      sensitivity: cfg.sensitivity,
      suppressed: isSuppressed,
    });

    // Slowly track ambient room noise floor when not clapping or speaking (clamped so loud rooms never lock out claps)
    if (!metrics.isSharpClap && !assistantSpeaking) {
      baselineEnergy = Math.min(0.06, baselineEnergy * 0.96 + Math.max(0.008, rms) * 0.04);
    }

    if (metrics.isSharpClap && now - lastSpikeAt > 160 && now - lastTriggerAt > 950) {
      lastSpikeAt = now;
      if (cfg.mode === "single") {
        lastTriggerAt = now;
        firstClapAt = 0;
        params.onClapTrigger(metrics);
      } else {
        if (firstClapAt > 0 && now - firstClapAt >= 150 && now - firstClapAt <= 950) {
          lastTriggerAt = now;
          firstClapAt = 0;
          params.onClapTrigger(metrics);
        } else {
          firstClapAt = now;
        }
      }
    }

    if (firstClapAt > 0 && now - firstClapAt > 1050) {
      firstClapAt = 0;
    }
  };

  // Run at ~80Hz (12ms) so short 10-20ms hand-clap impulse peaks are never skipped between frames
  timerId = window.setInterval(loop, 12);

  return {
    updateConfig(next) {
      cfg = { ...next };
    },
    stop() {
      stopped = true;
      startGeneration += 1;
      window.clearInterval(timerId);
      params.onLevel?.(0);
      stream.getAudioTracks().forEach((t) => {
        t.removeEventListener("ended", handleTrackEnded);
      });
      try {
        source.disconnect();
      } catch {}
      stream.getTracks().forEach((t) => t.stop());
      if (activeStreamRef === stream) {
        activeStreamRef = null;
      }
      void ctx.close().catch(() => {});
      params.onStatus?.("idle");
    },
  };
}
