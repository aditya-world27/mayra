// Strictly isolated cinematic horror engine for MAYRA AI Hunter Mode.
// Manages non-repeating scene rotation, preloading, synchronized single-voice playback,
// ducked background ambience, smooth volume fading, and guaranteed teardown cleanup.

import {
  HUNTER_AMBIENCE_TRACKS,
  HUNTER_ROTATION_MAX_MS,
  HUNTER_ROTATION_MIN_MS,
  HUNTER_SCENES,
  HUNTER_VOICE_CLIPS,
  HUNTER_VOICE_GAP_MAX_MS,
  HUNTER_VOICE_GAP_MIN_MS,
  type HunterAmbienceAsset,
  type HunterSceneAsset,
  type HunterVoiceClipAsset,
} from "../data/hunterAssets";

export interface HunterEngineSnapshot {
  running: boolean;
  muted: boolean;
  volume: number;
  autoRotate: boolean;
  sceneIndex: number;
  previousSceneIndex: number | null;
  scene: HunterSceneAsset;
  activeVoice: HunterVoiceClipAsset | null;
  voicePlaying: boolean;
  voiceError: string | null;
  autoplayBlocked: boolean;
  ambienceTitle: string | null;
}

export type HunterEngineListener = (snap: HunterEngineSnapshot) => void;

export function randomInRangeMs(
  minMs: number,
  maxMs: number,
  rng: () => number = Math.random
): number {
  const safeMin = Math.min(minMs, maxMs);
  const safeMax = Math.max(minMs, maxMs);
  return Math.round(safeMin + rng() * (safeMax - safeMin));
}

/**
 * Picks a random scene index that NEVER repeats the current scene consecutively.
 */
export function pickNextSceneIndex(
  currentIndex: number,
  total: number,
  rng: () => number = Math.random
): number {
  if (total <= 1) return 0;
  const candidate = Math.floor(rng() * (total - 1));
  return candidate >= currentIndex ? candidate + 1 : candidate;
}

/**
 * Picks a voice clip matched to the current scene's mood (~80% preferred category,
 * ~20% wild variety) while strictly avoiding repeating the previous clip consecutively.
 */
export function pickSynchronizedVoiceIndex(
  scene: HunterSceneAsset,
  previousIndex: number,
  clips: HunterVoiceClipAsset[] = HUNTER_VOICE_CLIPS,
  rng: () => number = Math.random
): number {
  if (clips.length <= 1) return 0;
  const preferMatched = rng() < 0.82;
  const matchedIndices: number[] = [];
  const otherIndices: number[] = [];

  for (let i = 0; i < clips.length; i++) {
    if (i === previousIndex) continue;
    if (scene.preferredVoiceCategories.includes(clips[i].category)) {
      matchedIndices.push(i);
    } else {
      otherIndices.push(i);
    }
  }

  const pool =
    preferMatched && matchedIndices.length > 0
      ? matchedIndices
      : otherIndices.length > 0
        ? otherIndices
        : matchedIndices;

  if (pool.length === 0) {
    return pickNextSceneIndex(previousIndex, clips.length, rng);
  }
  return pool[Math.floor(rng() * pool.length)];
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0.5;
  return Math.max(0, Math.min(1, v));
}

function hasBrowserDom(): boolean {
  return typeof window !== "undefined" && typeof Audio !== "undefined";
}

class HunterCinematicEngine {
  private running = false;
  private muted = false;
  private volume = 0.5;
  private autoRotate = true;
  private duckForSpeech = false;

  private sceneIndex = 0;
  private previousSceneIndex: number | null = null;
  private preloadedSceneUrl: string | null = null;

  private currentVoiceIndex = -1;
  private nextVoiceIndex = -1;
  private voicePlaying = false;
  private voiceError: string | null = null;
  private autoplayBlocked = false;

  private ambienceIndex = 0;
  private ambienceTitle: string | null = null;

  private voiceAudio: HTMLAudioElement | null = null;
  private voicePreloadAudio: HTMLAudioElement | null = null;
  private ambienceAudio: HTMLAudioElement | null = null;
  private voiceCleanupListeners: Array<() => void> = [];
  private ambienceCleanupListeners: Array<() => void> = [];

  private sceneTimer: number | null = null;
  private voiceTimer: number | null = null;
  private voiceFadeTimer: number | null = null;
  private ambienceFadeTimer: number | null = null;
  private ambienceRetryTimer: number | null = null;
  private transitionTimer: number | null = null;
  private imagePreloaders = new Map<string, HTMLImageElement>();

  private listeners = new Set<HunterEngineListener>();
  private bundledBackdropResolver: (() => string | null) | null = null;
  private generation = 0;

  setBundledBackdropResolver(resolver: () => string | null): void {
    this.bundledBackdropResolver = resolver;
  }

  subscribe(listener: HunterEngineListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): HunterEngineSnapshot {
    return {
      running: this.running,
      muted: this.muted,
      volume: this.volume,
      autoRotate: this.autoRotate,
      sceneIndex: this.sceneIndex,
      previousSceneIndex: this.previousSceneIndex,
      scene: HUNTER_SCENES[this.sceneIndex] ?? HUNTER_SCENES[0],
      activeVoice:
        this.currentVoiceIndex >= 0
          ? HUNTER_VOICE_CLIPS[this.currentVoiceIndex] ?? null
          : null,
      voicePlaying: this.voicePlaying,
      voiceError: this.voiceError,
      autoplayBlocked: this.autoplayBlocked,
      ambienceTitle: this.ambienceTitle,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch {
        // Ignore isolated subscriber errors
      }
    }
  }

  private resolveSceneImageUrl(scene: HunterSceneAsset): string | null {
    if (scene.imageUrl) return scene.imageUrl;
    if (scene.bundledKey === "hunter_cinema_backdrop") {
      return this.bundledBackdropResolver?.() ?? null;
    }
    return null;
  }

  private preloadImage(scene: HunterSceneAsset): void {
    if (typeof Image === "undefined") return;
    const url = this.resolveSceneImageUrl(scene);
    if (!url || this.preloadedSceneUrl === url || this.imagePreloaders.has(url)) return;
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      this.imagePreloaders.set(url, img);
      this.preloadedSceneUrl = url;
    } catch {
      // Ignore preload errors gracefully
    }
  }

  private preloadVoiceClip(index: number): void {
    if (!hasBrowserDom()) return;
    const clip = HUNTER_VOICE_CLIPS[index];
    if (!clip) return;
    this.nextVoiceIndex = index;
    try {
      this.disposeAudio(this.voicePreloadAudio);
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = clip.audioUrl;
      audio.load();
      this.voicePreloadAudio = audio;
    } catch {
      this.voicePreloadAudio = null;
    }
  }

  private clearTimer(timer: number | null): null {
    if (timer !== null && typeof window !== "undefined") {
      window.clearTimeout(timer);
    }
    return null;
  }

  private clearIntervalTimer(timer: number | null): null {
    if (timer !== null && typeof window !== "undefined") {
      window.clearInterval(timer);
    }
    return null;
  }

  private disposeAudio(audio: HTMLAudioElement | null): void {
    if (!audio) return;
    try {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    } catch {
      // Ignore teardown errors
    }
  }

  private clearVoiceListeners(): void {
    for (const off of this.voiceCleanupListeners) off();
    this.voiceCleanupListeners = [];
  }

  private clearAmbienceListeners(): void {
    for (const off of this.ambienceCleanupListeners) off();
    this.ambienceCleanupListeners = [];
  }

  private targetAmbienceVolume(track: HunterAmbienceAsset): number {
    if (!this.running || this.muted) return 0;
    const duckFactor = this.duckForSpeech ? 0.25 : this.voicePlaying ? 0.45 : 1.0;
    return clamp01(this.volume * track.baseGain * duckFactor);
  }

  private targetVoiceVolume(clip: HunterVoiceClipAsset): number {
    if (!this.running || this.muted) return 0;
    const duckFactor = this.duckForSpeech ? 0.22 : 1.0;
    return clamp01(this.volume * clip.baseGain * duckFactor);
  }

  private fadeAudioVolume(
    kind: "voice" | "ambience",
    audio: HTMLAudioElement,
    target: number,
    durationMs: number,
    onDone?: () => void
  ): void {
    if (typeof window === "undefined") {
      audio.volume = clamp01(target);
      onDone?.();
      return;
    }
    if (kind === "voice") {
      this.voiceFadeTimer = this.clearIntervalTimer(this.voiceFadeTimer);
    } else {
      this.ambienceFadeTimer = this.clearIntervalTimer(this.ambienceFadeTimer);
    }
    const startVol = audio.volume;
    const dest = clamp01(target);
    const steps = Math.max(1, Math.round(durationMs / 40));
    if (Math.abs(dest - startVol) < 0.005 || steps <= 1) {
      audio.volume = dest;
      onDone?.();
      return;
    }
    let step = 0;
    const id = window.setInterval(() => {
      step += 1;
      const t = Math.min(1, step / steps);
      // Smooth ease-out curve to avoid abrupt jumps
      const eased = 1 - (1 - t) * (1 - t);
      try {
        audio.volume = clamp01(startVol + (dest - startVol) * eased);
      } catch {
        // Ignore if element disposed
      }
      if (t >= 1) {
        if (kind === "voice") {
          this.voiceFadeTimer = this.clearIntervalTimer(this.voiceFadeTimer);
        } else {
          this.ambienceFadeTimer = this.clearIntervalTimer(this.ambienceFadeTimer);
        }
        onDone?.();
      }
    }, 40);

    if (kind === "voice") this.voiceFadeTimer = id;
    else this.ambienceFadeTimer = id;
  }

  private scheduleNextScene(): void {
    this.sceneTimer = this.clearTimer(this.sceneTimer);
    if (!this.running || !this.autoRotate || typeof window === "undefined") return;
    const upcomingIndex = pickNextSceneIndex(this.sceneIndex, HUNTER_SCENES.length);
    const upcomingScene = HUNTER_SCENES[upcomingIndex];
    if (upcomingScene) this.preloadImage(upcomingScene);

    const delayMs = randomInRangeMs(HUNTER_ROTATION_MIN_MS, HUNTER_ROTATION_MAX_MS);
    const gen = this.generation;
    this.sceneTimer = window.setTimeout(() => {
      if (!this.running || !this.autoRotate || gen !== this.generation) return;
      this.applySceneIndex(upcomingIndex);
      this.scheduleNextScene();
    }, delayMs);
  }

  private applySceneIndex(nextIndex: number): void {
    const safeIdx = ((nextIndex % HUNTER_SCENES.length) + HUNTER_SCENES.length) % HUNTER_SCENES.length;
    if (safeIdx === this.sceneIndex && this.previousSceneIndex !== null) return;
    this.previousSceneIndex = this.sceneIndex;
    this.sceneIndex = safeIdx;
    this.emit();

    // Clear previous layer reference after CSS crossfade finishes
    this.transitionTimer = this.clearTimer(this.transitionTimer);
    if (typeof window !== "undefined") {
      const gen = this.generation;
      this.transitionTimer = window.setTimeout(() => {
        if (gen !== this.generation) return;
        this.previousSceneIndex = null;
        this.emit();
      }, 1750);
    }

    // Preload next candidate immediately
    const previewIdx = pickNextSceneIndex(this.sceneIndex, HUNTER_SCENES.length);
    this.preloadImage(HUNTER_SCENES[previewIdx]);
  }

  private startAmbienceTrack(index: number): void {
    if (!this.running || !hasBrowserDom()) return;
    this.clearAmbienceListeners();
    this.ambienceFadeTimer = this.clearIntervalTimer(this.ambienceFadeTimer);
    this.ambienceRetryTimer = this.clearTimer(this.ambienceRetryTimer);
    this.disposeAudio(this.ambienceAudio);
    this.ambienceAudio = null;

    const safeIdx = ((index % HUNTER_AMBIENCE_TRACKS.length) + HUNTER_AMBIENCE_TRACKS.length) % HUNTER_AMBIENCE_TRACKS.length;
    this.ambienceIndex = safeIdx;
    const track = HUNTER_AMBIENCE_TRACKS[safeIdx];
    if (!track) return;

    this.ambienceTitle = track.title;
    const audio = new Audio();
    audio.preload = "auto";
    audio.loop = false;
    audio.volume = 0;
    audio.src = track.audioUrl;

    const gen = this.generation;
    const onEnded = () => {
      if (!this.running || gen !== this.generation) return;
      const nextIdx = pickNextSceneIndex(this.ambienceIndex, HUNTER_AMBIENCE_TRACKS.length);
      this.startAmbienceTrack(nextIdx);
    };
    const onError = () => {
      if (!this.running || gen !== this.generation) return;
      // Silently skip to next ambient track after a brief delay so UI never errors harshly
      this.ambienceRetryTimer = this.clearTimer(this.ambienceRetryTimer);
      this.ambienceRetryTimer = window.setTimeout(() => {
        if (!this.running || gen !== this.generation) return;
        const nextIdx = (this.ambienceIndex + 1) % HUNTER_AMBIENCE_TRACKS.length;
        if (nextIdx !== this.ambienceIndex) this.startAmbienceTrack(nextIdx);
      }, 1800);
    };

    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    this.ambienceCleanupListeners = [
      () => audio.removeEventListener("ended", onEnded),
      () => audio.removeEventListener("error", onError),
    ];

    this.ambienceAudio = audio;
    const target = this.targetAmbienceVolume(track);
    if (!this.muted) {
      void audio
        .play()
        .then(() => {
          if (!this.running || gen !== this.generation) return;
          this.autoplayBlocked = false;
          this.fadeAudioVolume("ambience", audio, target, 1400);
          this.emit();
        })
        .catch((err) => {
          if (!this.running || gen !== this.generation) return;
          const name = (err as { name?: string })?.name || "";
          if (name === "NotAllowedError") {
            this.autoplayBlocked = true;
            this.emit();
          }
        });
    }
    this.emit();
  }

  private scheduleNextVoice(delayMs?: number): void {
    this.voiceTimer = this.clearTimer(this.voiceTimer);
    if (!this.running || this.muted || typeof window === "undefined") return;
    const currentScene = HUNTER_SCENES[this.sceneIndex] ?? HUNTER_SCENES[0];
    const upcomingIdx = pickSynchronizedVoiceIndex(currentScene, this.currentVoiceIndex);
    this.preloadVoiceClip(upcomingIdx);

    const waitMs =
      delayMs ?? randomInRangeMs(HUNTER_VOICE_GAP_MIN_MS, HUNTER_VOICE_GAP_MAX_MS);
    const gen = this.generation;
    this.voiceTimer = window.setTimeout(() => {
      if (!this.running || this.muted || gen !== this.generation) return;
      this.playVoiceIndex(this.nextVoiceIndex >= 0 ? this.nextVoiceIndex : upcomingIdx);
    }, waitMs);
  }

  private playVoiceIndex(index: number): void {
    if (!this.running || !hasBrowserDom()) return;
    const clip = HUNTER_VOICE_CLIPS[index];
    if (!clip) return;

    this.voiceTimer = this.clearTimer(this.voiceTimer);
    this.clearVoiceListeners();
    this.voiceFadeTimer = this.clearIntervalTimer(this.voiceFadeTimer);
    this.disposeAudio(this.voiceAudio);
    this.voiceAudio = null;

    this.currentVoiceIndex = index;
    this.nextVoiceIndex = -1;
    this.voiceError = null;

    // Reuse preloaded audio element if it matches the requested URL
    let audio: HTMLAudioElement;
    if (
      this.voicePreloadAudio &&
      this.voicePreloadAudio.src &&
      this.voicePreloadAudio.src.endsWith(clip.audioUrl)
    ) {
      audio = this.voicePreloadAudio;
      this.voicePreloadAudio = null;
      audio.currentTime = 0;
    } else {
      audio = new Audio();
      audio.preload = "auto";
      audio.src = clip.audioUrl;
    }

    audio.loop = false;
    audio.volume = 0;
    this.voiceAudio = audio;

    const gen = this.generation;
    const onEnded = () => {
      if (!this.running || gen !== this.generation) return;
      this.voicePlaying = false;
      this.updateLiveVolumes(600);
      this.emit();
      this.scheduleNextVoice();
    };
    const onError = () => {
      if (!this.running || gen !== this.generation) return;
      this.voicePlaying = false;
      this.voiceError = `Could not play ${clip.title}`;
      this.updateLiveVolumes(400);
      this.emit();
      this.scheduleNextVoice(2200);
    };

    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    this.voiceCleanupListeners = [
      () => audio.removeEventListener("ended", onEnded),
      () => audio.removeEventListener("error", onError),
    ];

    if (this.muted) {
      this.voicePlaying = false;
      this.emit();
      return;
    }

    this.voicePlaying = true;
    this.updateLiveVolumes(350);
    this.emit();

    void audio
      .play()
      .then(() => {
        if (!this.running || gen !== this.generation) return;
        this.autoplayBlocked = false;
        this.fadeAudioVolume("voice", audio, this.targetVoiceVolume(clip), 420);
        // Preload upcoming matched clip while this one plays
        const scene = HUNTER_SCENES[this.sceneIndex] ?? HUNTER_SCENES[0];
        this.preloadVoiceClip(pickSynchronizedVoiceIndex(scene, this.currentVoiceIndex));
        this.emit();
      })
      .catch((err) => {
        if (!this.running || gen !== this.generation) return;
        const name = (err as { name?: string })?.name || "";
        this.voicePlaying = false;
        this.updateLiveVolumes(300);
        if (name === "NotAllowedError") {
          this.autoplayBlocked = true;
        } else {
          this.voiceError = `Audio unavailable: ${clip.title}`;
          this.scheduleNextVoice(2800);
        }
        this.emit();
      });
  }

  private updateLiveVolumes(fadeMs = 260): void {
    if (this.ambienceAudio) {
      const track = HUNTER_AMBIENCE_TRACKS[this.ambienceIndex];
      if (track) {
        this.fadeAudioVolume(
          "ambience",
          this.ambienceAudio,
          this.targetAmbienceVolume(track),
          fadeMs
        );
      }
    }
    if (this.voiceAudio && this.voicePlaying) {
      const clip = HUNTER_VOICE_CLIPS[this.currentVoiceIndex];
      if (clip) {
        this.fadeAudioVolume(
          "voice",
          this.voiceAudio,
          this.targetVoiceVolume(clip),
          fadeMs
        );
      }
    }
  }

  start(opts?: {
    volume?: number;
    muted?: boolean;
    autoRotate?: boolean;
    preserveIfRunning?: boolean;
  }): void {
    if (opts?.preserveIfRunning && this.running) {
      if (opts.volume !== undefined) this.setVolume(opts.volume);
      if (opts.muted !== undefined) this.setMuted(opts.muted);
      if (opts.autoRotate !== undefined) this.setAutoRotate(opts.autoRotate);
      return;
    }

    // Always start from a clean slate so duplicate timers or audio instances can never exist
    this.stop();

    if (opts?.volume !== undefined) this.volume = clamp01(opts.volume);
    if (opts?.muted !== undefined) this.muted = Boolean(opts.muted);
    if (opts?.autoRotate !== undefined) this.autoRotate = Boolean(opts.autoRotate);

    this.generation += 1;
    this.running = true;
    this.voiceError = null;
    this.autoplayBlocked = false;

    // Pick initial scene cleanly and preload next
    this.sceneIndex = 0;
    this.previousSceneIndex = null;
    this.preloadImage(HUNTER_SCENES[0]);
    if (HUNTER_SCENES.length > 1) {
      this.preloadImage(HUNTER_SCENES[1]);
    }

    if (this.autoRotate) {
      this.scheduleNextScene();
    }

    if (!this.muted) {
      this.startAmbienceTrack(0);
      this.scheduleNextVoice(900);
    }

    this.emit();
  }

  /**
   * Call directly inside a user click gesture (e.g. "Enter Hunter Mode" button)
   * so browsers unlock audio playback immediately.
   */
  unlockFromGesture(): void {
    if (!this.running || this.muted || !hasBrowserDom()) return;
    this.autoplayBlocked = false;
    if (this.ambienceAudio && this.ambienceAudio.paused) {
      const track = HUNTER_AMBIENCE_TRACKS[this.ambienceIndex];
      void this.ambienceAudio
        .play()
        .then(() => {
          if (this.ambienceAudio && track) {
            this.fadeAudioVolume(
              "ambience",
              this.ambienceAudio,
              this.targetAmbienceVolume(track),
              900
            );
          }
          this.emit();
        })
        .catch(() => {});
    } else if (!this.ambienceAudio) {
      this.startAmbienceTrack(this.ambienceIndex);
    }

    if (!this.voicePlaying) {
      const targetIdx =
        this.currentVoiceIndex >= 0
          ? this.currentVoiceIndex
          : pickSynchronizedVoiceIndex(
              HUNTER_SCENES[this.sceneIndex] ?? HUNTER_SCENES[0],
              -1
            );
      this.playVoiceIndex(targetIdx);
    }
    this.emit();
  }

  setMuted(muted: boolean): void {
    const next = Boolean(muted);
    if (next === this.muted) return;
    this.muted = next;
    if (!this.running) {
      this.emit();
      return;
    }

    if (next) {
      this.voiceTimer = this.clearTimer(this.voiceTimer);
      this.voicePlaying = false;
      if (this.voiceAudio) {
        try {
          this.voiceAudio.pause();
          this.voiceAudio.volume = 0;
        } catch {}
      }
      if (this.ambienceAudio) {
        try {
          this.ambienceAudio.pause();
          this.ambienceAudio.volume = 0;
        } catch {}
      }
    } else {
      if (this.ambienceAudio) {
        const track = HUNTER_AMBIENCE_TRACKS[this.ambienceIndex];
        void this.ambienceAudio
          .play()
          .then(() => {
            if (this.ambienceAudio && track) {
              this.fadeAudioVolume(
                "ambience",
                this.ambienceAudio,
                this.targetAmbienceVolume(track),
                700
              );
            }
          })
          .catch(() => {
            this.autoplayBlocked = true;
            this.emit();
          });
      } else {
        this.startAmbienceTrack(this.ambienceIndex);
      }
      this.scheduleNextVoice(500);
    }
    this.emit();
  }

  setVolume(volume: number): void {
    this.volume = clamp01(volume);
    if (this.running && !this.muted) {
      this.updateLiveVolumes(180);
    }
    this.emit();
  }

  setDuckForSpeech(duck: boolean): void {
    const next = Boolean(duck);
    if (next === this.duckForSpeech) return;
    this.duckForSpeech = next;
    if (this.running && !this.muted) {
      this.updateLiveVolumes(220);
    }
  }

  setAutoRotate(enabled: boolean): void {
    this.autoRotate = Boolean(enabled);
    if (!this.running) {
      this.emit();
      return;
    }
    if (this.autoRotate) {
      this.scheduleNextScene();
    } else {
      this.sceneTimer = this.clearTimer(this.sceneTimer);
    }
    this.emit();
  }

  nextScene(): void {
    if (!this.running) return;
    const nextIdx = pickNextSceneIndex(this.sceneIndex, HUNTER_SCENES.length);
    this.applySceneIndex(nextIdx);
    if (this.autoRotate) {
      this.scheduleNextScene();
    }
  }

  replayVoice(): void {
    if (!this.running) return;
    if (this.muted) {
      this.setMuted(false);
    }
    const idx =
      this.currentVoiceIndex >= 0
        ? this.currentVoiceIndex
        : pickSynchronizedVoiceIndex(
            HUNTER_SCENES[this.sceneIndex] ?? HUNTER_SCENES[0],
            -1
          );
    this.playVoiceIndex(idx);
  }

  nextVoice(): void {
    if (!this.running) return;
    if (this.muted) {
      this.setMuted(false);
    }
    const currentScene = HUNTER_SCENES[this.sceneIndex] ?? HUNTER_SCENES[0];
    const nextIdx = pickSynchronizedVoiceIndex(currentScene, this.currentVoiceIndex);
    this.playVoiceIndex(nextIdx);
  }

  /**
   * Guaranteed hard teardown: clears every timer, listener, fade loop, and audio element.
   */
  stop(): void {
    this.generation += 1;
    this.running = false;
    this.voicePlaying = false;
    this.voiceError = null;
    this.autoplayBlocked = false;
    this.duckForSpeech = false;
    this.previousSceneIndex = null;
    this.ambienceTitle = null;

    this.sceneTimer = this.clearTimer(this.sceneTimer);
    this.voiceTimer = this.clearTimer(this.voiceTimer);
    this.ambienceRetryTimer = this.clearTimer(this.ambienceRetryTimer);
    this.transitionTimer = this.clearTimer(this.transitionTimer);
    this.voiceFadeTimer = this.clearIntervalTimer(this.voiceFadeTimer);
    this.ambienceFadeTimer = this.clearIntervalTimer(this.ambienceFadeTimer);

    this.clearVoiceListeners();
    this.clearAmbienceListeners();

    this.disposeAudio(this.voiceAudio);
    this.disposeAudio(this.voicePreloadAudio);
    this.disposeAudio(this.ambienceAudio);
    this.voiceAudio = null;
    this.voicePreloadAudio = null;
    this.ambienceAudio = null;
    this.currentVoiceIndex = -1;
    this.nextVoiceIndex = -1;
    this.preloadedSceneUrl = null;
    this.imagePreloaders.clear();

    this.emit();
  }

  getActiveResourceCount(): {
    running: boolean;
    hasSceneTimer: boolean;
    hasVoiceTimer: boolean;
    hasFadeTimer: boolean;
    hasVoiceAudio: boolean;
    hasAmbienceAudio: boolean;
    listenerCount: number;
  } {
    return {
      running: this.running,
      hasSceneTimer: this.sceneTimer !== null,
      hasVoiceTimer: this.voiceTimer !== null,
      hasFadeTimer:
        this.voiceFadeTimer !== null ||
        this.ambienceFadeTimer !== null ||
        this.ambienceRetryTimer !== null,
      hasVoiceAudio: this.voiceAudio !== null,
      hasAmbienceAudio: this.ambienceAudio !== null,
      listenerCount:
        this.voiceCleanupListeners.length + this.ambienceCleanupListeners.length,
    };
  }
}

export const hunterCinematicEngine = new HunterCinematicEngine();
