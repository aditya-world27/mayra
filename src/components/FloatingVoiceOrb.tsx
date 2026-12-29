import React, { useEffect, useRef, useState } from "react";
import { GripVertical, Mic, MicOff, PictureInPicture2, Square, X } from "lucide-react";
import { VoicePhase } from "../types/mayra";

interface DocPipApi {
  requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
  window?: Window | null;
}

export function isDocumentPipSupported(): boolean {
  return typeof window !== "undefined" && Boolean((window as unknown as { documentPictureInPicture?: DocPipApi }).documentPictureInPicture);
}

const ORB_POS_KEY = "mayra_floating_orb_pos_v1";

interface FloatingVoiceOrbProps {
  visible: boolean;
  aiName: string;
  phase: VoicePhase;
  audioLevel: number;
  isMuted: boolean;
  hauntedMode: boolean;
  pipWindow: Window | null;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onOpenVoicePage: () => void;
  onTogglePip: () => void;
  onEndCall: () => void;
}

/**
 * Syncs live voice orb visuals into the always-on-top Chrome Document Picture-in-Picture window
 * so the tiny circular ChatGPT-style orb floats over OTHER apps (Firefox, Terminal, VS Code, etc.).
 */
export function useFloatingVoicePip(state: {
  aiName: string;
  phase: VoicePhase;
  audioLevel: number;
  isMuted: boolean;
  hauntedMode: boolean;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onReturnToApp: () => void;
  onClose?: () => void;
}) {
  const pipRef = useRef<Window | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const paintPip = () => {
    const win = pipRef.current;
    if (!win || win.closed) return;
    const doc = win.document;
    const s = stateRef.current;
    const orb = doc.getElementById("mayra-pip-orb");
    const ring = doc.getElementById("mayra-pip-ring");
    const ring2 = doc.getElementById("mayra-pip-ring-2");
    const label = doc.getElementById("mayra-pip-label");
    const muteBtn = doc.getElementById("mayra-pip-mute");
    if (!orb || !ring || !label || !muteBtn) return;

    const lvl = Math.max(0, Math.min(1, s.audioLevel));
    const scale = s.isMuted ? 1 : 1 + lvl * 0.28;
    const scale2 = s.isMuted ? 1 : 1 + lvl * 0.42;
    ring.style.transform = `scale(${scale.toFixed(3)})`;
    if (ring2) ring2.style.transform = `scale(${scale2.toFixed(3)})`;
    label.textContent = s.isMuted
      ? "Muted"
      : s.phase === "speaking"
        ? "Speaking"
        : s.phase === "thinking"
          ? "Thinking..."
          : s.phase === "listening"
            ? "Listening"
            : s.aiName;
    muteBtn.textContent = s.isMuted ? "Unmute" : "Mute";

    if (s.hauntedMode) {
      doc.body.style.background = "#020104";
      orb.style.background =
        "radial-gradient(circle at 35% 30%, #ff4d6d 0%, #990a24 45%, #160208 82%, #020104 100%)";
      orb.style.boxShadow =
        "0 0 32px rgba(255, 30, 66, 0.85), inset 0 0 20px rgba(0, 240, 210, 0.45)";
      ring.style.borderColor = "rgba(255, 30, 66, 0.72)";
      if (ring2) ring2.style.borderColor = "rgba(0, 240, 210, 0.35)";
    } else if (s.isMuted) {
      doc.body.style.background = "#0d0d0d";
      orb.style.background =
        "radial-gradient(circle at 35% 30%, #52525b 0%, #27272a 60%, #18181b 100%)";
      orb.style.boxShadow = "0 0 16px rgba(244, 63, 94, 0.38)";
      ring.style.borderColor = "rgba(244, 63, 94, 0.5)";
      if (ring2) ring2.style.borderColor = "rgba(244, 63, 94, 0.2)";
    } else if (s.phase === "speaking") {
      doc.body.style.background = "#0d0d0d";
      orb.style.background =
        "radial-gradient(circle at 35% 30%, #ffffff 0%, #bae6fd 32%, #38bdf8 66%, #0c4a6e 100%)";
      orb.style.boxShadow = "0 0 34px rgba(56, 189, 248, 0.75)";
      ring.style.borderColor = "rgba(186, 230, 253, 0.78)";
      if (ring2) ring2.style.borderColor = "rgba(56, 189, 248, 0.35)";
    } else {
      doc.body.style.background = "#0d0d0d";
      orb.style.background =
        "radial-gradient(circle at 35% 30%, #ffffff 0%, #e2e8f0 38%, #64748b 78%, #1e293b 100%)";
      orb.style.boxShadow = "0 0 26px rgba(226, 232, 240, 0.42)";
      ring.style.borderColor = "rgba(255, 255, 255, 0.42)";
      if (ring2) ring2.style.borderColor = "rgba(255, 255, 255, 0.16)";
    }
  };

  useEffect(() => {
    paintPip();
  }, [state.phase, state.audioLevel, state.isMuted, state.hauntedMode, state.aiName]);

  useEffect(() => {
    return () => {
      try {
        pipRef.current?.close();
      } catch {}
      pipRef.current = null;
    };
  }, []);

  const openPip = async (): Promise<boolean> => {
    if (pipRef.current && !pipRef.current.closed) {
      try {
        pipRef.current.focus();
      } catch {}
      return true;
    }
    const api = (window as unknown as { documentPictureInPicture?: DocPipApi }).documentPictureInPicture;
    if (!api) return false;
    try {
      const pipWin = await api.requestWindow({ width: 190, height: 210 });
      pipRef.current = pipWin;
      const doc = pipWin.document;
      doc.title = `${stateRef.current.aiName} Voice`;
      doc.body.style.cssText =
        "margin:0;padding:12px;background:#0d0d0d;color:#f4f4f5;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;height:100vh;box-sizing:border-box;overflow:hidden;user-select:none;";

      const wrap = doc.createElement("div");
      wrap.style.cssText = "position:relative;width:102px;height:102px;display:flex;align-items:center;justify-content:center;cursor:pointer;";
      wrap.onclick = () => {
        window.focus();
        stateRef.current.onReturnToApp();
      };

      const ring2 = doc.createElement("div");
      ring2.id = "mayra-pip-ring-2";
      ring2.style.cssText =
        "position:absolute;inset:0;border-radius:9999px;border:1.5px solid rgba(255,255,255,0.18);transition:transform 110ms ease-out;";

      const ring = doc.createElement("div");
      ring.id = "mayra-pip-ring";
      ring.style.cssText =
        "position:absolute;inset:9px;border-radius:9999px;border:2px solid rgba(255,255,255,0.45);transition:transform 80ms linear;";

      const orb = doc.createElement("div");
      orb.id = "mayra-pip-orb";
      orb.style.cssText =
        "width:72px;height:72px;border-radius:9999px;transition:background 200ms ease,box-shadow 200ms ease;";

      wrap.appendChild(ring2);
      wrap.appendChild(ring);
      wrap.appendChild(orb);

      const label = doc.createElement("div");
      label.id = "mayra-pip-label";
      label.style.cssText = "font-size:11px;font-weight:600;color:#e4e4e7;letter-spacing:0.03em;";

      const controls = doc.createElement("div");
      controls.style.cssText = "display:flex;gap:6px;";

      const btnStyle =
        "border:1px solid rgba(255,255,255,0.18);background:#1f1f23;color:#f4f4f5;border-radius:9999px;padding:4px 11px;font-size:10px;font-weight:600;cursor:pointer;";

      const muteBtn = doc.createElement("button");
      muteBtn.id = "mayra-pip-mute";
      muteBtn.style.cssText = btnStyle;
      muteBtn.onclick = (e) => {
        e.stopPropagation();
        stateRef.current.onToggleMute();
      };

      const stopBtn = doc.createElement("button");
      stopBtn.textContent = "Stop";
      stopBtn.style.cssText = btnStyle;
      stopBtn.onclick = (e) => {
        e.stopPropagation();
        stateRef.current.onInterrupt();
      };

      controls.appendChild(muteBtn);
      controls.appendChild(stopBtn);

      doc.body.appendChild(wrap);
      doc.body.appendChild(label);
      doc.body.appendChild(controls);

      pipWin.addEventListener("pagehide", () => {
        pipRef.current = null;
        stateRef.current.onClose?.();
      });

      paintPip();
      return true;
    } catch {
      return false;
    }
  };

  const closePip = () => {
    try {
      pipRef.current?.close();
    } catch {}
    pipRef.current = null;
  };

  return { pipRef, openPip, closePip, isOpen: () => Boolean(pipRef.current && !pipRef.current.closed) };
}

export const FloatingVoiceOrb: React.FC<FloatingVoiceOrbProps> = ({
  visible,
  aiName,
  phase,
  audioLevel,
  isMuted,
  hauntedMode,
  pipWindow,
  onToggleMute,
  onInterrupt,
  onOpenVoicePage,
  onTogglePip,
  onEndCall,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const saved = JSON.parse(localStorage.getItem(ORB_POS_KEY) || "null") as { x?: number; y?: number } | null;
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
        return {
          x: Math.max(8, Math.min(window.innerWidth - 220, saved.x)),
          y: Math.max(8, Math.min(window.innerHeight - 76, saved.y)),
        };
      }
    } catch {}
    return null;
  });
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => {
        if (!prev) return null;
        return {
          x: Math.max(8, Math.min(window.innerWidth - 210, prev.x)),
          y: Math.max(8, Math.min(window.innerHeight - 76, prev.y)),
        };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false,
    };
    setDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) d.moved = true;
    const nextX = Math.max(8, Math.min(window.innerWidth - 210, d.origX + dx));
    const nextY = Math.max(8, Math.min(window.innerHeight - 72, d.origY + dy));
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    setDragging(false);
    setPos((curr) => {
      if (curr) {
        try {
          localStorage.setItem(ORB_POS_KEY, JSON.stringify(curr));
        } catch {}
      }
      return curr;
    });
    dragRef.current = null;
  };

  if (!visible) return null;

  const clamped = Math.max(0, Math.min(1, audioLevel));
  const scale = isMuted ? 1 : 1 + clamped * 0.22;
  const ring2Scale = isMuted ? 1 : 1 + clamped * 0.34;
  const statusShort = isMuted
    ? "Muted"
    : phase === "speaking"
      ? "Speaking"
      : phase === "thinking"
        ? "Thinking"
        : "Listening";

  const handleOrbClick = () => {
    if (dragRef.current?.moved) return;
    onOpenVoicePage();
  };

  return (
    <div
      ref={rootRef}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("[data-orb-action='true']")) return;
        handlePointerDown(e);
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={() => {
        const wasMoved = Boolean(dragRef.current?.moved);
        handlePointerUp();
        if (wasMoved) {
          dragRef.current = { startX: 0, startY: 0, origX: 0, origY: 0, moved: true };
          window.setTimeout(() => {
            if (dragRef.current?.startX === 0 && dragRef.current?.moved) {
              dragRef.current = null;
            }
          }, 80);
        }
      }}
      onPointerCancel={handlePointerUp}
      className={`fixed z-50 flex items-center gap-2 rounded-full border pl-1.5 pr-2 py-1.5 shadow-2xl select-none touch-none ${
        dragging ? "cursor-grabbing scale-[1.03]" : "cursor-grab transition-shadow"
      }`}
      style={{
        left: pos ? `${pos.x}px` : undefined,
        top: pos ? `${pos.y}px` : undefined,
        right: pos ? undefined : "20px",
        bottom: pos ? undefined : "80px",
        backgroundColor: hauntedMode ? "rgba(10, 2, 5, 0.96)" : "rgba(18, 18, 22, 0.94)",
        borderColor: hauntedMode ? "rgba(255, 30, 66, 0.68)" : "rgba(255, 255, 255, 0.16)",
        boxShadow: hauntedMode
          ? "0 10px 30px rgba(255, 30, 66, 0.35)"
          : phase === "speaking"
            ? "0 10px 32px rgba(56, 189, 248, 0.32)"
            : "0 12px 28px rgba(0, 0, 0, 0.55)",
      }}
    >
      {/* Drag Grip */}
      <span
        className="w-4 h-9 flex items-center justify-center text-zinc-400 shrink-0 pointer-events-none"
        aria-hidden="true"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </span>

      {/* Fluid Glowing Orb */}
      <button
        type="button"
        onClick={handleOrbClick}
        className="relative w-12 h-12 rounded-full flex items-center justify-center cursor-pointer shrink-0"
        title={`Tap to open ${aiName} Voice · Drag anywhere to move`}
      >
        <span
          className="absolute inset-0 rounded-full border transition-transform duration-100 pointer-events-none"
          style={{
            borderColor: hauntedMode
              ? "rgba(0, 240, 210, 0.38)"
              : phase === "speaking"
                ? "rgba(56, 189, 248, 0.38)"
                : "rgba(255, 255, 255, 0.16)",
            transform: `scale(${ring2Scale.toFixed(3)})`,
          }}
        />
        <span
          className="absolute inset-1 rounded-full border transition-transform duration-75 pointer-events-none"
          style={{
            borderColor: hauntedMode
              ? "rgba(255, 30, 66, 0.72)"
              : phase === "speaking"
                ? "rgba(186, 230, 253, 0.78)"
                : "rgba(255, 255, 255, 0.38)",
            transform: `scale(${scale.toFixed(3)})`,
          }}
        />
        <span
          className={`w-9 h-9 rounded-full ${hauntedMode ? "hunter-orb-pulse" : !isMuted ? "chatgpt-orb-breathe" : ""}`}
          style={{
            background: hauntedMode
              ? "radial-gradient(circle at 35% 30%, #ff4d6d 0%, #880a20 50%, #120207 100%)"
              : isMuted
                ? "radial-gradient(circle at 35% 30%, #52525b 0%, #27272a 70%, #18181b 100%)"
                : phase === "speaking"
                  ? "radial-gradient(circle at 35% 30%, #ffffff 0%, #bae6fd 35%, #38bdf8 72%, #0c4a6e 100%)"
                  : "radial-gradient(circle at 35% 30%, #ffffff 0%, #e4e4e7 40%, #71717a 80%, #27272a 100%)",
            boxShadow: hauntedMode
              ? "0 0 18px rgba(255, 30, 66, 0.75)"
              : phase === "speaking"
                ? "0 0 18px rgba(56, 189, 248, 0.65)"
                : "0 0 12px rgba(255, 255, 255, 0.25)",
          }}
        />
      </button>

      <div className="hidden sm:flex flex-col leading-tight pr-0.5 min-w-[56px]">
        <span className="text-[11px] font-semibold text-zinc-100 truncate">{aiName}</span>
        <span className="text-[10px] text-zinc-400">{statusShort}</span>
      </div>

      <div className="flex items-center gap-0.5 pr-0.5">
        <button
          type="button"
          data-orb-action="true"
          onClick={onToggleMute}
          className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/12 text-zinc-200 cursor-pointer"
          title={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted ? <MicOff className="w-3.5 h-3.5 text-rose-400" /> : <Mic className="w-3.5 h-3.5" />}
        </button>
        {(phase === "speaking" || phase === "thinking") && (
          <button
            type="button"
            data-orb-action="true"
            onClick={onInterrupt}
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/12 text-zinc-200 cursor-pointer"
            title="Stop"
          >
            <Square className="w-3 h-3 fill-current" />
          </button>
        )}
        {isDocumentPipSupported() && (
          <button
            type="button"
            data-orb-action="true"
            onClick={onTogglePip}
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/12 text-zinc-200 cursor-pointer"
            title={pipWindow && !pipWindow.closed ? "Close floating orb" : "Float orb over other apps"}
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          data-orb-action="true"
          onClick={onEndCall}
          className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-rose-500/25 text-rose-400 cursor-pointer"
          title="End voice call"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
