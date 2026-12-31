import React, { useEffect, useMemo, useState } from "react";
import { Moon, Volume2, VolumeX, X } from "lucide-react";
import hunterCinemaBackdrop from "../assets/images/hunter_cinema_backdrop_1798726235421.jpg";
import {
  setHunterEffectsEnabled,
  setHunterVolumeLimit,
  startHunterScareScheduler,
  stopAllHunterEffects,
  type HunterFrequency,
  type HunterIntensity,
} from "../lib/hauntedAudio";

interface HauntedAtmosphereProps {
  active: boolean;
  flashTrigger?: number;
  jumpscareOff?: boolean;
  reduceFlashing?: boolean;
  volumeLimit?: number;
  scareTrigger?: number;
  scareImageIndex?: number;
  muted?: boolean;
  isSpeaking?: boolean;
  effectsEnabled?: boolean;
  onToggleEffectsEnabled?: () => void;
  onToggleJumpscareOff?: () => void;
  onToggleReduceFlashing?: () => void;
  onChangeVolumeLimit?: (next: number) => void;
  onExitHunter?: () => void;
}

/**
 * Refined cinematic Hunter Mode atmosphere.
 * - No oversized central silhouette, no red perimeter overlays, no blood drips, no cartoon eyes, no glitch bars.
 * - Smooth opacity ON/OFF transition that unmounts completely when disabled (zero impact on Normal Mode).
 * - Optional, restrained ambient audio/visual effects with Master Effects toggle and Intensity control.
 */
export const HauntedAtmosphere: React.FC<HauntedAtmosphereProps> = ({
  active,
  jumpscareOff = true,
  reduceFlashing = false,
  volumeLimit = 0.5,
  muted = false,
  effectsEnabled = true,
  onToggleEffectsEnabled,
  onToggleReduceFlashing,
  onChangeVolumeLimit,
  onExitHunter,
}) => {
  const [shouldRender, setShouldRender] = useState(active);
  const [visible, setVisible] = useState(active);
  const [intensity, setIntensity] = useState<HunterIntensity>(() => {
    try {
      const saved = localStorage.getItem("mayra_hunter_intensity_v1");
      if (saved === "mild" || saved === "spooky" || saved === "intense") return saved;
    } catch {}
    return "mild";
  });
  const [frequency, setFrequency] = useState<HunterFrequency>(() => {
    try {
      const saved = localStorage.getItem("mayra_hunter_frequency_v1");
      if (saved === "rare" || saved === "normal" || saved === "frequent") return saved;
    } catch {}
    return "rare";
  });
  const [autoStopMins, setAutoStopMins] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [whisperCaption, setWhisperCaption] = useState<string>("");
  const [backdropLoaded, setBackdropLoaded] = useState(true);

  // Smooth cinematic fade-in / fade-out transition on Hunter Mode ON/OFF
  useEffect(() => {
    if (active) {
      setShouldRender(true);
      const raf = window.requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    setVisible(false);
    setWhisperCaption("");
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [active]);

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

  // Unified restrained atmospheric scheduler (pauses automatically during active speech inside hauntedAudio.ts)
  useEffect(() => {
    setHunterEffectsEnabled(active && effectsEnabled);
    setHunterVolumeLimit(volumeLimit);
    if (!active || muted || !effectsEnabled) {
      setWhisperCaption("");
      stopAllHunterEffects();
      return;
    }
    startHunterScareScheduler({
      volumeLimit,
      jumpscareOff,
      intensity,
      frequency,
      effectsEnabled,
      onEvent: (kind, phrase) => {
        if (kind === "whisper" && phrase) {
          setWhisperCaption(phrase);
        }
      },
    });
    return () => {
      stopAllHunterEffects();
    };
  }, [active, muted, effectsEnabled, volumeLimit, jumpscareOff, intensity, frequency]);

  useEffect(() => {
    if (!whisperCaption) return;
    const t = window.setTimeout(() => setWhisperCaption(""), 4500);
    return () => window.clearTimeout(t);
  }, [whisperCaption]);

  // Ultra-subtle slow dust motes (max 6 — never cluttered or distracting)
  const motes = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        left: `${14 + i * 14.5}%`,
        size: `${1.5 + (i % 2) * 1}px`,
        delay: `${-(i * 2.4).toFixed(1)}s`,
        duration: `${16 + (i % 3) * 4}s`,
      })),
    []
  );

  if (!shouldRender) return null;

  const backdropOpacity = !effectsEnabled
    ? 0.08
    : intensity === "mild"
      ? 0.16
      : intensity === "spooky"
        ? 0.24
        : 0.32;

  return (
    <>
      {/* Subtle cinematic dark atmosphere layer — never intercepts pointer events or obscures text */}
      <div
        className="fixed inset-0 pointer-events-none z-[1] overflow-hidden"
        style={{
          contain: "strict",
          opacity: visible ? 1 : 0,
          transition: "opacity 420ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        aria-hidden="true"
      >
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(180deg, #07080a 0%, #0b0d11 52%, #07080a 100%)",
          }}
        />
        {backdropLoaded && (
          <img
            src={hunterCinemaBackdrop}
            alt=""
            onError={() => setBackdropLoaded(false)}
            className={`absolute inset-0 w-full h-full object-cover ${
              reduceFlashing || !effectsEnabled ? "" : "hunter-cinematic-drift"
            }`}
            style={{
              opacity: backdropOpacity,
              filter: "saturate(0.35) contrast(1.08) brightness(0.65)",
              transition: "opacity 420ms ease",
            }}
          />
        )}
        {/* Soft neutral moonlight & deep slate vignette (zero harsh red border overlay) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 42%, rgba(12, 14, 18, 0.12) 0%, rgba(7, 8, 10, 0.56) 68%, rgba(4, 5, 7, 0.88) 100%)",
          }}
        />
        {/* Delicate bottom mist warmth */}
        {effectsEnabled && (
          <div
            className="absolute inset-x-0 bottom-0 h-[36vh]"
            style={{
              background:
                intensity === "intense"
                  ? "radial-gradient(ellipse at 50% 100%, rgba(92, 22, 34, 0.16), transparent 72%)"
                  : "radial-gradient(ellipse at 50% 100%, rgba(51, 65, 85, 0.12), transparent 72%)",
              transition: "background 400ms ease",
            }}
          />
        )}
        {/* Restrained slow floating dust motes (optional with effects) */}
        {effectsEnabled &&
          !reduceFlashing &&
          motes.map((m) => (
            <span
              key={m.id}
              className="hunter-dust-mote"
              style={{
                left: m.left,
                width: m.size,
                height: m.size,
                animationDelay: m.delay,
                animationDuration: m.duration,
              }}
            />
          ))}
      </div>

      {/* Quiet atmospheric caption only when an optional whisper cue triggers */}
      {whisperCaption && effectsEnabled && visible && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[65] pointer-events-none px-4 py-1.5 rounded-md bg-[#0b0d10]/85 border border-white/10 text-zinc-300 text-xs italic tracking-wide transition-opacity duration-300"
          aria-live="polite"
        >
          “{whisperCaption}”
        </div>
      )}

      {/* Minimal, non-obstructive Hunter Mode controls bar */}
      <div
        className="fixed bottom-4 left-4 z-[90] flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#0d0f13]/92 px-3 py-1.5 text-[11px] text-zinc-200 shadow-[0_8px_28px_rgba(0,0,0,0.65)]"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(8px)",
          transition: "opacity 280ms cubic-bezier(0.16, 1, 0.3, 1), transform 280ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        role="region"
        aria-label="Hunter Mode controls"
      >
        <span className="flex items-center gap-1.5 text-zinc-300 font-medium pr-1 border-r border-white/10 whitespace-nowrap shrink-0">
          <Moon className="w-3.5 h-3.5 text-rose-400/90" />
          <span>Hunter Mode</span>
        </span>

        <button
          type="button"
          onClick={() => onToggleEffectsEnabled?.()}
          className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            effectsEnabled
              ? "bg-white/10 text-zinc-100 hover:bg-white/15"
              : "bg-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
          }`}
          aria-pressed={effectsEnabled}
        >
          {effectsEnabled ? "Effects On" : "Effects Off"}
        </button>

        <select
          value={intensity}
          onChange={(e) => setIntensity(e.target.value as HunterIntensity)}
          className="px-2 py-1 rounded bg-[#14171d] border border-white/10 text-zinc-200 text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-500/60"
          aria-label="Atmosphere intensity"
        >
          <option value="mild">Subtle</option>
          <option value="spooky">Atmospheric</option>
          <option value="intense">Deep</option>
        </select>

        <select
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as HunterFrequency)}
          className="px-2 py-1 rounded bg-[#14171d] border border-white/10 text-zinc-200 text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-500/60"
          aria-label="Ambient cue frequency"
        >
          <option value="rare">Rare Cues</option>
          <option value="normal">Balanced</option>
          <option value="frequent">Frequent</option>
        </select>

        <label className="flex items-center gap-1.5 text-zinc-300 whitespace-nowrap shrink-0">
          {muted || !effectsEnabled ? (
            <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
          )}
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={volumeLimit}
            onChange={(e) => onChangeVolumeLimit?.(Number(e.target.value))}
            className="w-14 accent-rose-500/80 cursor-pointer"
            aria-label="Hunter ambient volume"
          />
          <span className="tabular-nums text-zinc-400 w-7">{Math.round(volumeLimit * 100)}%</span>
        </label>

        <select
          value={autoStopMins}
          onChange={(e) => setAutoStopMins(Number(e.target.value))}
          className="px-2 py-1 rounded bg-[#14171d] border border-white/10 text-zinc-200 text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-500/60"
          aria-label="Auto-exit timer"
        >
          <option value={0}>Timer Off</option>
          <option value={5}>Exit in 5m</option>
          <option value={15}>Exit in 15m</option>
          <option value={30}>Exit in 30m</option>
        </select>

        {remainingSec > 0 && (
          <span className="tabular-nums text-[11px] text-zinc-300">
            {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, "0")}
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleReduceFlashing?.()}
          className={`px-2 py-1 rounded text-[11px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            reduceFlashing
              ? "bg-white/10 text-zinc-100"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
          }`}
          aria-pressed={reduceFlashing}
        >
          {reduceFlashing ? "Motion Off" : "Reduce Motion"}
        </button>

        <button
          type="button"
          onClick={() => onExitHunter?.()}
          className="px-2.5 py-1 rounded bg-rose-900/70 hover:bg-rose-800/80 border border-rose-500/30 text-zinc-100 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <X className="w-3 h-3" />
          <span>Exit</span>
        </button>
      </div>
    </>
  );
};
