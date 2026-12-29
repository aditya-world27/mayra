import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type AiCoreState = "idle" | "listening" | "thinking" | "speaking" | "healing" | "alert";

interface MayraAiCore3DProps {
  state: AiCoreState;
  audioLevel?: number;
  size?: "compact" | "hero";
  label?: string;
  accentColor?: string;
}

const STATE_COLORS: Record<AiCoreState, string> = {
  idle: "#8b5cf6",
  listening: "#06b6d4",
  thinking: "#6366f1",
  speaking: "#a855f7",
  healing: "#f59e0b",
  alert: "#ef4444",
};

const STATE_LABELS: Record<AiCoreState, string> = {
  idle: "Standby",
  listening: "Listening",
  thinking: "Processing",
  speaking: "Speaking",
  healing: "Diagnosing",
  alert: "Attention Needed",
};

/**
 * Lightweight interactive 3D AI Core rendered directly with Three.js.
 * - Adapts speed, geometry pulse, and emissive color to real MAYRA state
 * - Respects prefers-reduced-motion and pauses when tab is hidden
 * - Falls back gracefully to a crisp vector emblem if WebGL is unavailable
 */
export const MayraAiCore3D: React.FC<MayraAiCore3DProps> = ({
  state,
  audioLevel = 0,
  size = "compact",
  label,
  accentColor,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<AiCoreState>(state);
  const audioRef = useRef<number>(audioLevel);
  const colorRef = useRef<string>(accentColor || STATE_COLORS[state]);
  const [webglFailed, setWebglFailed] = useState(false);

  stateRef.current = state;
  audioRef.current = Math.max(0, Math.min(1, audioLevel));
  colorRef.current = state === "idle" && accentColor ? accentColor : STATE_COLORS[state];

  const pxSize = size === "hero" ? 210 : 128;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(pxSize, pxSize);
      renderer.setClearColor(0x000000, 0);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);
    } catch {
      setWebglFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 4.4);

    // Core geodesic wireframe sphere
    const coreGeo = new THREE.IcosahedronGeometry(0.86, 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorRef.current),
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    scene.add(coreMesh);

    // Inner solid luminous core
    const innerGeo = new THREE.OctahedronGeometry(0.42, 1);
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorRef.current),
      transparent: true,
      opacity: 0.85,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    scene.add(innerMesh);

    // Orbital gyroscopic rings
    const ring1Geo = new THREE.TorusGeometry(1.18, 0.022, 12, 72);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorRef.current),
      transparent: true,
      opacity: 0.75,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI / 3;
    scene.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(1.42, 0.014, 10, 84);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorRef.current),
      transparent: true,
      opacity: 0.48,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI / 4;
    ring2.rotation.x = -Math.PI / 5;
    scene.add(ring2);

    // Subtle orbital particle shell
    const count = 54;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 1.58 + (i % 3) * 0.08;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const ptsMat = new THREE.PointsMaterial({
      color: new THREE.Color(colorRef.current),
      size: 0.055,
      transparent: true,
      opacity: 0.8,
    });
    const points = new THREE.Points(ptsGeo, ptsMat);
    scene.add(points);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.7;
      pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.7;
    };
    const onPointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
    };
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerleave", onPointerLeave);

    const targetColor = new THREE.Color(colorRef.current);
    const liveColor = new THREE.Color(colorRef.current);
    let rafId = 0;
    let t = 0;

    const renderFrame = () => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }
      const st = stateRef.current;
      const speedMult =
        st === "thinking"
          ? 2.6
          : st === "healing"
            ? 2.1
            : st === "speaking"
              ? 1.9
              : st === "listening"
                ? 1.4
                : st === "alert"
                  ? 1.8
                  : 0.65;
      if (!prefersReduced) {
        t += 0.012 * speedMult;
      }

      targetColor.set(colorRef.current);
      liveColor.lerp(targetColor, 0.08);
      coreMat.color.copy(liveColor);
      innerMat.color.copy(liveColor);
      ring1Mat.color.copy(liveColor);
      ring2Mat.color.copy(liveColor);
      ptsMat.color.copy(liveColor);

      const audioBoost =
        st === "listening" || st === "speaking" ? audioRef.current * 0.24 : 0;
      const pulse = prefersReduced ? 1 : 1 + Math.sin(t * 2.4) * 0.045 + audioBoost;

      coreMesh.scale.setScalar(pulse);
      innerMesh.scale.setScalar(1 + audioBoost * 0.8 + (prefersReduced ? 0 : Math.cos(t * 3.1) * 0.06));
      coreMesh.rotation.y = t * 0.7 + pointerX;
      coreMesh.rotation.x = t * 0.35 + pointerY;
      innerMesh.rotation.y = -t * 1.1;
      ring1.rotation.z = t * 0.9;
      ring1.rotation.x = Math.PI / 3 + Math.sin(t * 0.5) * 0.16 + pointerY * 0.4;
      ring2.rotation.y = Math.PI / 4 - t * 0.65 + pointerX * 0.4;
      points.rotation.y = -t * 0.25;

      renderer?.render(scene, camera);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      window.cancelAnimationFrame(rafId);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      coreGeo.dispose();
      coreMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      ptsGeo.dispose();
      ptsMat.dispose();
      renderer?.dispose();
    };
  }, [pxSize]);

  const activeColor = state === "idle" && accentColor ? accentColor : STATE_COLORS[state];

  return (
    <div className="flex flex-col items-center justify-center select-none shrink-0">
      <div
        ref={containerRef}
        style={{ width: pxSize, height: pxSize }}
        className="relative flex items-center justify-center"
        aria-label={`MAYRA AI Core status: ${label || STATE_LABELS[state]}`}
      >
        {webglFailed && (
          <svg
            width={pxSize}
            height={pxSize}
            viewBox="0 0 120 120"
            role="img"
            aria-label={label || STATE_LABELS[state]}
          >
            <circle cx="60" cy="60" r="46" fill="none" stroke={activeColor} strokeOpacity="0.45" strokeWidth="1.5" />
            <circle cx="60" cy="60" r="34" fill="none" stroke={activeColor} strokeOpacity="0.8" strokeWidth="2" strokeDasharray="10 6" />
            <polygon points="60,34 82,60 60,86 38,60" fill={activeColor} fillOpacity="0.3" stroke={activeColor} strokeWidth="1.5" />
          </svg>
        )}
      </div>
      <div className="text-[11px] font-medium mt-1 tabular-nums" style={{ color: "var(--m-muted)" }}>
        {label || STATE_LABELS[state]}
      </div>
    </div>
  );
};
