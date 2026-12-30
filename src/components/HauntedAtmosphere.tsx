import React, { useEffect, useMemo, useState } from "react";
import { ShieldAlert, Skull, Volume2, X, Zap } from "lucide-react";
import { playCreepyLaughter, playHorrorScream, playJumpscareSound } from "../lib/hauntedAudio";

interface HauntedAtmosphereProps {
  active: boolean;
  flashTrigger?: number;
  jumpscareOff?: boolean;
  reduceFlashing?: boolean;
  volumeLimit?: number;
  scareTrigger?: number;
  scareImageIndex?: number;
  onToggleJumpscareOff?: () => void;
  onToggleReduceFlashing?: () => void;
  onChangeVolumeLimit?: (next: number) => void;
  onExitHunter?: () => void;
}

const SCARE_IMAGES = [
  "/images/hunter_scare_entity.jpg",
  "/images/hunter_scare_mask.jpg",
];

export const HauntedAtmosphere: React.FC<HauntedAtmosphereProps> = ({
  active,
  flashTrigger = 0,
  jumpscareOff = false,
  reduceFlashing = false,
  volumeLimit = 0.7,
  scareTrigger = 0,
  scareImageIndex = 0,
  onToggleJumpscareOff,
  onToggleReduceFlashing,
  onChangeVolumeLimit,
  onExitHunter,
}) => {
  const [scareVisible, setScareVisible] = useState(false);
  const [localScareNonce, setLocalScareNonce] = useState(0);

  const effectiveScareTrigger = scareTrigger + localScareNonce;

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
      {/* Background atmospheric layer placed BEHIND UI controls (z-0 / low opacity so buttons stay 100% readable) */}
      <div
        className="fixed inset-0 pointer-events-none z-[1] overflow-hidden haunted-atmosphere"
        style={{ contain: "strict" }}
        aria-hidden="true"
      >
        {/* Dark atmospheric vignette — keeps center & buttons clear and legible */}
        <div
          className="fixed inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 45%, rgba(8,2,4,0.06) 0%, rgba(8,0,4,0.34) 72%, rgba(0,0,0,0.68) 100%)",
          }}
        />

        {/* Subtle eerie corridor phantom silhouette (never obscures buttons) */}
        <img
          src="/images/hunter_nightmare_abyss.jpg"
          alt=""
          className="hunter-backdrop-veil hunter-phantom-breathe"
          style={{ opacity: 0.22 }}
        />

        {/* Creeping dark fog bands along the bottom edges */}
        <div className="hunter-creeping-fog hunter-fog-a" style={{ opacity: 0.45 }} />

        {/* Thin crimson top rim + subtle drips */}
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

        {/* Light rising embers (reduced count for zero lag) */}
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

        {/* Edge-only shadow hunter eyes */}
        <div className="hunter-shadow-eyes hunter-eyes-left">
          <span className="hunter-eye hunter-eye-pale" />
          <span className="hunter-eye hunter-eye-red" />
        </div>
        <div className="hunter-shadow-eyes hunter-eyes-right">
          <span className="hunter-eye hunter-eye-red" />
          <span className="hunter-eye hunter-eye-red" />
        </div>

        {/* Gentle subtle glitch line only when reduceFlashing is OFF (never hides buttons) */}
        {!reduceFlashing && (
          <div className="hunter-glitch-bar" style={{ opacity: 0.25 }} />
        )}
      </div>

      {/* Sudden crisp jumpscare pop (fast strike, zero slow-motion, pointer-events-none) */}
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

      {/* Fast sharp jumpscare keyframes */}
      <style>{`
        @keyframes hunterScareSnap {
          0% { opacity: 0; transform: scale(1.38) rotate(-2deg); filter: contrast(1.85) brightness(1.15); }
          16% { opacity: 0.96; transform: scale(0.98) rotate(1deg); filter: contrast(1.9) brightness(1.05); }
          52% { opacity: 0.92; transform: scale(1.04) rotate(-0.8deg); filter: contrast(1.65) brightness(0.9); }
          100% { opacity: 0; transform: scale(0.88) rotate(0deg); filter: contrast(1.2) brightness(0.5); }
        }
      `}</style>

      {/* Compact Floating Hunter Safety & Instant Exit Controls */}
      <div
        className="fixed bottom-4 left-4 z-[90] flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-black/90 backdrop-blur-md px-3 py-2 text-[11px] text-rose-100 shadow-[0_8px_36px_rgba(0,0,0,0.9)]"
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
          onClick={() => playCreepyLaughter(0.88)}
          className="px-2 py-0.5 rounded border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/30 text-rose-100 text-[10px] font-semibold cursor-pointer"
          title="Play creepy ghost laughter (Hasi)"
        >
          Hasi
        </button>
        <button
          type="button"
          onClick={() => playHorrorScream(0.9)}
          className="px-2 py-0.5 rounded border border-rose-400/50 bg-rose-600/25 hover:bg-rose-600/45 text-rose-50 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
          title="Play horror scream / shriek (Cheekh)"
        >
          <Skull className="w-3 h-3" />
          <span>Cheekh</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playJumpscareSound(0.92);
            playHorrorScream(0.75);
            if (!jumpscareOff) setLocalScareNonce((n) => n + 1);
          }}
          className="px-2 py-0.5 rounded border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/35 text-amber-100 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
          title="Trigger sudden jumpscare + scream"
        >
          <Zap className="w-3 h-3" />
          <span>Scare</span>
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
