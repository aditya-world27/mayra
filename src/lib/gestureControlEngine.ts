import type { FilesetResolver, HandLandmarker, NormalizedLandmark } from "@mediapipe/tasks-vision";

export type DetectedGesture =
  | "none"
  | "point"
  | "pinch"
  | "drag"
  | "open_palm"
  | "victory"
  | "thumb_up";

export type SafeGestureAction =
  | "none"
  | "move_cursor"
  | "left_click"
  | "drag"
  | "pause_control"
  | "toggle_keyboard"
  | "scroll_up"
  | "scroll_down"
  | "switch_next_panel"
  | "focus_workspace";

export type GestureEngineStatus =
  | "off"
  | "loading_model"
  | "requesting_camera"
  | "running"
  | "paused"
  | "permission_denied"
  | "model_error"
  | "stopped";

export interface GestureCalibration {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  calibratedAt: string | null;
}

export interface GestureSettings {
  sensitivity: number; // 0.6 to 2.0
  smoothing: number; // 0.1 to 0.85 (higher = smoother / slightly slower)
  confidenceThreshold: number; // 0.4 to 0.9
  targetFps: number; // 5 to 20 (CPU friendly default 12)
  actionCooldownMs: number; // 350 to 1500
  mirrorX: boolean;
  showLandmarks: boolean;
  preferredHand: "any" | "Left" | "Right";
  mappings: {
    point: SafeGestureAction;
    pinch: SafeGestureAction;
    open_palm: SafeGestureAction;
    victory: SafeGestureAction;
    thumb_up: SafeGestureAction;
  };
  calibration: GestureCalibration;
}

export interface TrackedHand {
  handedness: "Left" | "Right" | "Unknown";
  landmarks: Array<{ x: number; y: number; z: number }>;
  gesture: DetectedGesture;
  confidence: number;
}

export interface GestureEngineSnapshot {
  status: GestureEngineStatus;
  enabled: boolean;
  cameraActive: boolean;
  modelReady: boolean;
  handsDetected: number;
  primaryHand: "Left" | "Right" | "None";
  currentGesture: DetectedGesture;
  gestureConfidence: number;
  cursorActive: boolean;
  cursorX: number; // 0..100 viewport %
  cursorY: number; // 0..100 viewport %
  isPinching: boolean;
  isDragging: boolean;
  fps: number;
  avgInferenceMs: number;
  lastActionLabel: string | null;
  lastError: string | null;
  hands: TrackedHand[];
  settings: GestureSettings;
}

export interface GestureCursorEventDetail {
  xPct: number;
  yPct: number;
  pxX: number;
  pxY: number;
  gesture: DetectedGesture;
  clicked: boolean;
  dragging: boolean;
  hand: "Left" | "Right" | "None";
}

export const SAFE_GESTURE_ACTIONS: Array<{ id: SafeGestureAction; label: string }> = [
  { id: "none", label: "Disabled" },
  { id: "move_cursor", label: "Move Virtual Cursor" },
  { id: "left_click", label: "Left Click (UI Button / Key)" },
  { id: "drag", label: "Drag" },
  { id: "pause_control", label: "Pause Gesture Control" },
  { id: "toggle_keyboard", label: "Toggle Virtual Keyboard" },
  { id: "scroll_up", label: "Scroll Up" },
  { id: "scroll_down", label: "Scroll Down" },
  { id: "switch_next_panel", label: "Cycle Workspace Panel" },
  { id: "focus_workspace", label: "Bring Workspace Forward" },
];

const SETTINGS_KEY = "mayra_gesture_settings_v1";
const MEDIAPIPE_WASM_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const HAND_LANDMARKER_MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

export const DEFAULT_GESTURE_SETTINGS: GestureSettings = {
  sensitivity: 1.15,
  smoothing: 0.42,
  confidenceThreshold: 0.55,
  targetFps: 12,
  actionCooldownMs: 650,
  mirrorX: true,
  showLandmarks: true,
  preferredHand: "any",
  mappings: {
    point: "move_cursor",
    pinch: "left_click",
    open_palm: "pause_control",
    victory: "toggle_keyboard",
    thumb_up: "scroll_up",
  },
  calibration: {
    xMin: 0.15,
    xMax: 0.85,
    yMin: 0.15,
    yMax: 0.85,
    calibratedAt: null,
  },
};

// Standard 21-point hand skeleton connections
export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function loadSettings(): GestureSettings {
  if (typeof window === "undefined") return DEFAULT_GESTURE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_GESTURE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GestureSettings>;
    return {
      ...DEFAULT_GESTURE_SETTINGS,
      ...parsed,
      mappings: {
        ...DEFAULT_GESTURE_SETTINGS.mappings,
        ...(parsed.mappings || {}),
      },
      calibration: {
        ...DEFAULT_GESTURE_SETTINGS.calibration,
        ...(parsed.calibration || {}),
      },
    };
  } catch {
    return DEFAULT_GESTURE_SETTINGS;
  }
}

function saveSettings(s: GestureSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage quota errors
  }
}

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFingerExtended(lm: NormalizedLandmark[], tip: number, pip: number): boolean {
  return lm[tip].y < lm[pip].y - 0.025;
}

function classifyGesture(lm: NormalizedLandmark[]): { gesture: DetectedGesture; confidence: number } {
  if (!lm || lm.length < 21) return { gesture: "none", confidence: 0 };

  const palmSize = Math.max(0.08, dist2D(lm[0], lm[9]));
  const pinchDist = dist2D(lm[4], lm[8]) / palmSize;

  const indexExt = isFingerExtended(lm, 8, 6);
  const middleExt = isFingerExtended(lm, 12, 10);
  const ringExt = isFingerExtended(lm, 16, 14);
  const pinkyExt = isFingerExtended(lm, 20, 18);
  const thumbUp = lm[4].y < lm[3].y - 0.03 && lm[4].y < lm[2].y - 0.04;

  // 1. Pinch (thumb + index close together)
  if (pinchDist < 0.42) {
    const conf = Math.min(0.98, Math.max(0.55, 1 - pinchDist));
    return { gesture: "pinch", confidence: conf };
  }

  // 2. Open palm (all 4 fingers extended)
  if (indexExt && middleExt && ringExt && pinkyExt) {
    return { gesture: "open_palm", confidence: 0.9 };
  }

  // 3. Victory / Peace (index + middle up, ring + pinky down)
  if (indexExt && middleExt && !ringExt && !pinkyExt) {
    return { gesture: "victory", confidence: 0.88 };
  }

  // 4. Thumb up (thumb raised, other 4 curled)
  if (thumbUp && !indexExt && !middleExt && !ringExt && !pinkyExt) {
    return { gesture: "thumb_up", confidence: 0.85 };
  }

  // 5. Point (only index extended)
  if (indexExt && !middleExt && !ringExt && !pinkyExt) {
    return { gesture: "point", confidence: 0.92 };
  }

  return { gesture: "none", confidence: 0 };
}

class GestureControlEngine {
  private listeners = new Set<(snap: GestureEngineSnapshot) => void>();
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private landmarker: HandLandmarker | null = null;
  private rafId: number | null = null;
  private lastProcessTs = 0;
  private frameTimestamps: number[] = [];
  private inferSamples: number[] = [];
  private lastActionTs = 0;
  private pinchStartTs: number | null = null;
  private pinchClickedThisHold = false;
  private hotkeyAttached = false;
  private smoothX = 50;
  private smoothY = 50;
  private lastRawTip: { x: number; y: number } | null = null;
  private previewVideoCallback: ((video: HTMLVideoElement | null) => void) | null = null;

  private snap: GestureEngineSnapshot = {
    status: "off",
    enabled: false,
    cameraActive: false,
    modelReady: false,
    handsDetected: 0,
    primaryHand: "None",
    currentGesture: "none",
    gestureConfidence: 0,
    cursorActive: false,
    cursorX: 50,
    cursorY: 50,
    isPinching: false,
    isDragging: false,
    fps: 0,
    avgInferenceMs: 0,
    lastActionLabel: null,
    lastError: null,
    hands: [],
    settings: loadSettings(),
  };

  private emit() {
    const out: GestureEngineSnapshot = {
      ...this.snap,
      hands: [...this.snap.hands],
      settings: {
        ...this.snap.settings,
        mappings: { ...this.snap.settings.mappings },
        calibration: { ...this.snap.settings.calibration },
      },
    };
    for (const fn of this.listeners) {
      try {
        fn(out);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private patch(p: Partial<GestureEngineSnapshot>) {
    this.snap = { ...this.snap, ...p };
    this.emit();
  }

  public getSnapshot(): GestureEngineSnapshot {
    return { ...this.snap };
  }

  public subscribe(cb: (snap: GestureEngineSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.getSnapshot());
    return () => this.listeners.delete(cb);
  }

  public setVideoConsumer(cb: ((video: HTMLVideoElement | null) => void) | null): void {
    this.previewVideoCallback = cb;
    cb?.(this.videoEl);
  }

  public getVideoElement(): HTMLVideoElement | null {
    return this.videoEl;
  }

  public updateSettings(patch: Partial<GestureSettings>): void {
    const next: GestureSettings = {
      ...this.snap.settings,
      ...patch,
      mappings: {
        ...this.snap.settings.mappings,
        ...(patch.mappings || {}),
      },
      calibration: {
        ...this.snap.settings.calibration,
        ...(patch.calibration || {}),
      },
    };
    saveSettings(next);
    this.patch({ settings: next });
  }

  public calibrateFromCurrentHand(): boolean {
    if (!this.lastRawTip) return false;
    const cx = this.lastRawTip.x;
    const cy = this.lastRawTip.y;
    const halfSpan = 0.28;
    this.updateSettings({
      calibration: {
        xMin: Math.max(0.02, Math.min(0.45, cx - halfSpan)),
        xMax: Math.min(0.98, Math.max(0.55, cx + halfSpan)),
        yMin: Math.max(0.02, Math.min(0.45, cy - halfSpan)),
        yMax: Math.min(0.98, Math.max(0.55, cy + halfSpan)),
        calibratedAt: new Date().toISOString(),
      },
    });
    this.patch({ lastActionLabel: "Calibrated around your hand position." });
    return true;
  }

  public resetCalibration(): void {
    this.updateSettings({ calibration: { ...DEFAULT_GESTURE_SETTINGS.calibration } });
    this.patch({ lastActionLabel: "Calibration reset to default." });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey && e.shiftKey && e.key === "Escape" && this.snap.enabled) {
      e.preventDefault();
      this.emergencyStop("Emergency Stop hotkey (Ctrl+Shift+Esc) disabled gesture control.");
    }
  };

  public attachHotkey(): void {
    if (typeof window === "undefined" || this.hotkeyAttached) return;
    window.addEventListener("keydown", this.onKeyDown);
    this.hotkeyAttached = true;
  }

  private async ensureModel(): Promise<boolean> {
    if (this.landmarker) return true;
    this.patch({ status: "loading_model", lastError: null });
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await (vision.FilesetResolver as typeof FilesetResolver).forVisionTasks(
        MEDIAPIPE_WASM_CDN
      );
      this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: HAND_LANDMARKER_MODEL,
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: this.snap.settings.confidenceThreshold,
        minHandPresenceConfidence: this.snap.settings.confidenceThreshold,
        minTrackingConfidence: this.snap.settings.confidenceThreshold,
      });
      this.patch({ modelReady: true });
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? `MediaPipe hand model could not load (${err.message}). Check internet for first-time WASM/model download.`
          : "MediaPipe hand model failed to initialize.";
      this.patch({ status: "model_error", modelReady: false, enabled: false, lastError: msg });
      return false;
    }
  }

  public async start(): Promise<{ ok: boolean; error?: string }> {
    this.attachHotkey();
    if (this.snap.enabled && this.snap.cameraActive) {
      if (this.snap.status === "paused") {
        this.patch({ status: "running", lastActionLabel: "Gesture control resumed." });
      }
      return { ok: true };
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      const msg = "Webcam API (getUserMedia) is unavailable in this browser.";
      this.patch({ status: "permission_denied", enabled: false, lastError: msg });
      return { ok: false, error: msg };
    }

    // Load local MediaPipe CPU model first
    const modelOk = await this.ensureModel();
    if (!modelOk) {
      return { ok: false, error: this.snap.lastError || "Model failed to load." };
    }

    // Explicit webcam permission request — never silent, OFF by default
    this.patch({ status: "requesting_camera", lastError: null });
    try {
      const fps = Math.max(5, Math.min(20, this.snap.settings.targetFps));
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320, max: 640 },
          height: { ideal: 240, max: 480 },
          frameRate: { ideal: fps, max: fps },
          facingMode: "user",
        },
        audio: false,
      });
      this.stream = stream;

      const vid = document.createElement("video");
      vid.srcObject = stream;
      vid.muted = true;
      vid.playsInline = true;
      await vid.play();
      this.videoEl = vid;
      this.previewVideoCallback?.(vid);

      stream.getVideoTracks().forEach((t) => {
        t.addEventListener("ended", () => {
          this.stop("Webcam track ended.");
        });
      });

      this.frameTimestamps = [];
      this.inferSamples = [];
      this.patch({
        status: "running",
        enabled: true,
        cameraActive: true,
        lastError: null,
        lastActionLabel: "Gesture control active (local CPU processing).",
      });
      this.loop();
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? `Webcam permission denied or unavailable: ${err.message}`
          : "Webcam permission denied.";
      this.patch({
        status: "permission_denied",
        enabled: false,
        cameraActive: false,
        lastError: msg,
      });
      return { ok: false, error: msg };
    }
  }

  public pause(reason = "Gesture control paused."): void {
    if (this.snap.enabled && this.snap.status === "running") {
      this.patch({ status: "paused", cursorActive: false, isDragging: false, lastActionLabel: reason });
    }
  }

  public resume(): void {
    if (this.snap.enabled && this.snap.cameraActive && this.snap.status === "paused") {
      this.patch({ status: "running", lastActionLabel: "Gesture control resumed." });
    }
  }

  public stop(reason?: string): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      for (const t of this.stream.getTracks()) {
        try {
          t.stop();
        } catch {
          // Ignore
        }
      }
      this.stream = null;
    }
    if (this.videoEl) {
      try {
        this.videoEl.srcObject = null;
      } catch {
        // Ignore
      }
      this.videoEl = null;
      this.previewVideoCallback?.(null);
    }
    this.pinchStartTs = null;
    this.pinchClickedThisHold = false;
    this.lastRawTip = null;
    this.patch({
      status: reason ? "stopped" : "off",
      enabled: false,
      cameraActive: false,
      handsDetected: 0,
      primaryHand: "None",
      currentGesture: "none",
      gestureConfidence: 0,
      cursorActive: false,
      isPinching: false,
      isDragging: false,
      fps: 0,
      hands: [],
      lastActionLabel: reason || "Gesture control OFF — webcam released.",
    });
  }

  public emergencyStop(reason = "Emergency Stop: webcam & gesture control halted immediately."): void {
    this.stop(reason);
  }

  private dispatchSafeAction(action: SafeGestureAction, xPct: number, yPct: number, isDrag = false) {
    const now = performance.now();
    if (action === "none" || action === "move_cursor") return;

    const pxX = Math.round((xPct / 100) * window.innerWidth);
    const pxY = Math.round((yPct / 100) * window.innerHeight);

    if (action === "pause_control") {
      if (now - this.lastActionTs < this.snap.settings.actionCooldownMs * 1.4) return;
      this.lastActionTs = now;
      this.pause("Paused by Open Palm gesture.");
      return;
    }

    if (action === "left_click") {
      if (isDrag) return;
      if (now - this.lastActionTs < this.snap.settings.actionCooldownMs) return;
      this.lastActionTs = now;

      window.dispatchEvent(
        new CustomEvent<GestureCursorEventDetail>("mayra:gesture-cursor", {
          detail: { xPct, yPct, pxX, pxY, gesture: "pinch", clicked: true, dragging: false, hand: this.snap.primaryHand },
        })
      );

      // Safely trigger click only on non-password interactive elements inside MAYRA
      const el = document.elementFromPoint(pxX, pxY) as HTMLElement | null;
      if (el) {
        const isPassword = el instanceof HTMLInputElement && el.type === "password";
        if (!isPassword && el.closest("button, a, [role='button'], [data-gesture-clickable='true']")) {
          (el.closest("button, a, [role='button'], [data-gesture-clickable='true']") as HTMLElement).click();
        }
      }
      this.patch({ lastActionLabel: `Pinch click at (${Math.round(xPct)}%, ${Math.round(yPct)}%)` });
      return;
    }

    if (now - this.lastActionTs < this.snap.settings.actionCooldownMs * 1.5) return;
    this.lastActionTs = now;

    if (action === "toggle_keyboard") {
      window.dispatchEvent(new CustomEvent("mayra:toggle-keyboard"));
      this.patch({ lastActionLabel: "Victory gesture → Toggled Virtual Keyboard" });
    } else if (action === "scroll_up") {
      window.scrollBy({ top: -260, behavior: "smooth" });
      this.patch({ lastActionLabel: "Gesture → Scrolled Up" });
    } else if (action === "scroll_down") {
      window.scrollBy({ top: 260, behavior: "smooth" });
      this.patch({ lastActionLabel: "Gesture → Scrolled Down" });
    } else if (action === "switch_next_panel") {
      window.dispatchEvent(new CustomEvent("mayra:workspace-cycle-panel"));
      this.patch({ lastActionLabel: "Gesture → Cycled Workspace Panel" });
    } else if (action === "focus_workspace") {
      window.dispatchEvent(new CustomEvent("mayra:open-workspace"));
      this.patch({ lastActionLabel: "Gesture → Focused Workspace" });
    }
  }

  private loop = () => {
    if (!this.snap.enabled || !this.videoEl || !this.landmarker) return;
    this.rafId = window.requestAnimationFrame(this.loop);

    const now = performance.now();
    const minIntervalMs = 1000 / Math.max(5, Math.min(20, this.snap.settings.targetFps));
    if (now - this.lastProcessTs < minIntervalMs) return;
    if (this.videoEl.readyState < 2) return;

    this.lastProcessTs = now;
    const t0 = performance.now();
    let result;
    try {
      result = this.landmarker.detectForVideo(this.videoEl, now);
    } catch {
      return;
    }
    const inferMs = performance.now() - t0;
    this.inferSamples.push(inferMs);
    if (this.inferSamples.length > 15) this.inferSamples.shift();
    const avgInfer = Math.round(
      this.inferSamples.reduce((a, b) => a + b, 0) / Math.max(1, this.inferSamples.length)
    );

    this.frameTimestamps.push(now);
    while (this.frameTimestamps.length > 0 && now - this.frameTimestamps[0] > 1000) {
      this.frameTimestamps.shift();
    }
    const fps = this.frameTimestamps.length;

    const rawHands = result.landmarks || [];
    const handednessList = result.handednesses || [];
    const tracked: TrackedHand[] = rawHands.map((lm, i) => {
      const cat = handednessList[i]?.[0];
      const hName = cat?.categoryName === "Left" || cat?.categoryName === "Right" ? cat.categoryName : "Unknown";
      const cls = classifyGesture(lm);
      return {
        handedness: hName,
        landmarks: lm.map((p) => ({ x: p.x, y: p.y, z: p.z })),
        gesture: cls.confidence >= this.snap.settings.confidenceThreshold ? cls.gesture : "none",
        confidence: Math.round(cls.confidence * 100) / 100,
      };
    });

    if (tracked.length === 0) {
      this.pinchStartTs = null;
      this.pinchClickedThisHold = false;
      this.patch({
        handsDetected: 0,
        primaryHand: "None",
        currentGesture: "none",
        gestureConfidence: 0,
        cursorActive: false,
        isPinching: false,
        isDragging: false,
        fps,
        avgInferenceMs: avgInfer,
        hands: [],
      });
      return;
    }

    // Choose preferred hand if present
    const preferred = this.snap.settings.preferredHand;
    const primaryIdx =
      preferred === "any"
        ? 0
        : Math.max(0, tracked.findIndex((t) => t.handedness === preferred));
    const primary = tracked[primaryIdx];
    const primaryLm = rawHands[primaryIdx];
    const tip = primaryLm[8]; // index fingertip
    this.lastRawTip = { x: tip.x, y: tip.y };

    // Map calibrated coordinates + sensitivity + mirrorX -> viewport %
    const cal = this.snap.settings.calibration;
    const normX = (tip.x - cal.xMin) / Math.max(0.1, cal.xMax - cal.xMin);
    const normY = (tip.y - cal.yMin) / Math.max(0.1, cal.yMax - cal.yMin);
    const mirroredX = this.snap.settings.mirrorX ? 1 - normX : normX;
    const sens = this.snap.settings.sensitivity;
    const targetX = Math.max(2, Math.min(98, 50 + (mirroredX - 0.5) * 100 * sens));
    const targetY = Math.max(2, Math.min(98, 50 + (normY - 0.5) * 100 * sens));

    const alpha = 1 - Math.max(0.1, Math.min(0.85, this.snap.settings.smoothing));
    this.smoothX = this.smoothX + (targetX - this.smoothX) * alpha;
    this.smoothY = this.smoothY + (targetY - this.smoothY) * alpha;

    const gesture = primary.gesture;
    const isPinch = gesture === "pinch";
    let isDragging = false;
    let effectiveGesture: DetectedGesture = gesture;

    if (this.snap.status === "running") {
      if (isPinch) {
        if (this.pinchStartTs === null) {
          this.pinchStartTs = now;
          this.pinchClickedThisHold = false;
        } else if (now - this.pinchStartTs > 420) {
          isDragging = true;
          effectiveGesture = "drag";
        }
      } else {
        this.pinchStartTs = null;
        this.pinchClickedThisHold = false;
      }

      const movesCursor = gesture === "point" || gesture === "pinch";
      if (movesCursor) {
        const pxX = Math.round((this.smoothX / 100) * window.innerWidth);
        const pxY = Math.round((this.smoothY / 100) * window.innerHeight);

        // Reuse MAYRA's existing VisualOverlayPreview AI cursor!
        window.dispatchEvent(
          new CustomEvent("mayra:visual-point", {
            detail: {
              xPct: this.smoothX,
              yPct: this.smoothY,
              label: isDragging ? "Hand Drag" : isPinch ? "Hand Pinch" : `Hand (${primary.handedness})`,
              ts: Date.now(),
            },
          })
        );

        window.dispatchEvent(
          new CustomEvent<GestureCursorEventDetail>("mayra:gesture-cursor", {
            detail: {
              xPct: this.smoothX,
              yPct: this.smoothY,
              pxX,
              pxY,
              gesture: effectiveGesture,
              clicked: false,
              dragging: isDragging,
              hand: primary.handedness === "Unknown" ? "None" : primary.handedness,
            },
          })
        );
      }

      if (isPinch && !this.pinchClickedThisHold && !isDragging) {
        this.pinchClickedThisHold = true;
        this.dispatchSafeAction(this.snap.settings.mappings.pinch, this.smoothX, this.smoothY, false);
      } else if (gesture === "open_palm") {
        this.dispatchSafeAction(this.snap.settings.mappings.open_palm, this.smoothX, this.smoothY);
      } else if (gesture === "victory") {
        this.dispatchSafeAction(this.snap.settings.mappings.victory, this.smoothX, this.smoothY);
      } else if (gesture === "thumb_up") {
        this.dispatchSafeAction(this.snap.settings.mappings.thumb_up, this.smoothX, this.smoothY);
      }
    }

    this.patch({
      handsDetected: tracked.length,
      primaryHand: primary.handedness === "Unknown" ? "None" : primary.handedness,
      currentGesture: effectiveGesture,
      gestureConfidence: primary.confidence,
      cursorActive: this.snap.status === "running" && (gesture === "point" || gesture === "pinch"),
      cursorX: Math.round(this.smoothX * 10) / 10,
      cursorY: Math.round(this.smoothY * 10) / 10,
      isPinching: isPinch,
      isDragging,
      fps,
      avgInferenceMs: avgInfer,
      hands: tracked,
    });
  };
}

export const gestureControlEngine = new GestureControlEngine();
