import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export type AvatarAnimAction = "idle" | "dance" | "wave" | "spin" | "jump";

export interface MayraAvatar3DProps {
  action: AvatarAnimAction;
  audioLevel?: number;
  speaking?: boolean;
  hauntedMode?: boolean;
  onActionChange?: (action: AvatarAnimAction) => void;
  size?: number;
}

const _vecTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl = probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Original composite procedural 3D companion avatar built with Three.js.
 * - Uses 14+ distinct sculpted PBR parts (visor head, blinking eyes, audio mouth bar,
 *   torso + glowing chest core, articulated arms & legs, floating halo, shoulder fins, podium).
 * - Responds to voice & button commands: "dance", "dance band karo" (idle), "wave", "spin", "jump".
 * - Follows software-WebGL pacing (afterDraw) and full resource disposal on unmount.
 */
export const MayraAvatar3D: React.FC<MayraAvatar3DProps> = ({
  action,
  audioLevel = 0,
  speaking = false,
  hauntedMode = false,
  onActionChange,
  size = 260,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const actionRef = useRef<AvatarAnimAction>(action);
  const audioRef = useRef<number>(audioLevel);
  const speakingRef = useRef<boolean>(speaking);
  const hauntedRef = useRef<boolean>(hauntedMode);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  actionRef.current = action;
  audioRef.current = Math.max(0, Math.min(1, audioLevel));
  speakingRef.current = speaking;
  hauntedRef.current = hauntedMode;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 1.48, 4.9);
    camera.lookAt(0, 1.12, 0);

    // Studio PBR environment reflections (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-point warm/cool lighting rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
    keyLight.position.set(2.8, 4.6, 3.4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-2.6, 2.5, -3.2);
    scene.add(rimLight);

    // Shared PBR materials (varied roughness & metalness)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.34,
      metalness: 0.28,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.22,
      metalness: 0.82,
    });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x020617,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.45,
    });
    const podiumMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.65,
    });

    // Ground contact podium (grounded at y = 0)
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 0.08, 36), podiumMat);
    podium.position.y = 0.04;
    podium.receiveShadow = !isSoftwareGl;
    scene.add(podium);

    const podiumRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.018, 12, 48), accentMat);
    podiumRing.rotation.x = Math.PI / 2;
    podiumRing.position.y = 0.082;
    scene.add(podiumRing);

    // Root character group pivoted at ground center
    const root = new THREE.Group();
    root.position.y = 0.08;
    scene.add(root);

    // Pelvis / Hips pivot
    const hips = new THREE.Group();
    hips.position.y = 0.88;
    root.add(hips);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.18, 20), trimMat);
    pelvis.castShadow = !isSoftwareGl;
    hips.add(pelvis);

    // Legs (pivoted at hip joints)
    const legGeo = new THREE.CapsuleGeometry(0.085, 0.42, 8, 16);
    const footGeo = new THREE.BoxGeometry(0.18, 0.09, 0.28);

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.14, -0.05, 0);
    const leftLeg = new THREE.Mesh(legGeo, bodyMat);
    leftLeg.position.y = -0.34;
    const leftFoot = new THREE.Mesh(footGeo, trimMat);
    leftFoot.position.set(0, -0.68, 0.05);
    leftLegPivot.add(leftLeg, leftFoot);
    hips.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.14, -0.05, 0);
    const rightLeg = new THREE.Mesh(legGeo, bodyMat);
    rightLeg.position.y = -0.34;
    const rightFoot = new THREE.Mesh(footGeo, trimMat);
    rightFoot.position.set(0, -0.68, 0.05);
    rightLegPivot.add(rightLeg, rightFoot);
    hips.add(rightLegPivot);

    // Torso pivot
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.12;
    hips.add(torsoGroup);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.56, 24), bodyMat);
    chest.position.y = 0.28;
    chest.scale.set(1.06, 1, 0.78);
    chest.castShadow = !isSoftwareGl;
    torsoGroup.add(chest);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 10, 28), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.56;
    torsoGroup.add(collar);

    // Glowing audio-reactive chest core
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), accentMat);
    chestCore.position.set(0, 0.31, 0.24);
    torsoGroup.add(chestCore);

    // Floating shoulder fins (accent silhouette)
    const finGeo = new THREE.BoxGeometry(0.06, 0.22, 0.16);
    const leftFin = new THREE.Mesh(finGeo, accentMat);
    leftFin.position.set(-0.42, 0.49, -0.04);
    leftFin.rotation.z = 0.32;
    const rightFin = new THREE.Mesh(finGeo, accentMat);
    rightFin.position.set(0.42, 0.49, -0.04);
    rightFin.rotation.z = -0.32;
    torsoGroup.add(leftFin, rightFin);

    // Articulated Arms
    const upperArmGeo = new THREE.CapsuleGeometry(0.072, 0.24, 6, 14);
    const foreArmGeo = new THREE.CapsuleGeometry(0.062, 0.22, 6, 14);
    const cuffGeo = new THREE.TorusGeometry(0.068, 0.015, 8, 18);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.37, 0.48, 0);
    const leftUpper = new THREE.Mesh(upperArmGeo, trimMat);
    leftUpper.position.y = -0.18;
    const leftForePivot = new THREE.Group();
    leftForePivot.position.y = -0.34;
    const leftFore = new THREE.Mesh(foreArmGeo, bodyMat);
    leftFore.position.y = -0.16;
    const leftCuff = new THREE.Mesh(cuffGeo, accentMat);
    leftCuff.rotation.x = Math.PI / 2;
    leftCuff.position.y = -0.28;
    leftForePivot.add(leftFore, leftCuff);
    leftArmPivot.add(leftUpper, leftForePivot);
    torsoGroup.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.37, 0.48, 0);
    const rightUpper = new THREE.Mesh(upperArmGeo, trimMat);
    rightUpper.position.y = -0.18;
    const rightForePivot = new THREE.Group();
    rightForePivot.position.y = -0.34;
    const rightFore = new THREE.Mesh(foreArmGeo, bodyMat);
    rightFore.position.y = -0.16;
    const rightCuff = new THREE.Mesh(cuffGeo, accentMat);
    rightCuff.rotation.x = Math.PI / 2;
    rightCuff.position.y = -0.28;
    rightForePivot.add(rightFore, rightCuff);
    rightArmPivot.add(rightUpper, rightForePivot);
    torsoGroup.add(rightArmPivot);

    // Head pivot
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.62;
    torsoGroup.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 16), trimMat);
    neck.position.y = 0.02;
    headGroup.add(neck);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 22), bodyMat);
    helmet.position.y = 0.28;
    helmet.scale.set(1.06, 0.96, 0.98);
    helmet.castShadow = !isSoftwareGl;
    headGroup.add(helmet);

    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 18), visorMat);
    visor.position.set(0, 0.28, 0.09);
    visor.scale.set(0.95, 0.62, 0.72);
    headGroup.add(visor);

    // Expressive glowing eyes
    const eyeGeo = new THREE.CapsuleGeometry(0.024, 0.032, 4, 10);
    const leftEye = new THREE.Mesh(eyeGeo, accentMat);
    leftEye.position.set(-0.085, 0.30, 0.268);
    const rightEye = new THREE.Mesh(eyeGeo, accentMat);
    rightEye.position.set(0.085, 0.30, 0.268);
    headGroup.add(leftEye, rightEye);

    // Audio-reactive glowing mouth bar
    const mouthBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.018), accentMat);
    mouthBar.position.set(0, 0.215, 0.265);
    headGroup.add(mouthBar);

    // Floating side ear pods
    const earGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.06, 16);
    const leftEar = new THREE.Mesh(earGeo, trimMat);
    leftEar.rotation.z = Math.PI / 2;
    leftEar.position.set(-0.305, 0.28, 0);
    const rightEar = new THREE.Mesh(earGeo, trimMat);
    rightEar.rotation.z = Math.PI / 2;
    rightEar.position.set(0.305, 0.28, 0);
    headGroup.add(leftEar, rightEar);

    // Floating Halo Crown
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.016, 10, 40), accentMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.64, -0.02);
    headGroup.add(halo);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let spinAccum = 0;
    let lastBlinkAt = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const mode = actionRef.current;
      const audio = audioRef.current;
      const isSpeaking = speakingRef.current;
      const isHaunted = hauntedRef.current;

      // Color theme update (normal cyan vs Hunter crimson)
      const targetHex = isHaunted ? 0xff1e42 : isSpeaking ? 0x38bdf8 : 0x67e8f9;
      accentMat.color.setHex(targetHex);
      accentMat.emissive.setHex(isHaunted ? 0x990a24 : 0x0284c7);
      accentMat.emissiveIntensity = 1.05 + audio * 1.4 + (mode === "dance" ? 0.55 : 0);
      rimLight.color.setHex(targetHex);

      // Blinking eyes
      let eyeScaleY = 1;
      if (elapsed - lastBlinkAt > 3.6) {
        lastBlinkAt = elapsed;
      }
      const sinceBlink = elapsed - lastBlinkAt;
      if (sinceBlink < 0.14) {
        eyeScaleY = 0.12;
      }
      leftEye.scale.y = THREE.MathUtils.damp(leftEye.scale.y, eyeScaleY, 22, dt);
      rightEye.scale.y = THREE.MathUtils.damp(rightEye.scale.y, eyeScaleY, 22, dt);

      // Audio-reactive mouth & chest core
      const mouthTarget = isSpeaking ? 0.7 + audio * 2.8 : 0.65;
      mouthBar.scale.y = THREE.MathUtils.damp(mouthBar.scale.y, mouthTarget, 18, dt);
      mouthBar.scale.x = THREE.MathUtils.damp(mouthBar.scale.x, isSpeaking ? 0.9 + audio * 0.6 : 1, 12, dt);
      const coreScale = 1 + audio * 0.45 + (mode === "dance" ? Math.sin(elapsed * 12) * 0.15 : 0);
      chestCore.scale.setScalar(coreScale);
      chestCore.rotation.y += dt * (mode === "dance" ? 3.5 : 1.1);

      // Halo float & spin
      halo.position.y = 0.64 + Math.sin(elapsed * 2.6) * 0.03;
      halo.rotation.z += dt * (mode === "dance" ? 4.2 : 0.8);

      // Action animation targets
      let hipsY = 0.88 + Math.sin(elapsed * 2.1) * 0.025;
      let hipsRotZ = 0;
      let rootRotY = Math.sin(elapsed * 0.7) * 0.08;
      let torsoRotZ = 0;
      let torsoRotX = 0;
      let headRotZ = Math.sin(elapsed * 1.3) * 0.04;
      let headRotX = isSpeaking ? Math.sin(elapsed * 8) * 0.04 : 0;
      let lArmZ = 0.18;
      let lArmX = 0;
      let lForeX = -0.18;
      let rArmZ = -0.18;
      let rArmX = 0;
      let rForeX = -0.18;
      let lLegX = 0;
      let rLegX = 0;

      if (mode === "dance") {
        const beat = elapsed * 8.4;
        hipsY = 0.88 + Math.abs(Math.sin(beat)) * 0.13;
        hipsRotZ = Math.sin(beat * 0.5) * 0.18;
        rootRotY = Math.sin(beat * 0.5) * 0.38;
        torsoRotZ = -Math.sin(beat * 0.5) * 0.16;
        torsoRotX = Math.sin(beat) * 0.08;
        headRotZ = Math.sin(beat * 0.5 + 0.6) * 0.22;
        headRotX = Math.cos(beat) * 0.11;
        lArmZ = 1.25 + Math.sin(beat) * 0.65;
        lArmX = Math.cos(beat) * 0.45;
        lForeX = -0.75 + Math.sin(beat) * 0.35;
        rArmZ = -1.25 + Math.sin(beat) * 0.65;
        rArmX = -Math.cos(beat) * 0.45;
        rForeX = -0.75 - Math.sin(beat) * 0.35;
        lLegX = Math.sin(beat) * 0.24;
        rLegX = -Math.sin(beat) * 0.24;
      } else if (mode === "wave") {
        rArmZ = -2.25;
        rArmX = -0.2;
        rForeX = -0.55 + Math.sin(elapsed * 9) * 0.42;
        headRotZ = 0.1;
      } else if (mode === "spin") {
        spinAccum += dt * 4.4;
        rootRotY = spinAccum;
        lArmZ = 0.95;
        rArmZ = -0.95;
      } else if (mode === "jump") {
        const hop = Math.abs(Math.sin(elapsed * 5.2));
        hipsY = 0.88 + hop * 0.46;
        lArmZ = 1.85;
        rArmZ = -1.85;
        lLegX = -hop * 0.28;
        rLegX = -hop * 0.28;
      }

      if (mode !== "spin") {
        spinAccum = root.rotation.y;
      }

      // Smooth exponential damping so mode changes ("dance" <-> "dance band karo") never snap
      hips.position.y = THREE.MathUtils.damp(hips.position.y, hipsY, 10, dt);
      hips.rotation.z = THREE.MathUtils.damp(hips.rotation.z, hipsRotZ, 10, dt);
      root.rotation.y = mode === "spin" ? rootRotY : THREE.MathUtils.damp(root.rotation.y, rootRotY, 8, dt);
      torsoGroup.rotation.z = THREE.MathUtils.damp(torsoGroup.rotation.z, torsoRotZ, 10, dt);
      torsoGroup.rotation.x = THREE.MathUtils.damp(torsoGroup.rotation.x, torsoRotX, 10, dt);
      headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, headRotZ, 10, dt);
      headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, headRotX, 10, dt);
      leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, lArmZ, 10, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, lArmX, 10, dt);
      leftForePivot.rotation.x = THREE.MathUtils.damp(leftForePivot.rotation.x, lForeX, 10, dt);
      rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, rArmZ, 10, dt);
      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, rArmX, 10, dt);
      rightForePivot.rotation.x = THREE.MathUtils.damp(rightForePivot.rotation.x, rForeX, 10, dt);
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, lLegX, 10, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, rLegX, 10, dt);

      _vecTarget.set(0, 1.12, 0);
      camera.lookAt(_vecTarget);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      envTarget.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  const controls: Array<{ id: AvatarAnimAction; label: string }> = [
    { id: "dance", label: "Dance" },
    { id: "idle", label: "Stop Dance" },
    { id: "wave", label: "Wave" },
    { id: "spin", label: "Spin" },
    { id: "jump", label: "Jump" },
  ];

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="relative flex items-center justify-center rounded-full"
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        {webglUnavailable ? (
          <div className="w-44 h-44 rounded-full border border-sky-400/50 bg-slate-900 flex items-center justify-center text-center p-4 text-xs text-sky-200">
            WebGL unavailable — 3D Avatar paused
          </div>
        ) : (
          <div ref={mountRef} style={{ width: `${size}px`, height: `${size}px` }} />
        )}
      </div>

      {onActionChange && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {controls.map((c) => {
            const active = action === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onActionChange(c.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  active
                    ? "border-sky-400/70 bg-sky-500/25 text-sky-100"
                    : "border-white/15 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
