import type { NoiseSensitivity } from "./mayraBrain";

export interface VadFrameResult {
  isSpeech: boolean;
  gateOpen: boolean;
  rms: number;
  noiseFloor: number;
  snr: number;
  vocalRatio: number;
  zcr: number;
  reason: "speech" | "hangover" | "low_rms" | "low_snr" | "hiss_noise" | "ambient_hum";
}

interface SensitivityThresholds {
  minRms: number;
  minSnr: number;
  minVocalRatio: number;
  maxZcr: number;
  attackFrames: number;
  hangoverMs: number;
}

const THRESHOLD_PRESETS: Record<NoiseSensitivity, SensitivityThresholds> = {
  strict: {
    minRms: 0.011,
    minSnr: 2.0,
    minVocalRatio: 0.25,
    maxZcr: 0.36,
    attackFrames: 1,
    hangoverMs: 950,
  },
  balanced: {
    minRms: 0.007,
    minSnr: 1.5,
    minVocalRatio: 0.18,
    maxZcr: 0.42,
    attackFrames: 1,
    hangoverMs: 1050,
  },
  sensitive: {
    minRms: 0.004,
    minSnr: 1.2,
    minVocalRatio: 0.12,
    maxZcr: 0.48,
    attackFrames: 1,
    hangoverMs: 1200,
  },
};

/**
 * Real-time DSP Human Voice Activity Detector & PC Noise Filter.
 * Distinguishes human vocal formants (~250 Hz - 3400 Hz) from steady PC fan hum,
 * broadband static hiss ("shhhh / sarr-sarr"), and isolated clicks/taps.
 */
export class HumanVoiceActivityDetector {
  private noiseFloor = 0.004;
  private consecutiveSpeechFrames = 0;
  private lastSpeechAtMs = 0;
  private sensitivity: NoiseSensitivity;

  // Lightweight 1-pole filter states for 16kHz audio
  private lpLowPrev = 0; // ~250 Hz low-pass (tracks rumble/hum)
  private lpMidPrev = 0; // ~3400 Hz low-pass (human speech upper bound)

  constructor(sensitivity: NoiseSensitivity = "sensitive") {
    this.sensitivity = sensitivity;
  }

  public setSensitivity(sensitivity: NoiseSensitivity): void {
    this.sensitivity = sensitivity;
  }

  public reset(): void {
    this.noiseFloor = 0.004;
    this.consecutiveSpeechFrames = 0;
    this.lastSpeechAtMs = 0;
    this.lpLowPrev = 0;
    this.lpMidPrev = 0;
  }

  public process(samples: Float32Array, sampleRate = 16000, nowMs = performance.now()): VadFrameResult {
    const len = samples.length;
    if (len === 0) {
      return {
        isSpeech: false,
        gateOpen: false,
        rms: 0,
        noiseFloor: this.noiseFloor,
        snr: 0,
        vocalRatio: 0,
        zcr: 0,
        reason: "low_rms",
      };
    }

    const cfg = THRESHOLD_PRESETS[this.sensitivity] || THRESHOLD_PRESETS.sensitive;

    // 1-pole smoothing coefficients
    const dt = 1 / Math.max(8000, sampleRate);
    const aLow = dt / (1 / (2 * Math.PI * 220) + dt);
    const aMid = dt / (1 / (2 * Math.PI * 3400) + dt);

    let sumTotal = 0;
    let sumVocal = 0;
    let zeroCrossings = 0;
    let prevSample = samples[0];

    for (let i = 0; i < len; i++) {
      const s = samples[i];
      sumTotal += s * s;

      if ((s >= 0 && prevSample < 0) || (s < 0 && prevSample >= 0)) {
        zeroCrossings++;
      }
      prevSample = s;

      this.lpLowPrev += aLow * (s - this.lpLowPrev);
      this.lpMidPrev += aMid * (s - this.lpMidPrev);
      const vocalBand = this.lpMidPrev - this.lpLowPrev;
      sumVocal += vocalBand * vocalBand;
    }

    const rms = Math.sqrt(sumTotal / len);
    const vocalRms = Math.sqrt(sumVocal / len);
    const vocalRatio = sumTotal > 1e-8 ? Math.min(1, sumVocal / sumTotal) : 0;
    const zcr = zeroCrossings / Math.max(1, len - 1);

    const floor = Math.max(0.0025, this.noiseFloor);
    const snr = rms / floor;

    let frameLooksLikeSpeech = false;
    let reason: VadFrameResult["reason"] = "low_rms";

    if (rms < cfg.minRms) {
      reason = "low_rms";
    } else if (zcr > cfg.maxZcr && vocalRatio < cfg.minVocalRatio + 0.08) {
      // High zero-crossing rate + low mid-band ratio = PC fan hiss / sibilant static
      reason = "hiss_noise";
    } else if (vocalRatio < cfg.minVocalRatio) {
      // Dominated by low-frequency rumble/hum or high-frequency static
      reason = "ambient_hum";
    } else if (snr < cfg.minSnr) {
      // Too close to learned ambient noise floor
      reason = "low_snr";
    } else if (vocalRms < cfg.minRms * 0.48) {
      reason = "ambient_hum";
    } else {
      frameLooksLikeSpeech = true;
      reason = "speech";
    }

    // Adaptive ambient noise floor: slowly track steady background noise, NEVER climb fast during human speech
    if (!frameLooksLikeSpeech) {
      const clampedRms = Math.min(rms, floor * 2.2);
      const rate = rms < this.noiseFloor ? 0.08 : 0.025;
      this.noiseFloor = Math.max(0.002, Math.min(0.08, this.noiseFloor * (1 - rate) + clampedRms * rate));
      this.consecutiveSpeechFrames = 0;
    } else {
      this.consecutiveSpeechFrames += 1;
    }

    if (this.consecutiveSpeechFrames >= cfg.attackFrames) {
      this.lastSpeechAtMs = nowMs;
      return {
        isSpeech: true,
        gateOpen: true,
        rms,
        noiseFloor: floor,
        snr,
        vocalRatio,
        zcr,
        reason: "speech",
      };
    }

    // Hangover window keeps gate open briefly between syllables/words so sentences aren't clipped
    const inHangover = this.lastSpeechAtMs > 0 && nowMs - this.lastSpeechAtMs <= cfg.hangoverMs;
    return {
      isSpeech: false,
      gateOpen: inHangover,
      rms,
      noiseFloor: floor,
      snr,
      vocalRatio,
      zcr,
      reason: inHangover ? "hangover" : reason,
    };
  }
}
