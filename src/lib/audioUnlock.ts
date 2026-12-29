// Shared unlocked AudioContext manager so audio NEVER gets trapped in a suspended context.

let sharedCtx: AudioContext | null = null;
let listenersAttached = false;

export function getOrCreateSharedAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedCtx && sharedCtx.state !== "closed") return sharedCtx;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();
    return sharedCtx;
  } catch {
    return null;
  }
}

export function unlockSharedAudioContext(): AudioContext | null {
  const ctx = getOrCreateSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  // Tiny silent buffer nudges Safari/Chrome/iOS to transition state -> "running"
  try {
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
  return ctx;
}

export async function ensureRunningAudioContext(timeoutMs = 350): Promise<AudioContext | null> {
  const ctx = getOrCreateSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state === "running") return ctx;
  try {
    await Promise.race([
      ctx.resume().catch(() => {}),
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {}
  return (ctx.state as AudioContextState) === "running" ? ctx : null;
}

export function attachGlobalAudioUnlockListeners(): void {
  if (typeof window === "undefined" || listenersAttached) return;
  listenersAttached = true;
  const unlock = () => {
    const ctx = unlockSharedAudioContext();
    if (ctx && ctx.state === "running") {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
    }
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  window.addEventListener("touchstart", unlock, { passive: true });
}

export function playSoftTestTone(volume = 0.16): boolean {
  const ctx = unlockSharedAudioContext();
  if (!ctx) return false;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.04, Math.min(0.28, volume)), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
    return true;
  } catch {
    return false;
  }
}
