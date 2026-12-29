export interface VisemeWeights {
  /** Normalized overall speech amplitude 0..1 */
  level: number;
  /** Open jaw vowel ("ah") 0..1 */
  aa: number;
  /** Tight high front vowel ("ee"/"ih") 0..1 */
  ih: number;
  /** Rounded lip protrusion ("oo"/"ou") 0..1 */
  ou: number;
  /** Mid-open smile vowel ("eh"/"ee") 0..1 */
  ee: number;
  /** Mid-back rounded vowel ("oh") 0..1 */
  oh: number;
  /** Active timestamp in ms (performance.now()) */
  updatedAt: number;
}

export const EMPTY_VISEME_WEIGHTS: VisemeWeights = {
  level: 0,
  aa: 0,
  ih: 0,
  ou: 0,
  ee: 0,
  oh: 0,
  updatedAt: 0,
};

/**
 * Shared zero-allocation telemetry ref object passed to Three.js VRM animation loops.
 * Mutated in-place at 60Hz by Web Audio AnalyserNode pumps so VRM lip-sync stays synced
 * without triggering React re-renders on every animation frame.
 */
export class LiveAudioTelemetry {
  public current: VisemeWeights = { ...EMPTY_VISEME_WEIGHTS };
  public isSpeakingAudio = false;

  public reset(): void {
    this.isSpeakingAudio = false;
    this.current.level = 0;
    this.current.aa = 0;
    this.current.ih = 0;
    this.current.ou = 0;
    this.current.ee = 0;
    this.current.oh = 0;
    this.current.updatedAt = performance.now();
  }

  public updateFromVisemes(v: VisemeWeights, speaking = true): void {
    this.isSpeakingAudio = speaking && v.level > 0.015;
    this.current.level = v.level;
    this.current.aa = v.aa;
    this.current.ih = v.ih;
    this.current.ou = v.ou;
    this.current.ee = v.ee;
    this.current.oh = v.oh;
    this.current.updatedAt = v.updatedAt;
  }
}

function clamp01(val: number): number {
  return val < 0 ? 0 : val > 1 ? 1 : val;
}

/**
 * Derives real vowel formant weights (aa/ih/ou/ee/oh) + RMS amplitude directly from
 * live Web Audio API FFT spectrum & time-domain PCM samples. Zero randomness.
 */
export function computeVisemesFromFft(
  freqBytes: Uint8Array,
  timeBytes: Uint8Array,
  sampleRate: number,
  fftSize: number
): VisemeWeights {
  let sumSq = 0;
  for (let i = 0; i < timeBytes.length; i++) {
    const sample = (timeBytes[i] - 128) / 128;
    sumSq += sample * sample;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, timeBytes.length));
  const level = clamp01((rms - 0.012) * 4.5);

  if (level <= 0.01) {
    return {
      level: 0,
      aa: 0,
      ih: 0,
      ou: 0,
      ee: 0,
      oh: 0,
      updatedAt: performance.now(),
    };
  }

  const binHz = sampleRate / Math.max(64, fftSize);
  const bandAvg = (minHz: number, maxHz: number): number => {
    const start = Math.max(1, Math.floor(minHz / binHz));
    const end = Math.min(freqBytes.length - 1, Math.ceil(maxHz / binHz));
    if (end < start) return 0;
    let total = 0;
    for (let i = start; i <= end; i++) {
      total += freqBytes[i];
    }
    return total / ((end - start + 1) * 255);
  };

  // Speech vowel formant energy bands:
  // Low fundamental + low F1 (180-480 Hz) -> rounded 'ou' / 'oh'
  // Mid F1 (500-1050 Hz) -> open 'aa' / 'oh'
  // F2 lower-mid (1050-1900 Hz) -> 'ee'
  // High F2/F3 & sibilance (1900-4400 Hz) -> 'ih' / 'ee'
  const bLow = bandAvg(180, 480);
  const bF1 = bandAvg(500, 1050);
  const bF2Mid = bandAvg(1050, 1900);
  const bHigh = bandAvg(1900, 4400);

  const totalEnergy = Math.max(0.001, bLow + bF1 + bF2Mid + bHigh);
  const rLow = bLow / totalEnergy;
  const rF1 = bF1 / totalEnergy;
  const rMid = bF2Mid / totalEnergy;
  const rHigh = bHigh / totalEnergy;

  const aa = clamp01(level * (0.45 + rF1 * 1.65) * (1 - rLow * 0.35));
  const oh = clamp01(level * (rLow * 0.95 + rF1 * 0.9) * 1.15);
  const ou = clamp01(level * (rLow * 1.85 - rHigh * 0.4));
  const ee = clamp01(level * (rMid * 1.35 + rHigh * 0.65));
  const ih = clamp01(level * (rHigh * 1.7 + rMid * 0.35));

  return {
    level,
    aa,
    ih,
    ou,
    ee,
    oh,
    updatedAt: performance.now(),
  };
}

/**
 * Deterministic phoneme-to-viseme mapper strictly for browser SpeechSynthesisUtterance
 * `onboundary` events when browser synthesis doesn't expose a Web Audio node.
 */
export function estimateVisemeFromTextWindow(
  text: string,
  charIndex: number,
  volumeGain = 1
): VisemeWeights {
  const safeVol = clamp01(volumeGain);
  if (!text || safeVol <= 0.01) {
    return { ...EMPTY_VISEME_WEIGHTS, updatedAt: performance.now() };
  }
  const slice = text.slice(charIndex, charIndex + 3).toLowerCase();
  const ch = slice[0] || "a";

  let aa = 0.25;
  let ih = 0.1;
  let ou = 0.08;
  let ee = 0.12;
  let oh = 0.12;

  if (/[aàáâãäāअआा]/i.test(ch)) {
    aa = 0.85;
    oh = 0.2;
  } else if (/[oóôõöōओऔो]/i.test(ch)) {
    oh = 0.82;
    ou = 0.38;
    aa = 0.22;
  } else if (/[uùúûüūउऊुू]/i.test(ch)) {
    ou = 0.84;
    oh = 0.28;
  } else if (/[eèéêëēएऐेै]/i.test(ch)) {
    ee = 0.78;
    aa = 0.35;
  } else if (/[iìíîïīइईिी]/i.test(ch)) {
    ih = 0.8;
    ee = 0.35;
  } else if (/[mbpमबपभफ]/i.test(ch)) {
    // Bilabial closure
    aa = 0.04;
    ih = 0.06;
    ou = 0.12;
    ee = 0.04;
    oh = 0.04;
  } else if (/[.,!?;:\s]/.test(ch)) {
    aa = 0.05;
    ih = 0.05;
    ou = 0.05;
    ee = 0.05;
    oh = 0.05;
  }

  const level = clamp01(Math.max(aa, ih, ou, ee, oh) * 0.78 * safeVol);
  return {
    level,
    aa: aa * safeVol,
    ih: ih * safeVol,
    ou: ou * safeVol,
    ee: ee * safeVol,
    oh: oh * safeVol,
    updatedAt: performance.now(),
  };
}
