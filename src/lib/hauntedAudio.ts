// Web Audio API horror soundscape, activation sting, and real-time voice DSP for Ghost Mode

let ambientCtx: AudioContext | null = null;
let ambientMasterGain: GainNode | null = null;
let ambientOscs: Array<{ stop: () => void }> = [];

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
 * Plays a chilling horror activation sting (deep sub drop + dissonant metallic chime + wind swell).
 */
export function playHauntedActivationSting(volume = 0.88): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.1, Math.min(1.0, volume)), now);
    master.connect(ctx.destination);

    // Sub-bass terror drop (95Hz -> 31Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = "sawtooth";
    subOsc.frequency.setValueAtTime(98, now);
    subOsc.frequency.exponentialRampToValueAtTime(30, now + 1.55);
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = "lowpass";
    subFilter.frequency.setValueAtTime(260, now);
    subFilter.frequency.exponentialRampToValueAtTime(65, now + 1.55);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.5, now + 0.09);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(master);
    subOsc.start(now);
    subOsc.stop(now + 2.2);

    // Eerie dissonant tritone bell/scrape (220Hz + 311Hz)
    for (const freq of [220, 311.1, 466.2]) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + 0.05);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 2.3);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + 0.05);
      gain.gain.linearRampToValueAtTime(freq === 220 ? 0.14 : 0.08, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.6);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + 0.05);
      osc.stop(now + 2.7);
    }

    // Wind burst swept through bandpass filter
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 2.5);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(240, now);
    bp.frequency.exponentialRampToValueAtTime(1180, now + 0.8);
    bp.frequency.exponentialRampToValueAtTime(180, now + 2.2);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.32, now + 0.35);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 2.4);

    // Chilling dissonant horror screech / violin scrape (1240Hz -> 910Hz)
    const screech = ctx.createOscillator();
    screech.type = "sawtooth";
    screech.frequency.setValueAtTime(1420, now + 0.08);
    screech.frequency.exponentialRampToValueAtTime(860, now + 0.72);
    screech.frequency.exponentialRampToValueAtTime(1180, now + 1.45);
    const sBp = ctx.createBiquadFilter();
    sBp.type = "bandpass";
    sBp.Q.value = 8.5;
    sBp.frequency.value = 1280;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.0008, now + 0.08);
    sGain.gain.linearRampToValueAtTime(0.11, now + 0.24);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.75);
    screech.connect(sBp);
    sBp.connect(sGain);
    sGain.connect(master);
    screech.start(now + 0.08);
    screech.stop(now + 1.85);

    // Heavy double heartbeat terror slam ("lub-DUB")
    for (const [offset, peak] of [[0.02, 0.58], [0.28, 0.48], [0.98, 0.52], [1.24, 0.42]] as const) {
      const hb = ctx.createOscillator();
      hb.type = "sine";
      hb.frequency.setValueAtTime(64, now + offset);
      hb.frequency.exponentialRampToValueAtTime(28, now + offset + 0.19);
      const hbG = ctx.createGain();
      hbG.gain.setValueAtTime(0.001, now + offset);
      hbG.gain.linearRampToValueAtTime(peak, now + offset + 0.02);
      hbG.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
      hb.connect(hbG);
      hbG.connect(master);
      hb.start(now + offset);
      hb.stop(now + offset + 0.24);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 3100);
  } catch {
    // Autoplay blocked or AudioContext unavailable
  }
}

/**
 * Starts a subtle, chilling low-frequency horror drone + dark wind bed while Ghost Mode is ON.
 */
export function startHauntedAmbient(volume = 0.14): void {
  if (typeof window === "undefined") return;
  if (ambientCtx && ambientCtx.state !== "closed") {
    if (ambientMasterGain) {
      try {
        ambientMasterGain.gain.setTargetAtTime(
          Math.max(0, Math.min(0.35, volume)),
          ambientCtx.currentTime,
          0.35
        );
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
    master.gain.linearRampToValueAtTime(Math.max(0, Math.min(0.35, volume)), now + 1.8);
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
  // Heavy terrifying subterranean chest resonance (82Hz +11dB)
  const lowBoost = ctx.createBiquadFilter();
  lowBoost.type = "lowshelf";
  lowBoost.frequency.value = 82;
  lowBoost.gain.value = 11.0;

  // Hollow spectral mid scoop (420Hz -5.5dB) for haunting empty-crypt tone
  const midScoop = ctx.createBiquadFilter();
  midScoop.type = "peaking";
  midScoop.frequency.value = 420;
  midScoop.Q.value = 1.15;
  midScoop.gain.value = -5.5;

  // Crisp eerie whisper presence (2850Hz +4.5dB) so every word stays chillingly clear
  const eeriePresence = ctx.createBiquadFilter();
  eeriePresence.type = "peaking";
  eeriePresence.frequency.value = 2850;
  eeriePresence.Q.value = 1.0;
  eeriePresence.gain.value = 4.5;

  const highCut = ctx.createBiquadFilter();
  highCut.type = "lowpass";
  highCut.frequency.value = 6900;

  // Subtle dark analog grit (no harsh robotic clipping)
  const shaper = ctx.createWaveShaper();
  shaper.curve = createSoftSaturationCurve(9.5);
  shaper.oversample = "none";

  // Mix bus -> smooth glue compressor -> clean makeup -> soft limiter
  const mixBus = ctx.createGain();
  mixBus.gain.value = 0.90;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.knee.value = 12;
  compressor.ratio.value = 4.5;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.18;

  const makeupGain = ctx.createGain();
  makeupGain.gain.value = 1.72;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.2;
  limiter.knee.value = 4;
  limiter.ratio.value = 14;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.08;

  const dryGain = ctx.createGain();
  dryGain.gain.value = 0.96;

  // Spectral whisper shadow #1: airy ghost breath lagging right behind
  const ghostDelay1 = ctx.createDelay(0.5);
  ghostDelay1.delayTime.value = 0.044;
  const ghostHp1 = ctx.createBiquadFilter();
  ghostHp1.type = "highpass";
  ghostHp1.frequency.value = 420;
  const ghostGain1 = ctx.createGain();
  ghostGain1.gain.value = 0.30;

  // Spectral whisper shadow #2: darker lurking shadow underneath
  const ghostDelay2 = ctx.createDelay(0.5);
  ghostDelay2.delayTime.value = 0.165;
  const ghostLp2 = ctx.createBiquadFilter();
  ghostLp2.type = "lowpass";
  ghostLp2.frequency.value = 780;
  const ghostGain2 = ctx.createGain();
  ghostGain2.gain.value = 0.30;

  // Deep cavernous crypt reverb (3.2s dark decay)
  const reverb = ctx.createConvolver();
  reverb.buffer = createDarkReverbImpulse(ctx, 3.2, 2.35);
  const reverbGain = ctx.createGain();
  reverbGain.gain.value = 0.48;

  // Distant haunted hallway echo
  const echoDelay = ctx.createDelay(0.9);
  echoDelay.delayTime.value = 0.36;
  const echoFeedback = ctx.createGain();
  echoFeedback.gain.value = 0.28;
  const echoLp = ctx.createBiquadFilter();
  echoLp.type = "lowpass";
  echoLp.frequency.value = 1900;
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.26;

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
