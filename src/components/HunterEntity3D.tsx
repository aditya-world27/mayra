import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { HunterEventKind, HunterIntensity } from "../lib/hauntedAudio";

interface HunterEntity3DProps {
  active: boolean;
  intensity: HunterIntensity;
  reduceFlashing: boolean;
  eventKind: HunterEventKind | null;
  eventNonce: number;
}

/**
 * Procedural 3D animated horror phantom built with Three.js.
 * Zero external assets, zero backdrop-filter over WebGL, full disposal on unmount,
 * and automatic software-GL pacing so it runs cleanly across real GPUs and headless environments.
 */
export const HunterEntity3D: React.FC<HunterEntity3DProps> = ({
  active,
  intensity,
  reduceFlashing,
  eventKind,
  eventNonce,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const eventStateRef = useRef<{ kind: HunterEventKind | null; triggeredAt: number; nonce: number }>({
    kind: null,
    triggeredAt: 0,
    nonce: 0,
  });
  const intensityRef = useRef<HunterIntensity>(intensity);
  const reduceFlashRef = useRef<boolean>(reduceFlashing);

  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    reduceFlashRef.current = reduceFlashing;
  }, [reduceFlashing]);

  useEffect(() => {
    if (eventNonce > 0 && eventKind && eventNonce !== eventStateRef.current.nonce) {
      eventStateRef.current = {
        kind: eventKind,
        triggeredAt: performance.now(),
        nonce: eventNonce,
      };
    }
  }, [eventKind, eventNonce]);

  useEffect(() => {
    if (!active) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      const probeCanvas = document.createElement("canvas");
      const glProbe = probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
      let rendererName = "";
      if (glProbe) {
        const dbg = glProbe.getExtension("WEBGL_debug_renderer_info");
        if (dbg) rendererName = String(glProbe.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
      }
      const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererName);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: isSoftwareGl ? "low-power" : "high-performance",
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x090205, 0.085);

      const camera = new THREE.PerspectiveCamera(
        42,
        Math.max(1, container.clientWidth || window.innerWidth) /
          Math.max(1, container.clientHeight || window.innerHeight),
        0.1,
        40
      );
      camera.position.set(0, 0.55, 6.2);
      camera.lookAt(0, 0.45, 0);

      // Subtle procedural studio environment for dark rim contrast
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.35;

      // Cold moonlight hemisphere + crimson horror rim + key spotlight
      const hemi = new THREE.HemisphereLight(0x4c5f8a, 0x1a0409, 0.65);
      scene.add(hemi);

      const rimLight = new THREE.DirectionalLight(0xff2347, 2.6);
      rimLight.position.set(-2.6, 3.2, -3.5);
      scene.add(rimLight);

      const moonLight = new THREE.DirectionalLight(0x9fb8ff, 1.1);
      moonLight.position.set(3.2, 4.0, 2.8);
      scene.add(moonLight);

      const eyeGlowLight = new THREE.PointLight(0xff1e42, 2.4, 7.5, 1.6);
      eyeGlowLight.position.set(0, 1.25, 0.9);
      scene.add(eyeGlowLight);

      // Track disposable resources
      const geometries: THREE.BufferGeometry[] = [];
      const materials: THREE.Material[] = [];
      const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
        geometries.push(g);
        return g;
      };
      const trackMat = <T extends THREE.Material>(m: T): T => {
        materials.push(m);
        return m;
      };

      // Shared PBR materials
      const cloakMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b0509,
          roughness: 0.92,
          metalness: 0.08,
          side: THREE.DoubleSide,
        })
      );
      const hoodTrimMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1f0810,
          roughness: 0.78,
          metalness: 0.16,
          side: THREE.DoubleSide,
        })
      );
      const boneMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd8cfc8,
          roughness: 0.62,
          metalness: 0.06,
        })
      );
      const voidMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x030001,
          roughness: 1.0,
          metalness: 0.0,
        })
      );
      const eyeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xff3b5c,
          emissive: 0xff1138,
          emissiveIntensity: 3.4,
          roughness: 0.15,
          metalness: 0.1,
        })
      );
      const haloMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x450a18,
          emissive: 0x7f1d2d,
          emissiveIntensity: 0.85,
          roughness: 0.5,
          metalness: 0.3,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        })
      );

      // Composite 12+ part horror phantom group
      const entity = new THREE.Group();
      scene.add(entity);

      // 1. Tattered billowing lower robe (LatheGeometry)
      const robePts = [
        new THREE.Vector2(0.02, -2.1),
        new THREE.Vector2(1.15, -2.05),
        new THREE.Vector2(0.92, -1.35),
        new THREE.Vector2(0.72, -0.55),
        new THREE.Vector2(0.56, 0.25),
        new THREE.Vector2(0.68, 0.72),
        new THREE.Vector2(0.42, 0.98),
      ];
      const robeGeo = trackGeo(new THREE.LatheGeometry(robePts, 28));
      // Subtle organic tatters around bottom hem
      const robePos = robeGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < robePos.count; i++) {
        const y = robePos.getY(i);
        if (y < -1.1) {
          const x = robePos.getX(i);
          const z = robePos.getZ(i);
          const angle = Math.atan2(z, x);
          const ripple = Math.sin(angle * 7.0) * 0.12 + Math.cos(angle * 11.0) * 0.08;
          robePos.setY(i, y + ripple * (-y - 1.1));
          robePos.setX(i, x * (1 + ripple * 0.22));
          robePos.setZ(i, z * (1 + ripple * 0.22));
        }
      }
      robeGeo.computeVertexNormals();
      const robeMesh = new THREE.Mesh(robeGeo, cloakMat);
      entity.add(robeMesh);

      // 2. Inner tattered shawl / mantle
      const mantleGeo = trackGeo(new THREE.ConeGeometry(0.96, 1.45, 18, 1, true));
      const mantleMesh = new THREE.Mesh(mantleGeo, hoodTrimMat);
      mantleMesh.position.set(0, 0.18, 0.02);
      entity.add(mantleMesh);

      // 3. Exposed skeletal ribs across upper torso (3 arcs)
      for (let r = 0; r < 3; r++) {
        const ribGeo = trackGeo(new THREE.TorusGeometry(0.28 - r * 0.03, 0.022, 8, 22, Math.PI));
        const rib = new THREE.Mesh(ribGeo, boneMat);
        rib.position.set(0, 0.36 - r * 0.16, 0.24);
        rib.rotation.x = 0.28;
        rib.rotation.z = Math.PI;
        entity.add(rib);
      }

      // 4. Sculpted Head & Hood group
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.24, 0.06);
      entity.add(headGroup);

      // Outer deep hood
      const hoodGeo = trackGeo(new THREE.SphereGeometry(0.56, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.72));
      const hood = new THREE.Mesh(hoodGeo, cloakMat);
      hood.rotation.x = -0.22;
      hood.scale.set(1.0, 1.18, 1.12);
      hood.position.set(0, 0.05, -0.06);
      headGroup.add(hood);

      // Shadowed inner cowl rim
      const cowlGeo = trackGeo(new THREE.TorusGeometry(0.41, 0.09, 10, 28));
      const cowl = new THREE.Mesh(cowlGeo, hoodTrimMat);
      cowl.position.set(0, 0.02, 0.22);
      cowl.scale.set(0.92, 1.18, 0.75);
      headGroup.add(cowl);

      // Pale gaunt skull mask inside the hood
      const skullGeo = trackGeo(new THREE.SphereGeometry(0.32, 22, 18));
      skullGeo.scale(0.86, 1.14, 0.92);
      const skull = new THREE.Mesh(skullGeo, boneMat);
      skull.position.set(0, -0.01, 0.14);
      headGroup.add(skull);

      // Hollow dark eye sockets
      const socketGeo = trackGeo(new THREE.SphereGeometry(0.082, 14, 12));
      socketGeo.scale(1.05, 0.85, 0.65);
      const leftSocket = new THREE.Mesh(socketGeo, voidMat);
      leftSocket.position.set(-0.12, 0.06, 0.37);
      const rightSocket = new THREE.Mesh(socketGeo, voidMat);
      rightSocket.position.set(0.12, 0.06, 0.37);
      headGroup.add(leftSocket, rightSocket);

      // Glowing crimson iris cores
      const irisGeo = trackGeo(new THREE.SphereGeometry(0.036, 12, 10));
      const leftEye = new THREE.Mesh(irisGeo, eyeMat);
      leftEye.position.set(-0.12, 0.06, 0.42);
      const rightEye = new THREE.Mesh(irisGeo, eyeMat);
      rightEye.position.set(0.12, 0.06, 0.42);
      headGroup.add(leftEye, rightEye);

      // Hollow screaming mouth cavity
      const mouthGeo = trackGeo(new THREE.SphereGeometry(0.095, 14, 12));
      mouthGeo.scale(0.75, 1.38, 0.55);
      const mouth = new THREE.Mesh(mouthGeo, voidMat);
      mouth.position.set(0, -0.17, 0.36);
      headGroup.add(mouth);

      // 5. Floating spectral crown / cracked halo behind hood
      const haloGeo = trackGeo(new THREE.RingGeometry(0.68, 0.78, 36));
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, 0.14, -0.35);
      headGroup.add(halo);

      // 6. Articulated Left & Right Reaching Arms with Clawed Hands
      const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 0.88, 12));
      const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.075, 0.84, 10));
      const clawGeo = trackGeo(new THREE.ConeGeometry(0.018, 0.24, 6));

      const buildArm = (side: -1 | 1) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.62, 0.66, 0.04);

        const sleeve = new THREE.Mesh(upperArmGeo, cloakMat);
        sleeve.position.set(0, -0.38, 0.08);
        sleeve.rotation.x = 0.25;
        shoulder.add(sleeve);

        const elbow = new THREE.Group();
        elbow.position.set(0, -0.78, 0.18);
        shoulder.add(elbow);

        const forearm = new THREE.Mesh(forearmGeo, hoodTrimMat);
        forearm.position.set(0, -0.34, 0.24);
        forearm.rotation.x = 0.78;
        elbow.add(forearm);

        const hand = new THREE.Group();
        hand.position.set(0, -0.62, 0.54);
        elbow.add(hand);

        // 4 curved clawed fingers
        for (let f = 0; f < 4; f++) {
          const finger = new THREE.Mesh(clawGeo, boneMat);
          const spread = (f - 1.5) * 0.045;
          finger.position.set(spread, -0.06, 0.1);
          finger.rotation.x = Math.PI * 0.55;
          finger.rotation.z = -spread * 2.2;
          hand.add(finger);
        }

        entity.add(shoulder);
        return { shoulder, elbow };
      };

      const leftArm = buildArm(-1);
      const rightArm = buildArm(1);

      // 7. Instanced drifting soul-ember particles surrounding the phantom
      const emberCount = isSoftwareGl ? 28 : 64;
      const emberGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
      const emberMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff3b5c,
          transparent: true,
          opacity: 0.78,
        })
      );
      const embers = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
      const emberSeeds = Array.from({ length: emberCount }, (_, i) => ({
        angle: (i / emberCount) * Math.PI * 2,
        radius: 1.05 + (i % 7) * 0.34,
        speed: 0.18 + (i % 5) * 0.06,
        yBase: -1.6 + (i % 11) * 0.35,
        phase: i * 0.77,
      }));
      scene.add(embers);
      const dummy = new THREE.Object3D();

      // Pointer parallax tracking (turns gaze smoothly toward cursor)
      let targetYaw = 0;
      let targetPitch = 0;
      const onPointerMove = (e: PointerEvent) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        targetYaw = THREE.MathUtils.clamp(nx * 0.42, -0.45, 0.45);
        targetPitch = THREE.MathUtils.clamp(ny * 0.18, -0.22, 0.22);
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });

      const onResize = () => {
        if (!renderer || !container) return;
        const w = Math.max(1, container.clientWidth || window.innerWidth);
        const h = Math.max(1, container.clientHeight || window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener("resize", onResize);

      let disposed = false;
      let rafId = 0;
      let timeoutId: number | null = null;
      const startTime = performance.now();

      const drawFrame = (now: number) => {
        if (disposed || !renderer) return;
        const t = (now - startTime) * 0.001;
        const curInt = intensityRef.current;
        const noFlash = reduceFlashRef.current;
        const baseScale = curInt === "mild" ? 0.84 : curInt === "spooky" ? 0.96 : 1.06;

        // Check active event reaction (lunge forward toward camera on laugh/scream/scare/whisper)
        const evt = eventStateRef.current;
        const elapsedEvt = evt.triggeredAt > 0 ? (now - evt.triggeredAt) * 0.001 : 99;
        let lunge = 0;
        let shake = 0;
        let eyeBoost = 0;
        let armReach = 0;
        let mouthOpen = 1.0;

        if (evt.kind && elapsedEvt >= 0 && elapsedEvt < 2.6) {
          const envelope =
            elapsedEvt < 0.32
              ? elapsedEvt / 0.32
              : Math.max(0, 1 - (elapsedEvt - 0.32) / 2.28);
          const smooth = envelope * envelope * (3 - 2 * envelope);
          if (evt.kind === "scare" || evt.kind === "scream") {
            lunge = smooth * (noFlash ? 2.1 : 3.25);
            shake = noFlash ? smooth * 0.06 : smooth * 0.16;
            eyeBoost = noFlash ? smooth * 1.4 : smooth * 4.5;
            armReach = smooth * 0.95;
            mouthOpen = 1.0 + smooth * 0.85;
          } else if (evt.kind === "laugh") {
            lunge = smooth * 1.65;
            shake = Math.sin(t * 26) * smooth * 0.12;
            eyeBoost = smooth * 2.2;
            armReach = smooth * 0.55;
            mouthOpen = 1.0 + Math.abs(Math.sin(t * 16)) * smooth * 0.7;
          } else if (evt.kind === "whisper") {
            lunge = smooth * 1.4;
            armReach = smooth * 0.35;
            eyeBoost = smooth * 1.6;
          } else {
            lunge = smooth * 0.9;
            eyeBoost = smooth * 1.0;
          }
        }

        // Base ambient distance + lunge forward toward viewer
        const baseZ = curInt === "mild" ? -1.4 : curInt === "spooky" ? -0.4 : 0.25;
        entity.position.set(
          Math.sin(t * 0.55) * 0.26 + (shake ? Math.sin(t * 42) * shake : 0),
          Math.sin(t * 0.95) * 0.14 + (evt.kind === "footsteps" && elapsedEvt < 2 ? Math.abs(Math.sin(t * 5.2)) * 0.08 : 0),
          baseZ + lunge
        );
        entity.scale.setScalar(baseScale);

        // Smooth head gaze + eerie tilt
        headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, targetYaw + Math.sin(t * 0.7) * 0.08, 0.08);
        headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, targetPitch + (lunge > 0.6 ? -0.14 : 0.06), 0.08);
        headGroup.rotation.z = Math.sin(t * 0.62) * 0.11 + (shake ? Math.cos(t * 36) * shake * 0.9 : 0);

        mouth.scale.set(0.75, 1.38 * mouthOpen, 0.55);
        eyeMat.emissiveIntensity = 3.0 + Math.sin(t * 2.8) * 0.5 + eyeBoost;
        eyeGlowLight.intensity = 2.2 + eyeBoost * 1.2;
        halo.rotation.z = t * 0.22;

        // Articulated arms reach forward as entity approaches
        const swayL = Math.sin(t * 1.1) * 0.1;
        const swayR = Math.cos(t * 1.0) * 0.1;
        leftArm.shoulder.rotation.x = -0.35 - armReach * 0.92 + swayL;
        leftArm.shoulder.rotation.z = -0.22 - armReach * 0.25;
        leftArm.elbow.rotation.x = -0.42 - armReach * 0.45;

        rightArm.shoulder.rotation.x = -0.35 - armReach * 0.92 + swayR;
        rightArm.shoulder.rotation.z = 0.22 + armReach * 0.25;
        rightArm.elbow.rotation.x = -0.42 - armReach * 0.45;

        // Update floating soul embers
        for (let i = 0; i < emberCount; i++) {
          const s = emberSeeds[i];
          const a = s.angle + t * s.speed;
          const ry = s.yBase + ((t * 0.28 + s.phase) % 3.2);
          dummy.position.set(
            Math.cos(a) * s.radius,
            ry - 0.5,
            Math.sin(a) * s.radius + baseZ * 0.5 + lunge * 0.35
          );
          dummy.rotation.set(t * 1.2 + i, t * 0.9, 0);
          const sc = 0.6 + Math.sin(t * 2.4 + s.phase) * 0.4;
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          embers.setMatrixAt(i, dummy.matrix);
        }
        embers.instanceMatrix.needsUpdate = true;

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          timeoutId = window.setTimeout(() => {
            if (!disposed) rafId = window.requestAnimationFrame(drawFrame);
          }, 80);
        } else {
          rafId = window.requestAnimationFrame(drawFrame);
        }
      };

      rafId = window.requestAnimationFrame(drawFrame);

      return () => {
        disposed = true;
        window.cancelAnimationFrame(rafId);
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("resize", onResize);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        envTex.dispose();
        pmrem.dispose();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      // Gracefully fail without crashing Hunter Mode UI if WebGL is completely disabled
      return () => {
        if (renderer) {
          try {
            renderer.dispose();
          } catch {}
        }
      };
    }
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 pointer-events-none z-[12] overflow-hidden"
      style={{ opacity: intensity === "mild" ? 0.55 : intensity === "spooky" ? 0.78 : 0.94 }}
      aria-hidden="true"
    />
  );
};
