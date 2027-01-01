// Web Audio API horror soundscape, activation sting, and real-time voice DSP for Ghost Mode
import { hunterCinematicEngine } from "./hunterCinematicEngine";

let ambientCtx: AudioContext | null = null;
let ambientMasterGain: GainNode | null = null;
let ambientOscs: Array<{ stop: () => void }> = [];
let hunterVolumeLimit = 0.5;
let hunterEffectsEnabled = true;
let hunterFxPausedForSpeech = false;
const activeHunterContexts = new Set<AudioContext>();
let hunterScareTimer: number | null = null;
let hunterSchedulerActive = false;

export function setHunterEffectsEnabled(enabled: boolean): void {
  hunterEffectsEnabled = Boolean(enabled);
  if (!hunterEffectsEnabled) {
    stopAllHunterEffects();
  }
}

export function isHunterEffectsEnabled(): boolean {
  return hunterEffectsEnabled;
}

export function setHunterFxPausedForSpeech(paused: boolean): void {
  hunterFxPausedForSpeech = Boolean(paused);
  hunterCinematicEngine.setDuckForSpeech(hunterFxPausedForSpeech);
  if (ambientCtx && ambientMasterGain && ambientCtx.state !== "closed") {
    try {
      // Gently duck ambient drone underneath active speech so words stay crystal clear
      const target = hunterFxPausedForSpeech
        ? Math.min(0.04, 0.03 * hunterVolumeLimit)
        : Math.min(0.14, 0.08 * hunterVolumeLimit);
      ambientMasterGain.gain.setTargetAtTime(target, ambientCtx.currentTime, 0.18);
    } catch {}
  }
}

export function isHunterFxPausedForSpeech(): boolean {
  return hunterFxPausedForSpeech;
}

export function getHunterSchedulerState(): {
  active: boolean;
  effectsEnabled: boolean;
  pausedForSpeech: boolean;
  activeContextCount: number;
  hasAmbientContext: boolean;
  hasTimer: boolean;
} {
  return {
    active: hunterSchedulerActive,
    effectsEnabled: hunterEffectsEnabled,
    pausedForSpeech: hunterFxPausedForSpeech,
    activeContextCount: activeHunterContexts.size,
    hasAmbientContext: Boolean(ambientCtx),
    hasTimer: hunterScareTimer !== null,
  };
}

export function setHunterVolumeLimit(limit: number): void {
  hunterVolumeLimit = Math.max(0.05, Math.min(1.0, Number.isFinite(limit) ? limit : 0.5));
  if (ambientCtx && ambientMasterGain && ambientCtx.state !== "closed") {
    try {
      const target = hunterFxPausedForSpeech
        ? Math.min(0.04, 0.03 * hunterVolumeLimit)
        : Math.min(0.14, 0.08 * hunterVolumeLimit);
      ambientMasterGain.gain.setTargetAtTime(target, ambientCtx.currentTime, 0.18);
    } catch {}
  }
}

function createTrackedHunterContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    activeHunterContexts.add(ctx);
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

function closeTrackedHunterContext(ctx: AudioContext, delayMs: number): void {
  window.setTimeout(() => {
    activeHunterContexts.delete(ctx);
    try {
      if (ctx.state !== "closed") void ctx.close().catch(() => {});
    } catch {}
  }, delayMs);
}

function createDarkReverbImpulse(ctx: AudioContext, durationSec = 3.1, decay = 2.8): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = Math.random() * 2 - 1;
      // Darken tail smoothly like a cavernous stone hallway
      lp = lp * 0.72 + white * 0.28;
      channelData[i] = lp * Math.pow(1 - t, decay);
    }
  }
  return impulse;
}

function createSoftSaturationCurve(amount = 22): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    // Brown-ish wind rumble
    last = (last + 0.03 * white) / 1.03;
    data[i] = last * 3.2;
  }
  return buf;
}

/**
 * Plays a restrained cinematic activation swell (warm sub drop + distant bell + soft air swell).
 * Never screeches or blasts suddenly; respects hunterEffectsEnabled and hunterVolumeLimit.
 */
export function playHauntedActivationSting(volume = 0.42): void {
  if (typeof window === "undefined" || !hunterEffectsEnabled) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    activeHunterContexts.add(ctx);
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const master = ctx.createGain();
    const safeVol = Math.max(0.04, Math.min(0.45, volume * hunterVolumeLimit));
    master.gain.setValueAtTime(safeVol, now);
    master.connect(ctx.destination);

    // Smooth cinematic sub drop (82Hz -> 34Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(82, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 1.8);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.42, now + 0.18);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    subOsc.connect(subGain);
    subGain.connect(master);
    subOsc.start(now);
    subOsc.stop(now + 2.5);

    // Distant low minor harmonic chime
    for (const [freq, level] of [[196, 0.08], [233.1, 0.05]] as const) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 2.6);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + 0.08);
      gain.gain.linearRampToValueAtTime(level, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.7);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + 0.08);
      osc.stop(now + 2.8);
    }

    // Soft filtered air swell
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 2.5);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.8;
    bp.frequency.setValueAtTime(180, now);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.9);
    bp.frequency.exponentialRampToValueAtTime(160, now + 2.4);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.18, now + 0.45);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 2.5);

    closeTrackedHunterContext(ctx, 3100);
  } catch {
    // Autoplay blocked or AudioContext unavailable
  }
}

/**
 * Starts a subtle, chilling low-frequency horror drone + dark wind bed while Hunter Mode is ON.
 */
export function startHauntedAmbient(volume = 0.08): void {
  if (typeof window === "undefined" || !hunterEffectsEnabled) return;
  const targetVol = hunterFxPausedForSpeech
    ? Math.max(0, Math.min(0.04, volume * 0.4))
    : Math.max(0, Math.min(0.16, volume));
  if (ambientCtx && ambientCtx.state !== "closed") {
    if (ambientMasterGain) {
      try {
        ambientMasterGain.gain.setTargetAtTime(targetVol, ambientCtx.currentTime, 0.35);
      } catch {}
    }
    if (ambientCtx.state === "suspended") {
      void ambientCtx.resume().catch(() => {});
    }
    return;
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(targetVol, now + 2.0);
    master.connect(ctx.destination);

    // Lightweight deep sub-bass dread sine (zero harsh sawtooth CPU overhead)
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 115;
    lp.connect(master);

    const oscs: Array<{ stop: () => void }> = [];
    const subOsc = ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.value = 44;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    subOsc.connect(subGain);
    subGain.connect(lp);
    subOsc.start(now);
    oscs.push(subOsc);

    // Looping eerie hallway wind
    const wind = ctx.createBufferSource();
    wind.buffer = createNoiseBuffer(ctx, 5);
    wind.loop = true;
    const windBp = ctx.createBiquadFilter();
    windBp.type = "bandpass";
    windBp.frequency.value = 280;
    windBp.Q.value = 2.1;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.24;
    wind.connect(windBp);
    windBp.connect(windGain);
    windGain.connect(master);
    wind.start(now);
    oscs.push(wind);

    // Subtle slow ominous heartbeat LFO pulsing the sub-drone (approx 52 BPM dread)
    const hbLfo = ctx.createOscillator();
    hbLfo.type = "sine";
    hbLfo.frequency.value = 0.88;
    const hbDepth = ctx.createGain();
    hbDepth.gain.value = 0.24;
    hbLfo.connect(hbDepth);
    hbDepth.connect(subGain.gain);
    hbLfo.start(now);
    oscs.push(hbLfo);

    ambientCtx = ctx;
    ambientMasterGain = master;
    ambientOscs = oscs;
  } catch {
    ambientCtx = null;
  }
}

export function stopHauntedAmbient(): void {
  const ctx = ambientCtx;
  const master = ambientMasterGain;
  const oscs = ambientOscs;
  ambientCtx = null;
  ambientMasterGain = null;
  ambientOscs = [];
  if (!ctx) return;
  try {
    if (master) {
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    }
    window.setTimeout(() => {
      for (const osc of oscs) {
        try {
          osc.stop();
        } catch {}
      }
      void ctx.close().catch(() => {});
    }, 650);
  } catch {
    void ctx.close().catch(() => {});
  }
}

/**
 * Adds a real-time dark ghost DSP chain to an HTMLAudioElement AudioContext source:
 * - Low chest rumble boost (115Hz) + eerie ghostly presence (2.1kHz)
 * - Soft horror saturation for gritty whisper texture
 * - Haunting modulated slapback ghost double (pitch-warped whisper shadow)
 * - Dark cavernous hall ConvolverNode reverb (3.1s decay)
 */
export function attachHauntedVoiceDsp(
  ctx: AudioContext,
  source: AudioNode,
  destination: AudioNode
): void {
  // Clean warm chest resonance (105Hz +3.8dB — deep cinematic warmth without muddiness)
  const lowBoost = ctx.createBiquadFilter();
  lowBoost.type = "lowshelf";
  lowBoost.frequency.value = 105;
  lowBoost.gain.value = 3.8;

  // Gentle hollow scoop (380Hz -1.8dB) keeps Hindi/English vocals natural
  const midScoop = ctx.createBiquadFilter();
  midScoop.type = "peaking";
  midScoop.frequency.value = 380;
  midScoop.Q.value = 1.0;
  midScoop.gain.value = -1.8;

  // Crisp speech articulation boost (2600Hz +2.8dB) so every word stays clear
  const eeriePresence = ctx.createBiquadFilter();
  eeriePresence.type = "peaking";
  eeriePresence.frequency.value = 2600;
  eeriePresence.Q.value = 0.9;
  eeriePresence.gain.value = 2.8;

  const highCut = ctx.createBiquadFilter();
  highCut.type = "lowpass";
  highCut.frequency.value = 7800;

  // Ultra-light warmth only (zero clipping or robotic harshness)
  const shaper = ctx.createWaveShaper();
  shaper.curve = createSoftSaturationCurve(1.4);
  shaper.oversample = "none";

  // Balanced mix bus -> gentle glue compressor -> safe makeup -> soft limiter
  const mixBus = ctx.createGain();
  mixBus.gain.value = 0.95;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 14;
  compressor.ratio.value = 2.6;
  compressor.attack.value = 0.012;
  compressor.release.value = 0.18;

  const makeupGain = ctx.createGain();
  makeupGain.gain.value = 1.08;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2.0;
  limiter.knee.value = 4;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.08;

  const dryGain = ctx.createGain();
  dryGain.gain.value = 1.0;

  // Very subtle atmospheric reflection (keeps voice single and natural, not robotic/doubled)
  const ghostDelay1 = ctx.createDelay(0.5);
  ghostDelay1.delayTime.value = 0.048;
  const ghostHp1 = ctx.createBiquadFilter();
  ghostHp1.type = "highpass";
  ghostHp1.frequency.value = 580;
  const ghostGain1 = ctx.createGain();
  ghostGain1.gain.value = 0.06;

  // Faint low room body reflection
  const ghostDelay2 = ctx.createDelay(0.5);
  ghostDelay2.delayTime.value = 0.16;
  const ghostLp2 = ctx.createBiquadFilter();
  ghostLp2.type = "lowpass";
  ghostLp2.frequency.value = 540;
  const ghostGain2 = ctx.createGain();
  ghostGain2.gain.value = 0.05;

  // Subtle dark hall reverb (1.9s decay, cinematic space without washing out syllables)
  const reverb = ctx.createConvolver();
  reverb.buffer = createDarkReverbImpulse(ctx, 1.9, 2.8);
  const reverbGain = ctx.createGain();
  reverbGain.gain.value = 0.15;

  // Very gentle distant tail echo
  const echoDelay = ctx.createDelay(0.9);
  echoDelay.delayTime.value = 0.36;
  const echoFeedback = ctx.createGain();
  echoFeedback.gain.value = 0.1;
  const echoLp = ctx.createBiquadFilter();
  echoLp.type = "lowpass";
  echoLp.frequency.value = 1800;
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.06;

  // Main voice shaping chain
  source.connect(lowBoost);
  lowBoost.connect(midScoop);
  midScoop.connect(eeriePresence);
  eeriePresence.connect(highCut);
  highCut.connect(shaper);

  // Dry core voice
  shaper.connect(dryGain);
  dryGain.connect(mixBus);

  // Organic whisper shadows
  shaper.connect(ghostDelay1);
  ghostDelay1.connect(ghostHp1);
  ghostHp1.connect(ghostGain1);
  ghostGain1.connect(mixBus);

  shaper.connect(ghostDelay2);
  ghostDelay2.connect(ghostLp2);
  ghostLp2.connect(ghostGain2);
  ghostGain2.connect(mixBus);

  // Crypt reverb
  shaper.connect(reverb);
  reverb.connect(reverbGain);
  reverbGain.connect(mixBus);

  // Hallway echo
  shaper.connect(echoDelay);
  echoDelay.connect(echoLp);
  echoLp.connect(echoFeedback);
  echoFeedback.connect(echoDelay);
  echoLp.connect(echoOut);
  echoOut.connect(mixBus);

  // Smooth compression + clean makeup + limiter into destination
  mixBus.connect(compressor);
  compressor.connect(makeupGain);
  makeupGain.connect(limiter);
  limiter.connect(destination);
}

/**
 * Cleans punctuation, ellipses, emojis, and stage directions so voice engines NEVER speak "dot dot".
 */
export function spookifySpeechText(raw: string): string {
  return raw
    .replace(/\b(?:dot[\s-]*)+dot\b/gi, " ")
    .replace(/\.{2,}|…+|(?:\.\s+)+\.?/g, ", ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*(?:whisper|laugh|sigh|creepy|pause|echo)[^)]*\)/gi, " ")
    .replace(/\*[^*]+\*/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, "")
    .replace(/[*#`_~>]+/g, " ")
    .replace(/[,;:\s]*,[,;:\s]*/g, ", ")
    .replace(/,\s*\./g, ".")
    .replace(/^[,\s.]+|[,\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Original synthesized creepy ghostly laughter (formant-filtered chuckles + dark hall reverb).
 * Strictly respects hunterVolumeLimit and stops immediately on stopAllHunterEffects().
 */
export function playCreepyLaughter(volume?: number): void {
  const ctx = createTrackedHunterContext();
  if (!ctx) return;
  try {
    const vol = Math.max(0.03, Math.min(1.0, (volume ?? 0.55) * hunterVolumeLimit));
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol, now);
    master.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = createDarkReverbImpulse(ctx, 2.2, 2.5);
    const revGain = ctx.createGain();
    revGain.gain.value = 0.42;
    reverb.connect(revGain);
    revGain.connect(master);

    // 5 uneven spectral chuckle pulses descending into a rasp
    const pulses = [
      { t: 0.0, d: 0.16, f: 420 },
      { t: 0.24, d: 0.17, f: 375 },
      { t: 0.50, d: 0.18, f: 325 },
      { t: 0.78, d: 0.21, f: 270 },
      { t: 1.08, d: 0.32, f: 215 },
    ];
    for (const p of pulses) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(p.f, now + p.t);
      osc.frequency.exponentialRampToValueAtTime(p.f * 0.72, now + p.t + p.d);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(p.f * 2.1, now + p.t);
      bp.Q.value = 5.5;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + p.t);
      g.gain.linearRampToValueAtTime(0.28, now + p.t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.t + p.d);

      osc.connect(bp);
      bp.connect(g);
      g.connect(master);
      g.connect(reverb);
      osc.start(now + p.t);
      osc.stop(now + p.t + p.d + 0.05);
    }

    // Breathy eerie whisper layer
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 1.7);
    const nBp = ctx.createBiquadFilter();
    nBp.type = "bandpass";
    nBp.frequency.value = 920;
    nBp.Q.value = 2.8;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.18, now + 0.15);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    noise.connect(nBp);
    nBp.connect(nGain);
    nGain.connect(reverb);
    noise.start(now);
    noise.stop(now + 1.65);

    closeTrackedHunterContext(ctx, 3400);
  } catch {
    closeTrackedHunterContext(ctx, 100);
  }
}

/**
 * Original synthesized chilling horror scream / shriek (swept vocal formants + cavernous hall reverb).
 * Strictly respects hunterVolumeLimit and closes cleanly on stopAllHunterEffects().
 */
export function playHorrorScream(volume?: number): void {
  const ctx = createTrackedHunterContext();
  if (!ctx) return;
  try {
    const vol = Math.max(0.04, Math.min(0.95, (volume ?? 0.65) * hunterVolumeLimit));
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol, now);
    master.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = createDarkReverbImpulse(ctx, 2.4, 2.2);
    const revGain = ctx.createGain();
    revGain.gain.value = 0.5;
    reverb.connect(revGain);
    revGain.connect(master);

    // Three jagged vocal formant shriek layers
    const layers = [
      { start: 620, peak: 1480, end: 490, q: 4.5, g: 0.28 },
      { start: 940, peak: 2150, end: 720, q: 5.5, g: 0.22 },
      { start: 340, peak: 760, end: 240, q: 3.0, g: 0.2 },
    ];
    for (const l of layers) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(l.start, now);
      osc.frequency.exponentialRampToValueAtTime(l.peak, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(l.peak * 0.82, now + 0.48);
      osc.frequency.exponentialRampToValueAtTime(l.end, now + 1.05);

      const vibrato = ctx.createOscillator();
      vibrato.frequency.value = 18;
      const vibG = ctx.createGain();
      vibG.gain.value = 38;
      vibrato.connect(vibG);
      vibG.connect(osc.frequency);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(l.peak * 0.9, now);
      bp.Q.value = l.q;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(l.g, now + 0.06);
      g.gain.exponentialRampToValueAtTime(l.g * 0.72, now + 0.52);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.18);

      osc.connect(bp);
      bp.connect(g);
      g.connect(master);
      g.connect(reverb);

      osc.start(now);
      vibrato.start(now);
      osc.stop(now + 1.25);
      vibrato.stop(now + 1.25);
    }

    // Harsh breathy air rush over the shriek
    const breath = ctx.createBufferSource();
    breath.buffer = createNoiseBuffer(ctx, 1.3);
    const bBp = ctx.createBiquadFilter();
    bBp.type = "bandpass";
    bBp.frequency.setValueAtTime(1650, now);
    bBp.Q.value = 1.9;
    const bG = ctx.createGain();
    bG.gain.setValueAtTime(0.001, now);
    bG.gain.linearRampToValueAtTime(0.28, now + 0.08);
    bG.gain.exponentialRampToValueAtTime(0.001, now + 1.12);
    breath.connect(bBp);
    bBp.connect(bG);
    bG.connect(reverb);
    breath.start(now);
    breath.stop(now + 1.2);

    closeTrackedHunterContext(ctx, 3600);
  } catch {
    closeTrackedHunterContext(ctx, 100);
  }
}

/**
 * Plays one of several original eerie ambient cues (horror scream, creepy laughter, slow footsteps, or dissonant music-box notes).
 */
export function playRandomEerieSound(volume?: number): void {
  const pick = Math.random();
  if (pick < 0.28) {
    playHorrorScream(volume);
    return;
  }
  if (pick < 0.58) {
    playCreepyLaughter(volume);
    return;
  }
  const ctx = createTrackedHunterContext();
  if (!ctx) return;
  try {
    const vol = Math.max(0.03, Math.min(1.0, (volume ?? 0.45) * hunterVolumeLimit));
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol, now);
    master.connect(ctx.destination);

    if (pick < 0.8) {
      // Distant slow footsteps thuds
      for (const offset of [0.0, 0.72, 1.48, 2.3]) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(76, now + offset);
        osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.18);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.42, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
        osc.connect(g);
        g.connect(master);
        osc.start(now + offset);
        osc.stop(now + offset + 0.28);
      }
      closeTrackedHunterContext(ctx, 3000);
    } else {
      // Haunted detuned music-box tritone chime
      const notes = [523.25, 493.88, 369.99, 349.23];
      notes.forEach((freq, i) => {
        const t = now + i * 0.48;
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.965, t + 1.1);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 1.35);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 1.45);
      });
      closeTrackedHunterContext(ctx, 3600);
    }
  } catch {
    closeTrackedHunterContext(ctx, 100);
  }
}

/**
 * Plays a sudden startling jumpscare sting capped by hunterVolumeLimit.
 */
export function playJumpscareSound(volume?: number): void {
  const ctx = createTrackedHunterContext();
  if (!ctx) return;
  try {
    const vol = Math.max(0.05, Math.min(1.0, (volume ?? 0.85) * hunterVolumeLimit));
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol, now);
    master.connect(ctx.destination);

    // Sub impact slam
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.85);
    const subG = ctx.createGain();
    subG.gain.setValueAtTime(0.85, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    sub.connect(subG);
    subG.connect(master);
    sub.start(now);
    sub.stop(now + 1.1);

    // Sharp dissonant metallic screech burst
    for (const f of [932, 1318, 1760]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.82);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f;
      bp.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      osc.connect(bp);
      bp.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.98);
    }

    closeTrackedHunterContext(ctx, 1400);
  } catch {
    closeTrackedHunterContext(ctx, 100);
  }
}

export type HunterIntensity = "mild" | "spooky" | "intense";
export type HunterFrequency = "rare" | "normal" | "frequent";
export type HunterEventKind = "whisper" | "laugh" | "scream" | "scare" | "footsteps";

const EERIE_WHISPER_PHRASES = [
  "Peeche mat dekhna...",
  "Main yahin khadi hoon...",
  "Kuch suna tumne?",
  "Darwaza khula reh gaya shayad...",
  "Andhere mein koi dekh raha hai...",
  "Awaaz mere paas se nahi... tumhare kamre se aa rahi hai.",
];

/**
 * Plays slow, muffled creeping footsteps echoing in a dark hall.
 */
export function playEerieFootsteps(volume?: number): void {
  const ctx = createTrackedHunterContext();
  if (!ctx) return;
  try {
    const vol = Math.max(0.05, Math.min(1.0, (volume ?? 0.55) * hunterVolumeLimit));
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol, now);
    master.connect(ctx.destination);

    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const t = now + i * (0.68 + Math.random() * 0.14);
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(86 - i * 4, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.18);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 180;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.45 + i * 0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.32);
    }
    closeTrackedHunterContext(ctx, 3600);
  } catch {
    closeTrackedHunterContext(ctx, 100);
  }
}

/**
 * Plays a subtle breathy ambient wind cue and returns an atmospheric caption line.
 * IMPORTANT: Never invokes window.speechSynthesis directly — doing so previously injected
 * an unintended robotic OS voice right on top of active Hunter Mode conversations.
 */
export function playEerieWhisper(phrase?: string, volume?: number): string {
  const line =
    phrase || EERIE_WHISPER_PHRASES[Math.floor(Math.random() * EERIE_WHISPER_PHRASES.length)];
  if (!hunterEffectsEnabled || hunterFxPausedForSpeech) {
    return line;
  }
  const ctx = createTrackedHunterContext();
  if (ctx) {
    try {
      const vol = Math.max(0.02, Math.min(0.28, (volume ?? 0.22) * hunterVolumeLimit));
      const now = ctx.currentTime;
      const bufLen = Math.floor(ctx.sampleRate * 1.4);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufLen) * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1150, now);
      bp.frequency.exponentialRampToValueAtTime(580, now + 1.35);
      bp.Q.value = 2.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.45, now + 0.32);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.38);
      noise.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      noise.start(now);
      closeTrackedHunterContext(ctx, 1700);
    } catch {
      closeTrackedHunterContext(ctx, 100);
    }
  }
  return line;
}

/**
 * Schedules restrained, optional cinematic Hunter atmosphere cues (soft wind whispers & distant footsteps)
 * respecting effectsEnabled, intensity, frequency, volume limit, and active speech pause so sound effects
 * NEVER interrupt or talk over MAYRA's voice.
 */
export function startHunterScareScheduler(opts: {
  volumeLimit: number;
  jumpscareOff: boolean;
  intensity?: HunterIntensity;
  frequency?: HunterFrequency;
  effectsEnabled?: boolean;
  onJumpscare?: () => void;
  onEvent?: (kind: HunterEventKind, phrase?: string) => void;
}): void {
  stopHunterScareSchedulerOnly();
  if (opts.effectsEnabled === false || !hunterEffectsEnabled) {
    return;
  }
  setHunterVolumeLimit(opts.volumeLimit);
  hunterSchedulerActive = true;

  const intensity: HunterIntensity = opts.intensity || "mild";
  const frequency: HunterFrequency = opts.frequency || "rare";
  const [minMs, maxMs] =
    frequency === "frequent"
      ? [24000, 40000]
      : frequency === "rare"
        ? [52000, 90000]
        : [34000, 62000];

  const fireOne = () => {
    // Never interrupt active speech or fire when effects are muted/disabled
    if (!hunterEffectsEnabled || hunterFxPausedForSpeech) return;
    const r = Math.random();
    if (intensity === "mild") {
      if (r < 0.6) {
        const line = playEerieWhisper(undefined, 0.22);
        opts.onEvent?.("whisper", line);
      } else {
        playEerieFootsteps(0.24);
        opts.onEvent?.("footsteps");
      }
      return;
    }

    if (r < 0.42) {
      const line = playEerieWhisper(undefined, 0.26);
      opts.onEvent?.("whisper", line);
    } else if (r < 0.8) {
      playEerieFootsteps(intensity === "intense" ? 0.34 : 0.26);
      opts.onEvent?.("footsteps");
    } else if (intensity === "intense" && !opts.jumpscareOff) {
      // Restrained distant laugh texture (capped softly, never loud sudden scream over chat)
      playCreepyLaughter(0.3);
      opts.onEvent?.("laugh");
    } else {
      const line = playEerieWhisper(undefined, 0.22);
      opts.onEvent?.("whisper", line);
    }
  };

  hunterScareTimer = window.setTimeout(() => {
    if (!hunterSchedulerActive) return;
    fireOne();
    const scheduleNext = () => {
      if (!hunterSchedulerActive) return;
      const waitMs = minMs + Math.floor(Math.random() * Math.max(1000, maxMs - minMs));
      hunterScareTimer = window.setTimeout(() => {
        if (!hunterSchedulerActive) return;
        fireOne();
        scheduleNext();
      }, waitMs);
    };
    scheduleNext();
  }, frequency === "frequent" ? 12000 : 20000);
}

function stopHunterScareSchedulerOnly(): void {
  hunterSchedulerActive = false;
  if (hunterScareTimer !== null) {
    window.clearTimeout(hunterScareTimer);
    hunterScareTimer = null;
  }
}

/**
 * Immediate emergency kill switch: cancels all Hunter timers, resets speech pause flag,
 * stops ambient drone, and closes every active horror AudioContext immediately.
 */
export function stopAllHunterEffects(): void {
  hunterCinematicEngine.stop();
  stopHunterScareSchedulerOnly();
  hunterFxPausedForSpeech = false;
  const ctx = ambientCtx;
  const oscs = ambientOscs;
  ambientCtx = null;
  ambientMasterGain = null;
  ambientOscs = [];
  if (ctx) {
    for (const osc of oscs) {
      try {
        osc.stop();
      } catch {}
    }
    try {
      if (ctx.state !== "closed") void ctx.close().catch(() => {});
    } catch {}
  }
  for (const hCtx of Array.from(activeHunterContexts)) {
    activeHunterContexts.delete(hCtx);
    try {
      if (hCtx.state !== "closed") void hCtx.close().catch(() => {});
    } catch {}
  }
}
