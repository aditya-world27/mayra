import React, { useMemo } from "react";

interface HauntedAtmosphereProps {
  active: boolean;
  flashTrigger?: number;
}

export const HauntedAtmosphere: React.FC<HauntedAtmosphereProps> = ({
  active,
  flashTrigger = 0,
}) => {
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

  return (
    <div
      className="fixed inset-0 pointer-events-none z-40 overflow-hidden haunted-atmosphere"
      style={{ contain: "strict", willChange: "opacity" }}
      aria-hidden="true"
    >
      {/* Looming bone-chilling pale-eyed corridor phantom (GPU-only breathe & slow drift) */}
      <img
        src="/images/hunter_nightmare_abyss.jpg"
        alt=""
        className="hunter-backdrop-veil hunter-phantom-breathe"
        style={{ opacity: 0.36, willChange: "transform, opacity" }}
      />

      {/* Heartbeat-pulsing crimson abyss dread glow */}
      <div className="haunted-spectral-glow hunter-heartbeat-pulse" />

      {/* Failing cursed hallway light subtle flicker blackout */}
      <div
        className="fixed inset-0 bg-black hunter-light-flicker"
        style={{ opacity: 0, willChange: "opacity" }}
      />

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

      {/* Intense VHS horror scanlines + jagged crimson tear + periodic lightning flash */}
      <div className="haunted-scanlines" />
      <div className="hunter-lightning-strike" />
      <div className="hunter-glitch-bar" />
      <div className="hunter-glitch-bar hunter-glitch-bar-2" />

      {/* Sudden activation terror flash */}
      {flashTrigger > 0 && (
        <div key={flashTrigger} className="haunted-activation-flash hunter-scare-flash" />
      )}
    </div>
  );
};
