/**
 * Authoritative single-owner microphone lifecycle manager.
 * Prevents Live Voice, Clap Detection, browser SpeechRecognition wake-word,
 * and dictation from competing for the same hardware microphone stream.
 */

export type MicOwner =
  | "idle"
  | "wake_word"
  | "clap_detector"
  | "dictation"
  | "live_voice";

const OWNER_PRIORITY: Record<MicOwner, number> = {
  idle: 0,
  wake_word: 1,
  clap_detector: 1,
  dictation: 2,
  live_voice: 3,
};

type ReleaseFn = () => void;
type Listener = (owner: MicOwner) => void;

let currentOwner: MicOwner = "idle";
let currentRelease: ReleaseFn | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) {
    try {
      listener(currentOwner);
    } catch {
      // Non-fatal subscriber error
    }
  }
}

export function getMicOwner(): MicOwner {
  return currentOwner;
}

export function isVoiceSessionOwningMic(): boolean {
  return currentOwner === "live_voice" || currentOwner === "dictation";
}

export function subscribeMicOwner(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Request exclusive microphone ownership.
 * Lower-priority background listeners (clap / wake-word) are released automatically
 * when a higher-priority owner (live_voice / dictation) acquires the mic.
 * Returns false if a higher-priority owner currently holds the microphone.
 */
export function acquireMic(owner: MicOwner, onRelease: ReleaseFn): boolean {
  if (owner === "idle") {
    forceReleaseMic();
    return true;
  }

  if (currentOwner === owner) {
    currentRelease = onRelease;
    return true;
  }

  if (OWNER_PRIORITY[owner] < OWNER_PRIORITY[currentOwner]) {
    return false;
  }

  const prevRelease = currentRelease;
  currentOwner = owner;
  currentRelease = onRelease;
  if (prevRelease) {
    try {
      prevRelease();
    } catch {
      // Ignore cleanup errors from previous owner
    }
  }
  emit();
  return true;
}

export function releaseMic(owner: MicOwner): void {
  if (currentOwner !== owner) return;
  currentOwner = "idle";
  currentRelease = null;
  emit();
}

export function forceReleaseMic(): void {
  const prevRelease = currentRelease;
  currentOwner = "idle";
  currentRelease = null;
  if (prevRelease) {
    try {
      prevRelease();
    } catch {
      // Ignore cleanup errors
    }
  }
  emit();
}
