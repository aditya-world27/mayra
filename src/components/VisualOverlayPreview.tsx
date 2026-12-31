import React, { useEffect, useRef, useState } from "react";
import { X, ExternalLink, Sparkles } from "lucide-react";
import type {
  CursorState,
  ExplanationCardData,
  OverlayShape,
} from "../types/visualIntelligence";

export interface VisualOverlayPreviewProps {
  cursorEnabled: boolean;
  cursorAnimation: boolean;
  overlayEnabled: boolean;
  explanationEnabled: boolean;
  cursor?: CursorState;
  shapes?: OverlayShape[];
  card?: ExplanationCardData | null;
  onDismissCard?: () => void;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Isolated in-app visual overlay & smoothly gliding animated AI cursor layer.
 * Uses GPU-composited requestAnimationFrame transforms so movement is unmistakably smooth
 * and never blocks underlying clicks (pointer-events-none).
 */
export const VisualOverlayPreview: React.FC<VisualOverlayPreviewProps> = ({
  cursorEnabled,
  cursorAnimation,
  overlayEnabled,
  explanationEnabled,
  cursor,
  shapes = [],
  card = null,
  onDismissCard,
}) => {
  const showCursor = Boolean(cursorEnabled && cursor?.visible);
  const showShapes = Boolean(overlayEnabled && shapes.length > 0);
  const showCard = Boolean(explanationEnabled && card);

  const [renderPos, setRenderPos] = useState<{ x: number; y: number }>(() => ({
    x: cursor?.x ?? 120,
    y: cursor?.y ?? 120,
  }));
  const [trail, setTrail] = useState<Array<{ x: number; y: number; id: number }>>([]);
  const [rippleKey, setRippleKey] = useState<number>(0);

  const posRef = useRef<{ x: number; y: number }>({
    x: cursor?.x ?? 120,
    y: cursor?.y ?? 120,
  });
  const rafRef = useRef<number | null>(null);
  const trailSeqRef = useRef(0);

  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (!showCursor || !cursor) {
      setTrail([]);
      return;
    }

    const targetX = Math.max(20, Math.min(window.innerWidth - 36, cursor.x));
    const targetY = Math.max(20, Math.min(window.innerHeight - 36, cursor.y));

    if (!cursorAnimation) {
      posRef.current = { x: targetX, y: targetY };
      setRenderPos({ x: targetX, y: targetY });
      setTrail([]);
      setRippleKey((k) => k + 1);
      return;
    }

    const startX = posRef.current.x;
    const startY = posRef.current.y;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.hypot(dx, dy);

    if (dist < 2) {
      setRippleKey((k) => k + 1);
      return;
    }

    // Subtle perpendicular arc so cursor moves like a real pointer, never a stiff line
    const arcLift = Math.min(54, dist * 0.16) * (dx >= 0 ? -1 : 1);
    const nx = dist > 0 ? -dy / dist : 0;
    const ny = dist > 0 ? dx / dist : 0;
    const duration = Math.max(360, Math.min(820, 260 + dist * 0.72));
    const t0 = performance.now();
    let lastTrailTs = 0;

    const step = (now: number) => {
      const rawT = Math.min(1, (now - t0) / duration);
      const t = easeOutCubic(rawT);
      const arc = Math.sin(rawT * Math.PI) * arcLift;
      const x = startX + dx * t + nx * arc;
      const y = startY + dy * t + ny * arc;

      posRef.current = { x, y };
      setRenderPos({ x, y });

      if (now - lastTrailTs > 26) {
        lastTrailTs = now;
        trailSeqRef.current += 1;
        const id = trailSeqRef.current;
        setTrail((prev) => [...prev.slice(-14), { x, y, id }]);
      }

      if (rawT < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        posRef.current = { x: targetX, y: targetY };
        setRenderPos({ x: targetX, y: targetY });
        setRippleKey((k) => k + 1);
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cursor?.x, cursor?.y, cursor?.label, cursor?.visible, showCursor, cursorAnimation]);

  // Fade old trail dots after arrival
  useEffect(() => {
    if (trail.length === 0) return;
    const timer = window.setTimeout(() => {
      setTrail((prev) => prev.slice(Math.max(0, prev.length - 4)));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [trail.length]);

  if (!showCursor && !showShapes && !showCard && !overlayEnabled) {
    return null;
  }

  const trailPolyline = trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const glowColor = cursor?.glowColor || "#38bdf8";

  return (
    <div
      className="fixed inset-0 z-[150] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
    >
      {/* Subtle perimeter border frame confirming click-through Screen Overlay is active */}
      {overlayEnabled && (
        <div
          className="absolute inset-1.5 rounded-xl border border-sky-400/35 pointer-events-none"
          aria-hidden="true"
        >
          <div className="absolute top-2 left-3 px-2.5 py-0.5 rounded bg-slate-950/85 border border-sky-400/45 text-[10px] font-semibold tracking-wide text-sky-200 shadow-lg">
            AI Cursor Overlay ON · Click-through
          </div>
        </div>
      )}

      {/* Click-through highlight shapes + live SVG ribbon trail */}
      {(showShapes || trail.length > 1) && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <marker
              id="mayra-overlay-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="#34d399" />
            </marker>
          </defs>

          {showCursor && cursorAnimation && trail.length > 1 && (
            <polyline
              points={trailPolyline}
              fill="none"
              stroke={glowColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.55"
            />
          )}

          {showShapes &&
            shapes.map((shape, idx) => {
              const stroke = shape.color || "#38bdf8";
              if (shape.kind === "rect") {
                return (
                  <g key={`rect-${idx}`}>
                    <rect
                      x={shape.x ?? 80}
                      y={shape.y ?? 80}
                      width={shape.width ?? 180}
                      height={shape.height ?? 64}
                      rx={10}
                      fill={`${stroke}22`}
                      stroke={stroke}
                      strokeWidth={2.5}
                      strokeDasharray="8 4"
                    />
                    {shape.label && (
                      <text
                        x={(shape.x ?? 80) + 10}
                        y={Math.max(20, (shape.y ?? 80) - 8)}
                        fill={stroke}
                        fontSize="12"
                        fontWeight="700"
                      >
                        {shape.label}
                      </text>
                    )}
                  </g>
                );
              }
              if (shape.kind === "circle") {
                return (
                  <g key={`circle-${idx}`}>
                    <circle
                      cx={shape.cx ?? 200}
                      cy={shape.cy ?? 200}
                      r={shape.radius ?? 36}
                      fill={`${stroke}22`}
                      stroke={stroke}
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                    />
                    {shape.label && (
                      <text
                        x={shape.cx ?? 200}
                        y={(shape.cy ?? 200) - (shape.radius ?? 36) - 8}
                        textAnchor="middle"
                        fill={stroke}
                        fontSize="12"
                        fontWeight="700"
                      >
                        {shape.label}
                      </text>
                    )}
                  </g>
                );
              }
              return (
                <g key={`arrow-${idx}`}>
                  <line
                    x1={shape.x1 ?? 120}
                    y1={shape.y1 ?? 120}
                    x2={shape.x2 ?? 260}
                    y2={shape.y2 ?? 220}
                    stroke={shape.color || "#34d399"}
                    strokeWidth={2.5}
                    markerEnd="url(#mayra-overlay-arrow)"
                  />
                  {shape.label && (
                    <text
                      x={((shape.x1 ?? 120) + (shape.x2 ?? 260)) / 2}
                      y={((shape.y1 ?? 120) + (shape.y2 ?? 220)) / 2 - 10}
                      textAnchor="middle"
                      fill={shape.color || "#34d399"}
                      fontSize="12"
                      fontWeight="700"
                    >
                      {shape.label}
                    </text>
                  )}
                </g>
              );
            })}
        </svg>
      )}

      {/* Soft trail dots along the motion path */}
      {showCursor &&
        cursorAnimation &&
        trail.map((pt, i) => {
          const ratio = (i + 1) / (trail.length + 1);
          return (
            <div
              key={pt.id}
              className="absolute top-0 left-0 w-3 h-3 rounded-full"
              style={{
                backgroundColor: glowColor,
                opacity: ratio * 0.55,
                transform: `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(0.35 + ratio * 0.65).toFixed(2)})`,
              }}
            />
          );
        })}

      {/* Independent AI Cursor — smooth GPU transform + arrival ripple ring */}
      {showCursor && cursor && (
        <div
          className="absolute top-0 left-0 will-change-transform"
          style={{
            transform: `translate3d(${renderPos.x.toFixed(1)}px, ${renderPos.y.toFixed(1)}px, 0)`,
          }}
        >
          {/* Arrival ripple ring */}
          {rippleKey > 0 && (
            <div
              key={rippleKey}
              className="absolute -left-7 -top-7 w-14 h-14 rounded-full border-2 border-sky-300/90 animate-ping"
              style={{ animationIterationCount: 2, animationDuration: "0.7s" }}
              aria-hidden="true"
            />
          )}

          <div className="relative -translate-x-2 -translate-y-2 flex items-start gap-2">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center ring-2 ring-sky-300 bg-sky-400/25 shadow-[0_0_24px_rgba(56,189,248,0.75)]"
              aria-hidden="true"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3.5 2.5L20 10.5L12 12.8L9.2 20.5L3.5 2.5Z"
                  fill={glowColor}
                  stroke="#020617"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <circle cx="8.5" cy="7.5" r="1.4" fill="#ffffff" fillOpacity="0.9" />
              </svg>
            </div>
            {cursor.label && (
              <div className="px-3 py-1 rounded-lg text-xs font-bold bg-slate-950/95 text-sky-100 border border-sky-400/65 shadow-2xl whitespace-nowrap">
                {cursor.label}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Visual Explanation Card (only card close/links accept pointer events) */}
      {showCard && card && (
        <aside className="pointer-events-auto fixed bottom-24 right-6 w-80 max-w-[calc(100vw-2rem)] mayra-panel p-4 shadow-2xl border border-sky-400/35 bg-slate-950/95">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 shrink-0 text-[var(--m-accent)]" />
              <h4 className="text-sm font-semibold truncate text-[var(--m-text)]">{card.title}</h4>
            </div>
            {onDismissCard && (
              <button
                type="button"
                onClick={onDismissCard}
                className="p-1 rounded hover:bg-[var(--m-hover)] text-[var(--m-muted)] hover:text-[var(--m-text)] cursor-pointer"
                aria-label="Close explanation card"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="text-xs leading-relaxed text-[var(--m-muted)] mb-2.5">{card.summary}</p>
          {card.facts && card.facts.length > 0 && (
            <ul className="space-y-1 mb-2.5">
              {card.facts.slice(0, 4).map((fact, idx) => (
                <li key={idx} className="text-xs text-[var(--m-text)] flex gap-1.5">
                  <span className="text-[var(--m-accent)]">•</span>
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          )}
          {card.specs && card.specs.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5 mb-2.5">
              {card.specs.slice(0, 4).map((spec, idx) => (
                <div
                  key={idx}
                  className="px-2 py-1 rounded border border-[var(--m-border)] bg-[var(--m-card)]"
                >
                  <div className="text-[10px] uppercase tracking-wide text-[var(--m-muted)]">
                    {spec.label}
                  </div>
                  <div className="text-xs font-medium text-[var(--m-text)] truncate">
                    {spec.value}
                  </div>
                </div>
              ))}
            </div>
          )}
          {card.sources && card.sources.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--m-border)]">
              {card.sources.slice(0, 3).map((src, idx) => (
                <a
                  key={idx}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--m-accent)] hover:underline"
                >
                  {src.label}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          )}
        </aside>
      )}
    </div>
  );
};
