import React, { useEffect, useMemo, useState } from "react";
import { ShieldAlert, Volume2, X } from "lucide-react";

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

  useEffect(() => {
    if (!active || jumpscareOff || scareTrigger <= 0) {
      setScareVisible(false);
      return;
    }
    setScareVisible(true);
    const id = window.setTimeout(() => setScareVisible(false), 1250);
    return () => window.clearTimeout(id);
  }, [active, jumpscareOff, scareTrigger]);

  const bloodDrips = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: `${((i * 8.4 + 2.5) % 97).toFixed(1)}%`,
        height: `${36 + (i % 5) * 26}px`,
        width: `${2.5 + (i % 3) * 1.8}px`,
        delay: `${-((i * 1.2) % 6).toFixed(1)}s`,
        duration: `${(4.5 + (i % 4) * 1.2).toFixed(1)}s`,
      })),
    []
  );

  const ashEmbers = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        left: `${((i * 19 + 4) % 96).toFixed(1)}%`,
        size: `${2 + (i % 3) * 1.8}px`,
        delay: `${-((i * 0.8) % 8).toFixed(1)}s`,
        duration: `${(7.0 + (i % 5) * 1.4).toFixed(1)}s`,
      })),
    []
  );

  if (!active) return null;

  const scareSrc = SCARE_IMAGES[Math.abs(scareImageIndex) % SCARE_IMAGES.length];

  return (
    <>
      <div
        className="fixed inset-0 pointer-events-none z-40 overflow-hidden haunted-atmosphere"
        style={{ contain: "strict", willChange: "opacity" }}
        aria-hidden="true"
      >
        {/* Darker pitch-black dread layer */}
        <div
          className="fixed inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, rgba(8,2,4,0.28) 0%, rgba(4,0,2,0.72) 68%, rgba(0,0,0,0.92) 100%)",
          }}
        />

        {/* Looming bone-chilling pale-eyed corridor phantom (GPU-only breathe & slow drift) */}
        <img
          src="/images/hunter_nightmare_abyss.jpg"
          alt=""
          className="hunter-backdrop-veil hunter-phantom-breathe"
          style={{ opacity: 0.44, willChange: "transform, opacity" }}
        />

        {/* Heartbeat-pulsing crimson abyss dread glow */}
        <div className="haunted-spectral-glow hunter-heartbeat-pulse" />

        {/* Failing cursed hallway light subtle flicker blackout (hidden when reduceFlashing is ON) */}
        {!reduceFlashing && (
          <div
            className="fixed inset-0 bg-black hunter-light-flicker"
            style={{ opacity: 0, willChange: "opacity" }}
          />
        )}

        {/* Creeping dark fog bands along the bottom */}
        <div className="hunter-creeping-fog hunter-fog-a" />
        <div className="hunter-creeping-fog hunter-fog-b" />

        {/* Dripping blood-crimson top rim */}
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

        {/* Rising burning-ash / soul ember particles */}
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

        {/* Tight claustrophobic dread vignette */}
        <div className="haunted-static-vignette hunter-tight-vignette" />

        {/* Three piercing pairs of shadow-hunter eyes peering & snapping open */}
        <div className="hunter-shadow-eyes hunter-eyes-left">
          <span className="hunter-eye hunter-eye-pale" />
          <span className="hunter-eye hunter-eye-red" />
        </div>
        <div className="hunter-shadow-eyes hunter-eyes-right">
          <span className="hunter-eye hunter-eye-red" />
          <span className="hunter-eye hunter-eye-red" />
        </div>
        <div className="hunter-shadow-eyes hunter-eyes-center">
          <span className="hunter-eye hunter-eye-pale hunter-eye-wide" />
          <span className="hunter-eye hunter-eye-red hunter-eye-wide" />
        </div>

        {/* Scanlines + optional lightning/glitch (disabled when reduceFlashing is ON) */}
        <div className="haunted-scanlines" />
        {!reduceFlashing && (
          <>
            <div className="hunter-lightning-strike" />
            <div className="hunter-glitch-bar" />
            <div className="hunter-glitch-bar hunter-glitch-bar-2" />
          </>
        )}

        {/* Sudden activation terror flash */}
        {!reduceFlashing && flashTrigger > 0 && (
          <div key={flashTrigger} className="haunted-activation-flash hunter-scare-flash" />
        )}

        {/* Sudden zoom-out original scary image burst (jumpscare) */}
        {scareVisible && !jumpscareOff && (
          <div
            key={`scare-${scareTrigger}`}
            className="fixed inset-0 flex items-center justify-center bg-black/70"
            style={{
              animation: reduceFlashing
                ? "none"
                : "hunterScareZoom 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            }}
          >
            <img
              src={scareSrc}
              alt=""
              className="w-[min(88vw,780px)] h-[min(88vh,780px)] object-cover rounded-full opacity-90 shadow-[0_0_120px_rgba(180,20,30,0.85)]"
            />
          </div>
        )}
      </div>

      {/* Subtle inline keyframes for smooth GPU jumpscare zoom */}
      <style>{`
        @keyframes hunterScareZoom {
          0% { opacity: 0; transform: scale(0.72); filter: contrast(1.4) brightness(0.6); }
          14% { opacity: 0.96; transform: scale(1.18); filter: contrast(1.75) brightness(1.05); }
          75% { opacity: 0.82; transform: scale(1.52); filter: contrast(1.45) brightness(0.75); }
          100% { opacity: 0; transform: scale(1.85); filter: contrast(1.2) brightness(0.35); }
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
