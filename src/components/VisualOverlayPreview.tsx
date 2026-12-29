import React, { useEffect, useState } from "react";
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

/**
 * Isolated in-app visual overlay preview & animated AI cursor layer.
 * Uses pointer-events-none so it never blocks existing chat, controls, or Floating Voice Orb.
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
  const [trail, setTrail] = useState<Array<{ x: number; y: number; id: number }>>([]);

  useEffect(() => {
    if (!cursorEnabled || !cursor?.visible || !cursorAnimation) {
      setTrail([]);
      return;
    }
    const stamp = Date.now() + Math.random();
    setTrail((prev) => [...prev.slice(-6), { x: cursor.x, y: cursor.y, id: stamp }]);
  }, [cursor?.x, cursor?.y, cursor?.visible, cursorEnabled, cursorAnimation]);

  const showCursor = Boolean(cursorEnabled && cursor?.visible);
  const showShapes = Boolean(overlayEnabled && shapes.length > 0);
  const showCard = Boolean(explanationEnabled && card);

  if (!showCursor && !showShapes && !showCard && !overlayEnabled) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[95] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
    >
      {/* Subtle perimeter border frame confirming click-through Screen Overlay is active */}
      {overlayEnabled && (
        <div
          className="absolute inset-1.5 rounded-xl border border-sky-400/35 pointer-events-none"
          aria-hidden="true"
        >
          <div className="absolute top-2 left-3 px-2 py-0.5 rounded bg-slate-950/80 border border-sky-400/40 text-[10px] font-medium tracking-wide text-sky-200">
            Overlay ON • Click-through
          </div>
        </div>
      )}

      {/* Click-through highlight shapes (rectangles, circles, arrows) */}
      {showShapes && (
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
          {shapes.map((shape, idx) => {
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
                  />
                  {shape.label && (
                    <text
                      x={(shape.x ?? 80) + 10}
                      y={Math.max(20, (shape.y ?? 80) - 8)}
                      fill={stroke}
                      fontSize="12"
                      fontWeight="600"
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
                      fontWeight="600"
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
                    fontWeight="600"
                  >
                    {shape.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {/* Soft trail dots for independent animated AI cursor */}
      {showCursor &&
        cursorAnimation &&
        trail.map((pt, i) => {
          const ratio = (i + 1) / (trail.length + 1);
          return (
            <div
              key={pt.id}
              className="absolute w-3 h-3 rounded-full bg-sky-400/55"
              style={{
                left: `${pt.x}px`,
                top: `${pt.y}px`,
                opacity: ratio * 0.5,
                transform: `translate(-50%, -50%) scale(${0.45 + ratio * 0.45})`,
              }}
            />
          );
        })}

      {/* Independent AI Cursor (Romies/OpenSkydive style — never moves physical mouse) */}
      {showCursor && cursor && (
        <div
          className={`absolute -translate-x-2 -translate-y-2 ${
            cursorAnimation ? "transition-[left,top] duration-500 ease-out" : ""
          }`}
          style={{ left: `${cursor.x}px`, top: `${cursor.y}px` }}
        >
          <div className="relative flex items-start gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center ring-2 ring-sky-400 bg-sky-400/20 shadow-lg shadow-sky-500/40"
              aria-hidden="true"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 3L19 10.5L11.8 12.6L9.4 19.8L4 3Z"
                  fill={cursor.glowColor || "#38bdf8"}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            {cursor.label && (
              <div className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-950/92 text-sky-100 border border-sky-400/50 shadow-xl whitespace-nowrap">
                {cursor.label}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Visual Explanation Card (only card close/links accept pointer events) */}
      {showCard && card && (
        <aside className="pointer-events-auto fixed bottom-24 right-6 w-80 max-w-[calc(100vw-2rem)] mayra-panel p-4 backdrop-blur-md shadow-2xl">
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
