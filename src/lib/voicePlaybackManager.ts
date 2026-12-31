import { LanguageId, VoiceModelId } from "../types/mayra";
import { getVoiceSpec } from "./voiceCatalog";

export type TtsEngineKind = "none" | "server_audio" | "direct_audio" | "browser_speech" | "native_android";

export type TtsFallbackMode = "explicit_only" | "allow_browser" | "disabled";

export interface LockedVoiceConfig {
  sessionId: string;
  turnId: number;
  voiceModel: VoiceModelId;
  providerVoiceId: string;
  language: LanguageId;
  bcp47: string;
  hauntedMode: boolean;
  rate: number;
  pitch: number;
  volume: number;
  allowBrowserFallback: boolean;
}

export interface FallbackDecision {
  allowFallback: boolean;
  mode: TtsFallbackMode;
  reason: string;
  userMessage: string;
}

export interface PlaybackStoppable {
  kind: TtsEngineKind;
  stop: () => void;
}

/**
 * Resolves a single locked voice configuration snapshot for an entire turn (and every chunk inside it).
 * Guarantees that Hunter Mode always pins to `bhoot_hunter` / `Fenrir` with natural cinematic pacing
 * instead of extreme robotic pitch values like 0.42.
 */
export function resolveLockedVoiceConfig(params: {
  sessionId: string;
  turnId: number;
  voiceModel: VoiceModelId;
  language: LanguageId;
  hauntedMode: boolean;
  speed?: number;
  pitch?: number;
  volume?: number;
  allowBrowserFallback: boolean;
  validVoiceIds?: ReadonlySet<VoiceModelId>;
}): LockedVoiceConfig {
  const isHaunted = Boolean(params.hauntedMode) || params.voiceModel === "bhoot_hunter";
  const resolvedModel: VoiceModelId = isHaunted
    ? "bhoot_hunter"
    : !params.validVoiceIds || params.validVoiceIds.has(params.voiceModel)
      ? params.voiceModel
      : params.language === "Hindi"
        ? "hindi_girl"
        : params.language === "Japanese"
          ? "japanese_girl"
          : "english_girl";

  const spec = getVoiceSpec(resolvedModel);

  // Keep Hunter Mode deep, mysterious, and natural (never clip to metallic 0.42 espeak pitch).
  const safeRate = isHaunted
    ? clampNumber(typeof params.speed === "number" ? params.speed : 0.9, 0.82, 0.98)
    : clampNumber(typeof params.speed === "number" ? params.speed : (spec.defaultRate ?? 1.0), 0.75, 1.4);

  const safePitch = isHaunted
    ? clampNumber(typeof params.pitch === "number" ? params.pitch : 0.84, 0.78, 0.95)
    : clampNumber(typeof params.pitch === "number" ? params.pitch : (spec.defaultPitch ?? 1.0), 0.7, 1.3);

  const safeVolume = clampNumber(typeof params.volume === "number" ? params.volume : 1.0, 0, 1);

  return {
    sessionId: params.sessionId,
    turnId: params.turnId,
    voiceModel: resolvedModel,
    providerVoiceId: isHaunted ? "Fenrir" : spec.geminiVoice,
    language: params.language,
    bcp47: isHaunted
      ? params.language === "English"
        ? "en-IN"
        : params.language === "Japanese"
          ? "ja-JP"
          : "hi-IN"
      : spec.bcp47 || (params.language === "Hindi" ? "hi-IN" : params.language === "Japanese" ? "ja-JP" : "en-US"),
    hauntedMode: isHaunted,
    rate: safeRate,
    pitch: safePitch,
    volume: safeVolume,
    allowBrowserFallback: Boolean(params.allowBrowserFallback),
  };
}

/**
 * Decides whether a failed primary TTS request may fall back to browser SpeechSynthesis.
 * Never allows silent robotic voice substitution when fallback is disabled (and always reports the cause).
 */
export function evaluateTtsFallbackPolicy(params: {
  hauntedMode: boolean;
  userAllowBrowserFallback: boolean;
  reason?: string;
  hasExplicitBrowserFallbackOverride?: boolean;
}): FallbackDecision {
  const cleanReason = (params.reason || "Primary TTS provider unavailable").trim();
  const allowed =
    typeof params.hasExplicitBrowserFallbackOverride === "boolean"
      ? params.hasExplicitBrowserFallbackOverride
      : params.hauntedMode
        ? Boolean(params.userAllowBrowserFallback)
        : Boolean(params.userAllowBrowserFallback);

  if (!allowed) {
    return {
      allowFallback: false,
      mode: "disabled",
      reason: cleanReason,
      userMessage: params.hauntedMode
        ? `Hunter voice unavailable (${cleanReason}). Browser robotic fallback is OFF — enable it in Voice Settings if desired.`
        : `Voice provider unavailable (${cleanReason}). Enable Browser Fallback in Voice Settings to use local speech.`,
    };
  }

  return {
    allowFallback: true,
    mode: "allow_browser",
    reason: cleanReason,
    userMessage: `Using browser voice fallback (${cleanReason}).`,
  };
}

/**
 * Splits long replies into natural sentence chunks while preserving clean pauses so
 * every chunk stays well within provider limits and shares the exact same LockedVoiceConfig.
 */
export function splitSpeechChunks(rawText: string, maxChars = 190): string[] {
  const normalized = String(rawText || "").replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const limit = Math.max(40, maxChars);

  const sentences = normalized
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const part of sentences) {
    if (part.length <= limit) {
      chunks.push(part);
      continue;
    }
    const clauses = part.split(/(?<=[,;:])\s+/).map((s) => s.trim()).filter(Boolean);
    let buf = "";
    for (const clause of clauses) {
      if (!buf) {
        buf = clause;
      } else if (buf.length + clause.length + 1 <= limit) {
        buf = `${buf} ${clause}`;
      } else {
        chunks.push(buf);
        buf = clause;
      }
    }
    if (buf) {
      // Final safety split for single very long unpunctuated segments
      if (buf.length <= limit) {
        chunks.push(buf);
      } else {
        const words = buf.split(" ");
        let wBuf = "";
        for (const w of words) {
          if (!wBuf) wBuf = w;
          else if (wBuf.length + w.length + 1 <= limit) wBuf = `${wBuf} ${w}`;
          else {
            chunks.push(wBuf);
            wBuf = w;
          }
        }
        if (wBuf) chunks.push(wBuf);
      }
    }
  }
  return chunks;
}

/**
 * Pins the best matching SpeechSynthesis voice consistently for a given LockedVoiceConfig
 * so consecutive chunks never switch between different system voices.
 */
export function selectPinnedBrowserVoice<
  V extends { name: string; lang: string; voiceURI?: string }
>(
  voices: readonly V[],
  config: LockedVoiceConfig,
  previouslyPinnedUri?: string | null
): V | undefined {
  if (!voices || voices.length === 0) return undefined;

  if (previouslyPinnedUri) {
    const pinned = voices.find((v) => (v.voiceURI || v.name) === previouslyPinnedUri);
    if (pinned) return pinned;
  }

  const langPrefix = config.bcp47.split("-")[0].toLowerCase();
  const isMaleOrHorror = config.hauntedMode || config.voiceModel.includes("boy");

  if (isMaleOrHorror) {
    const scoreMale = (v: V): number => {
      const n = v.name.toLowerCase();
      const l = v.lang.toLowerCase();
      const langBonus = l.startsWith(langPrefix) ? 0 : l.startsWith("en") ? 2 : 5;
      if (/madhur|prabhat|keita|natural|neural|online/.test(n) && !/female|swara|aria|jenny|zira/.test(n)) return langBonus;
      if (/daniel|george|thomas|alex|guy|christopher|ryan|rishi|david/.test(n)) return langBonus + 1;
      if (/espeak|mbrola|compact/.test(n)) return langBonus + 20;
      if (/male/.test(n)) return langBonus + 3;
      return langBonus + 8;
    };
    return [...voices].sort((a, b) => scoreMale(a) - scoreMale(b))[0];
  }

  const scoreFemale = (v: V): number => {
    const n = v.name.toLowerCase();
    const l = v.lang.toLowerCase();
    if (!l.startsWith(langPrefix)) return 99;
    if (/swara|neerja|aria|jenny|nanami|samantha|sonia/.test(n)) return 0;
    if (/google हिन्दी|google uk english female|google us english|natural/.test(n)) return 1;
    if (/heera|leda|aoede|kyoko|haruka|victoria|zira|karen|moira|tessa|female|woman/.test(n)) return 2;
    if (/google/.test(n) && !/male/.test(n)) return 3;
    if (/espeak|mbrola/.test(n)) return 40;
    if (!/daniel|george|mark|david|alex|rishi|male|guy|fred|thomas/.test(n)) return 4;
    return 12;
  };
  return [...voices]
    .filter((v) => v.lang.toLowerCase().startsWith(langPrefix))
    .sort((a, b) => scoreFemale(a) - scoreFemale(b))[0];
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Single serialized audio playback & queue controller.
 * - Guarantees mutual exclusion (only one active TTS engine at any moment).
 * - Uses monotonic turn tokens so interrupted/stale async fetches and `onended` callbacks are dropped.
 * - Runs multi-chunk turns sequentially with one immutable LockedVoiceConfig snapshot.
 */
export class VoicePlaybackManager {
  private currentTurnId = 0;
  private activeEngine: PlaybackStoppable | null = null;
  private activeConfig: LockedVoiceConfig | null = null;
  private activeAbortController: AbortController | null = null;
  private pinnedBrowserVoiceBySession = new Map<string, string>();
  private activeChunkCount = 0;
  private playedChunks: Array<{ turnId: number; index: number; voiceModel: VoiceModelId; providerVoiceId: string; engine: TtsEngineKind }> = [];
  private onCancelExternalSpeech?: () => void;

  constructor(opts?: { onCancelExternalSpeech?: () => void }) {
    this.onCancelExternalSpeech = opts?.onCancelExternalSpeech;
  }

  /**
   * Starts a new serialized turn, immediately stopping any previous engine, aborting
   * in-flight requests, and invalidating any pending queued chunks from older turns.
   */
  public beginTurn(config: Omit<LockedVoiceConfig, "turnId">): LockedVoiceConfig {
    this.stopAll();
    this.currentTurnId += 1;
    const locked: LockedVoiceConfig = Object.freeze({
      ...config,
      turnId: this.currentTurnId,
    });
    this.activeConfig = locked;
    this.activeChunkCount = 0;
    return locked;
  }

  public getTurnId(): number {
    return this.currentTurnId;
  }

  public isTurnActive(turnId: number): boolean {
    return turnId === this.currentTurnId && turnId > 0;
  }

  public getActiveConfig(): LockedVoiceConfig | null {
    return this.activeConfig;
  }

  public getActiveEngineKind(): TtsEngineKind {
    return this.activeEngine ? this.activeEngine.kind : "none";
  }

  public registerAbortController(turnId: number, controller: AbortController): boolean {
    if (!this.isTurnActive(turnId)) {
      try {
        controller.abort();
      } catch {}
      return false;
    }
    if (this.activeAbortController && this.activeAbortController !== controller) {
      try {
        this.activeAbortController.abort();
      } catch {}
    }
    this.activeAbortController = controller;
    return true;
  }

  public clearAbortController(controller: AbortController): void {
    if (this.activeAbortController === controller) {
      this.activeAbortController = null;
    }
  }

  /**
   * Replaces any currently playing engine atomically so two TTS engines can never speak simultaneously.
   */
  public setActiveEngine(turnId: number, engine: PlaybackStoppable | null): boolean {
    if (!this.isTurnActive(turnId)) {
      if (engine) {
        try {
          engine.stop();
        } catch {}
      }
      return false;
    }
    if (this.activeEngine && this.activeEngine !== engine) {
      const prev = this.activeEngine;
      this.activeEngine = null;
      try {
        prev.stop();
      } catch {}
    }
    this.activeEngine = engine;
    return true;
  }

  public clearActiveEngine(turnId: number, engine: PlaybackStoppable): void {
    if (this.activeEngine === engine && this.isTurnActive(turnId)) {
      this.activeEngine = null;
    }
  }

  public getPinnedBrowserVoice(sessionId: string): string | null {
    return this.pinnedBrowserVoiceBySession.get(sessionId) ?? null;
  }

  public pinBrowserVoice(sessionId: string, voiceUriOrName: string): void {
    if (!sessionId || !voiceUriOrName) return;
    if (!this.pinnedBrowserVoiceBySession.has(sessionId)) {
      this.pinnedBrowserVoiceBySession.set(sessionId, voiceUriOrName);
    }
  }

  public clearSessionVoicePin(sessionId?: string): void {
    if (sessionId) {
      this.pinnedBrowserVoiceBySession.delete(sessionId);
    } else {
      this.pinnedBrowserVoiceBySession.clear();
    }
  }

  /**
   * Runs a list of text chunks strictly one-after-another using the single locked voice config.
   * Aborts immediately if a newer turn starts or `stopAll()` is invoked.
   */
  public async runSerializedChunks(
    config: LockedVoiceConfig,
    chunks: readonly string[],
    playChunk: (
      chunkText: string,
      chunkIndex: number,
      lockedConfig: LockedVoiceConfig
    ) => Promise<{ ok: boolean; engine: TtsEngineKind; error?: string }>
  ): Promise<{ completed: boolean; cancelled: boolean; chunksPlayed: number; lastEngine: TtsEngineKind; error?: string }> {
    let chunksPlayed = 0;
    let lastEngine: TtsEngineKind = "none";

    for (let i = 0; i < chunks.length; i++) {
      if (!this.isTurnActive(config.turnId)) {
        return { completed: false, cancelled: true, chunksPlayed, lastEngine };
      }
      const chunkText = chunks[i].trim();
      if (!chunkText) continue;

      this.activeChunkCount = i + 1;
      const result = await playChunk(chunkText, i, config);
      if (!this.isTurnActive(config.turnId)) {
        return { completed: false, cancelled: true, chunksPlayed, lastEngine };
      }
      if (!result.ok) {
        return {
          completed: false,
          cancelled: false,
          chunksPlayed,
          lastEngine: result.engine,
          error: result.error,
        };
      }
      chunksPlayed += 1;
      lastEngine = result.engine;
      this.playedChunks.push({
        turnId: config.turnId,
        index: i,
        voiceModel: config.voiceModel,
        providerVoiceId: config.providerVoiceId,
        engine: result.engine,
      });
      if (this.playedChunks.length > 100) {
        this.playedChunks = this.playedChunks.slice(-100);
      }
    }

    return {
      completed: this.isTurnActive(config.turnId),
      cancelled: !this.isTurnActive(config.turnId),
      chunksPlayed,
      lastEngine,
    };
  }

  public getRecentChunkTrace(turnId?: number) {
    if (typeof turnId === "number") {
      return this.playedChunks.filter((c) => c.turnId === turnId);
    }
    return [...this.playedChunks];
  }

  public getActiveChunkIndex(): number {
    return this.activeChunkCount;
  }

  /**
   * Immediately cancels active audio, in-flight requests, external speech synthesis,
   * and invalidates any queued chunks for the active turn.
   */
  public stopAll(): void {
    this.currentTurnId += 1;
    if (this.activeAbortController) {
      const ctrl = this.activeAbortController;
      this.activeAbortController = null;
      try {
        ctrl.abort();
      } catch {}
    }
    if (this.activeEngine) {
      const eng = this.activeEngine;
      this.activeEngine = null;
      try {
        eng.stop();
      } catch {}
    }
    this.activeConfig = null;
    this.activeChunkCount = 0;
    try {
      this.onCancelExternalSpeech?.();
    } catch {}
  }

  public dispose(): void {
    this.stopAll();
    this.pinnedBrowserVoiceBySession.clear();
    this.playedChunks = [];
  }
}
