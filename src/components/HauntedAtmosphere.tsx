import React, { useEffect, useMemo, useState } from "react";
import { ShieldAlert, Volume2, X } from "lucide-react";
import {
  startHunterScareScheduler,
  stopAllHunterEffects,
  type HunterEventKind,
  type HunterFrequency,
  type HunterIntensity,
} from "../lib/hauntedAudio";
import { HunterEntity3D } from "./HunterEntity3D";

interface HauntedAtmosphereProps {
  active: boolean;
  flashTrigger?: number;
  jumpscareOff?: boolean;
  reduceFlashing?: boolean;
  volumeLimit?: number;
  scareTrigger?: number;
  scareImageIndex?: number;
  muted?: boolean;
  onToggleJumpscareOff?: () => void;
  onToggleReduceFlashing?: () => void;
  onChangeVolumeLimit?: (next: number) => void;
  onExitHunter?: () => void;
}

const SCARE_IMAGES = [
  "/images/hunter_scare_entity.jpg",
  "/images/hunter_scare_mask.jpg",
];

/**
 * Automatic, immersive Hunter Mode atmosphere.
 * Zero manual laugh/scream/scare buttons — all horror events (whispers, footsteps,
 * creepy laughter, screams & jumpscares) fire automatically, synchronized with the
 * animated 3D Three.js phantom entity that lunges toward the viewer.
 * Completely unmounts when active === false (zero leakage into normal mode).
 */
export const HauntedAtmosphere: React.FC<HauntedAtmosphereProps> = ({
  active,
  jumpscareOff = false,
  reduceFlashing = false,
  volumeLimit = 0.7,
  scareTrigger = 0,
  scareImageIndex = 0,
  muted = false,
  onToggleJumpscareOff,
  onToggleReduceFlashing,
  onChangeVolumeLimit,
  onExitHunter,
}) => {
  const [scareVisible, setScareVisible] = useState(false);
  const [localScareNonce, setLocalScareNonce] = useState(0);
  const [intensity, setIntensity] = useState<HunterIntensity>(() => {
    try {
      const saved = localStorage.getItem("mayra_hunter_intensity_v1");
      if (saved === "mild" || saved === "spooky" || saved === "intense") return saved;
    } catch {}
    return "spooky";
  });
  const [frequency, setFrequency] = useState<HunterFrequency>(() => {
    try {
      const saved = localStorage.getItem("mayra_hunter_frequency_v1");
      if (saved === "rare" || saved === "normal" || saved === "frequent") return saved;
    } catch {}
    return "normal";
  });
  const [autoStopMins, setAutoStopMins] = useState<number>(0); // 0 = off
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [eventKind, setEventKind] = useState<HunterEventKind | null>(null);
  const [eventNonce, setEventNonce] = useState<number>(0);
  const [whisperCaption, setWhisperCaption] = useState<string>("");

  const effectiveScareTrigger = scareTrigger + localScareNonce;

  useEffect(() => {
    try { localStorage.setItem("mayra_hunter_intensity_v1", intensity); } catch {}
  }, [intensity]);

  useEffect(() => {
    try { localStorage.setItem("mayra_hunter_frequency_v1", frequency); } catch {}
  }, [frequency]);

  useEffect(() => {
    if (!active || autoStopMins <= 0) {
      setRemainingSec(0);
      return;
    }
    setRemainingSec(autoStopMins * 60);
    const tick = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(tick);
          onExitHunter?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [active, autoStopMins, onExitHunter]);

  // Single unified automatic Hunter event scheduler synchronized with 3D entity & whisper voice
  useEffect(() => {
    if (!active || muted) {
      setEventKind(null);
      setWhisperCaption("");
      return;
    }
    startHunterScareScheduler({
      volumeLimit,
      jumpscareOff,
      intensity,
      frequency,
      onJumpscare: () => {
        if (!jumpscareOff) setLocalScareNonce((n) => n + 1);
      },
      onEvent: (kind, phrase) => {
        setEventKind(kind);
        setEventNonce((n) => n + 1);
        if (kind === "whisper" && phrase) {
          setWhisperCaption(phrase);
        } else {
          setWhisperCaption("");
        }
      },
    });
    return () => {
      stopAllHunterEffects();
    };
  }, [active, muted, volumeLimit, jumpscareOff, intensity, frequency]);

  useEffect(() => {
    if (!whisperCaption) return;
    const t = window.setTimeout(() => setWhisperCaption(""), 4200);
    return () => window.clearTimeout(t);
  }, [whisperCaption]);

  useEffect(() => {
    if (!active || jumpscareOff || effectiveScareTrigger <= 0) {
      setScareVisible(false);
      return;
    }
    setScareVisible(true);
    const id = window.setTimeout(() => setScareVisible(false), 540);
    return () => window.clearTimeout(id);
  }, [active, jumpscareOff, effectiveScareTrigger]);

  const bloodDrips = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        id: i,
        left: `${((i * 12.2 + 3.0) % 96).toFixed(1)}%`,
        height: `${28 + (i % 4) * 20}px`,
        width: `${2.2 + (i % 2) * 1.4}px`,
        delay: `${-((i * 1.2) % 6).toFixed(1)}s`,
        duration: `${(5.5 + (i % 3) * 1.4).toFixed(1)}s`,
      })),
    []
  );

  const ashEmbers = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        id: i,
        left: `${((i * 21 + 5) % 95).toFixed(1)}%`,
        size: `${2 + (i % 2) * 1.5}px`,
        delay: `${-((i * 0.9) % 7).toFixed(1)}s`,
        duration: `${(8.0 + (i % 4) * 1.6).toFixed(1)}s`,
      })),
    []
  );

  if (!active) return null;

  const scareSrc = SCARE_IMAGES[Math.abs(scareImageIndex + localScareNonce) % SCARE_IMAGES.length];

  return (
    <>
      {/* Background atmospheric layer (no backdrop-filter over WebGL) */}
      <div
        className="fixed inset-0 pointer-events-none z-[1] overflow-hidden haunted-atmosphere"
        style={{ contain: "strict" }}
        aria-hidden="true"
      >
        <div
          className="fixed inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 45%, rgba(8,2,4,0.08) 0%, rgba(12,0,6,0.42) 70%, rgba(0,0,0,0.78) 100%)",
          }}
        />
        <img
          src="/images/hunter_nightmare_abyss.jpg"
          alt=""
          className="hunter-backdrop-veil hunter-phantom-breathe"
          style={{ opacity: intensity === "mild" ? 0.14 : intensity === "spooky" ? 0.22 : 0.3 }}
        />
        <div className="hunter-creeping-fog hunter-fog-a" style={{ opacity: 0.48 }} />
        <div className="hunter-blood-rim" />
        {bloodDrips.map((d) => (
          <span
            key={d.id}
            className="hunter-blood-drip"
            style={{
              left: d.left,
              width: d.width,
              height: d.height,
              animationDelay: d.delay,
              animationDuration: d.duration,
            }}
          />
        ))}
        {ashEmbers.map((e) => (
          <span
            key={e.id}
            className="hunter-soul-ember"
            style={{
              left: e.left,
              width: e.size,
              height: e.size,
              animationDelay: e.delay,
              animationDuration: e.duration,
            }}
          />
        ))}
        <div className="hunter-shadow-eyes hunter-eyes-left">
          <span className="hunter-eye hunter-eye-pale" />
          <span className="hunter-eye hunter-eye-red" />
        </div>
        <div className="hunter-shadow-eyes hunter-eyes-right">
          <span className="hunter-eye hunter-eye-red" />
          <span className="hunter-eye hunter-eye-red" />
        </div>
        {!reduceFlashing && (
          <div className="hunter-glitch-bar" style={{ opacity: intensity === "intense" ? 0.38 : 0.2 }} />
        )}
      </div>

      {/* Real 3D animated horror phantom entity lunging forward on synchronized events */}
      <HunterEntity3D
        active={active}
        intensity={intensity}
        reduceFlashing={reduceFlashing}
        eventKind={eventKind}
        eventNonce={eventNonce}
      />

      {/* Subtle eerie whisper subtitle when Hunter Mode whispers automatically */}
      {whisperCaption && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[65] pointer-events-none px-4 py-1.5 rounded-lg bg-black/80 border border-rose-500/40 text-rose-200 text-xs italic tracking-wide shadow-2xl"
          aria-live="polite"
        >
          “{whisperCaption}”
        </div>
      )}

      {/* Sudden crisp jumpscare flash (pointer-events-none, disabled when jumpscareOff) */}
      {scareVisible && !jumpscareOff && (
        <div
          key={`scare-${effectiveScareTrigger}`}
          className="fixed inset-0 pointer-events-none z-[75] flex items-center justify-center bg-black/45"
          style={{
            animation: reduceFlashing
              ? "none"
              : "hunterScareSnap 0.48s cubic-bezier(0.22, 1, 0.36, 1) forwards",
          }}
        >
          <img
            src={scareSrc}
            alt=""
            className="w-[min(78vw,620px)] h-[min(78vh,620px)] object-cover rounded-2xl border border-rose-500/60 shadow-[0_0_90px_rgba(220,20,40,0.9)]"
          />
        </div>
      )}

      <style>{`
        @keyframes hunterScareSnap {
          0% { opacity: 0; transform: scale(1.38) rotate(-2deg); filter: contrast(1.85) brightness(1.15); }
          16% { opacity: 0.96; transform: scale(0.98) rotate(1deg); filter: contrast(1.9) brightness(1.05); }
          52% { opacity: 0.92; transform: scale(1.04) rotate(-0.8deg); filter: contrast(1.65) brightness(0.9); }
          100% { opacity: 0; transform: scale(0.88) rotate(0deg); filter: contrast(1.2) brightness(0.5); }
        }
      `}</style>

      {/* Safety & Instant Exit Controls only (zero manual laugh/scream/scare buttons) */}
      <div
        className="fixed bottom-4 left-4 z-[90] flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-black/92 px-3 py-2 text-[11px] text-rose-100 shadow-[0_8px_36px_rgba(0,0,0,0.9)]"
        role="region"
        aria-label="Hunter Mode Safety Controls"
      >
        <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
        <label className="flex items-center gap-1.5 text-rose-200/90">
          <Volume2 className="w-3 h-3" />
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={volumeLimit}
            onChange={(e) => onChangeVolumeLimit?.(Number(e.target.value))}
            className="w-16 accent-rose-500 cursor-pointer"
            aria-label="Hunter Mode volume limit"
          />
          <span className="tabular-nums w-8">{Math.round(volumeLimit * 100)}%</span>
        </label>
        <select
          value={intensity}
          onChange={(e) => setIntensity(e.target.value as HunterIntensity)}
          className="px-1.5 py-0.5 rounded bg-black/80 border border-rose-400/35 text-rose-100 text-[10px] cursor-pointer"
          aria-label="Hunter Mode intensity"
        >
          <option value="mild">Mild</option>
          <option value="spooky">Spooky</option>
          <option value="intense">Intense</option>
        </select>
        <select
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as HunterFrequency)}
          className="px-1.5 py-0.5 rounded bg-black/80 border border-rose-400/35 text-rose-100 text-[10px] cursor-pointer"
          aria-label="Hunter Mode event frequency"
        >
          <option value="rare">Rare</option>
          <option value="normal">Normal</option>
          <option value="frequent">Frequent</option>
        </select>
        <select
          value={autoStopMins}
          onChange={(e) => setAutoStopMins(Number(e.target.value))}
          className="px-1.5 py-0.5 rounded bg-black/80 border border-rose-400/35 text-rose-100 text-[10px] cursor-pointer"
          aria-label="Auto-stop timer"
        >
          <option value={0}>Timer: Off</option>
          <option value={5}>Stop: 5m</option>
          <option value={15}>Stop: 15m</option>
          <option value={30}>Stop: 30m</option>
        </select>
        {remainingSec > 0 && (
          <span className="text-[10px] font-mono-tabular text-amber-300">
            {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, "0")}
          </span>
        )}
        <button
          type="button"
          onClick={() => onToggleJumpscareOff?.()}
          className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
            jumpscareOff
              ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-100"
              : "bg-white/5 border-white/15 text-rose-200 hover:bg-white/10"
          }`}
        >
          Jumpscare: {jumpscareOff ? "OFF" : "ON"}
        </button>
        <button
          type="button"
          onClick={() => onToggleReduceFlashing?.()}
          className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
            reduceFlashing
              ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-100"
              : "bg-white/5 border-white/15 text-rose-200 hover:bg-white/10"
          }`}
        >
          Reduce Flash: {reduceFlashing ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          onClick={() => onExitHunter?.()}
          className="px-2.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3 h-3" />
          <span>Exit (Esc)</span>
        </button>
      </div>
    </>
  );
};
