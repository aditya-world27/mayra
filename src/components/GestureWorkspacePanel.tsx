import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Cpu,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Grid,
  Hand,
  Keyboard,
  LayoutGrid,
  ListChecks,
  MessageSquare,
  OctagonX,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Terminal,
  Trash2,
} from "lucide-react";
import {
  gestureControlEngine,
  GestureEngineSnapshot,
  HAND_CONNECTIONS,
  SAFE_GESTURE_ACTIONS,
  SafeGestureAction,
} from "../lib/gestureControlEngine";
import type { ServerDiagnosticScan } from "../lib/selfHealingEngine";

type WorkspacePanelId =
  | "gesture"
  | "sysinfo"
  | "terminal"
  | "tasks"
  | "ai_chat"
  | "browser"
  | "keyboard";

interface PanelGeometry {
  id: WorkspacePanelId;
  title: string;
  visible: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface WorkspaceProfile {
  name: string;
  snapToGrid: boolean;
  panels: Record<WorkspacePanelId, PanelGeometry>;
}

interface GestureWorkspacePanelProps {
  helperConnected: boolean;
  scan: ServerDiagnosticScan | null;
  provider: string;
  onNavigateChat?: () => void;
  onOpenKeyboard?: () => void;
}

const GRID_SIZE = 20;
const PROFILES_KEY = "mayra_virtual_workspace_profiles_v1";

function snap(val: number, enabled: boolean): number {
  return enabled ? Math.round(val / GRID_SIZE) * GRID_SIZE : Math.round(val);
}

const DEFAULT_PANELS: Record<WorkspacePanelId, PanelGeometry> = {
  gesture: { id: "gesture", title: "Gesture Control", visible: true, x: 20, y: 20, w: 340, h: 280 },
  sysinfo: { id: "sysinfo", title: "System Info", visible: true, x: 380, y: 20, w: 280, h: 180 },
  terminal: { id: "terminal", title: "Workspace Log", visible: true, x: 380, y: 220, w: 360, h: 200 },
  tasks: { id: "tasks", title: "Tasks", visible: true, x: 20, y: 320, w: 340, h: 200 },
  ai_chat: { id: "ai_chat", title: "AI Conversation", visible: true, x: 680, y: 20, w: 280, h: 180 },
  browser: { id: "browser", title: "Browser Workspace", visible: false, x: 760, y: 220, w: 260, h: 200 },
  keyboard: { id: "keyboard", title: "Virtual Keyboard", visible: true, x: 380, y: 440, w: 360, h: 120 },
};

const PRESET_PROFILES: Record<string, WorkspaceProfile> = {
  Default: { name: "Default", snapToGrid: true, panels: DEFAULT_PANELS },
  Focus: {
    name: "Focus",
    snapToGrid: true,
    panels: {
      ...DEFAULT_PANELS,
      gesture: { ...DEFAULT_PANELS.gesture, visible: true, x: 20, y: 20, w: 340, h: 260 },
      tasks: { ...DEFAULT_PANELS.tasks, visible: true, x: 380, y: 20, w: 360, h: 260 },
      ai_chat: { ...DEFAULT_PANELS.ai_chat, visible: true, x: 20, y: 300, w: 340, h: 180 },
      sysinfo: { ...DEFAULT_PANELS.sysinfo, visible: false },
      terminal: { ...DEFAULT_PANELS.terminal, visible: false },
      browser: { ...DEFAULT_PANELS.browser, visible: false },
      keyboard: { ...DEFAULT_PANELS.keyboard, visible: false },
    },
  },
  Developer: {
    name: "Developer",
    snapToGrid: true,
    panels: {
      ...DEFAULT_PANELS,
      terminal: { ...DEFAULT_PANELS.terminal, visible: true, x: 20, y: 20, w: 420, h: 240 },
      sysinfo: { ...DEFAULT_PANELS.sysinfo, visible: true, x: 460, y: 20, w: 280, h: 240 },
      browser: { ...DEFAULT_PANELS.browser, visible: true, x: 20, y: 280, w: 340, h: 200 },
      gesture: { ...DEFAULT_PANELS.gesture, visible: true, x: 380, y: 280, w: 360, h: 260 },
      tasks: { ...DEFAULT_PANELS.tasks, visible: false },
      ai_chat: { ...DEFAULT_PANELS.ai_chat, visible: false },
      keyboard: { ...DEFAULT_PANELS.keyboard, visible: false },
    },
  },
};

function loadProfiles(): Record<string, WorkspaceProfile> {
  if (typeof window === "undefined") return PRESET_PROFILES;
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (!raw) return PRESET_PROFILES;
    const parsed = JSON.parse(raw) as Record<string, WorkspaceProfile>;
    return { ...PRESET_PROFILES, ...parsed };
  } catch {
    return PRESET_PROFILES;
  }
}

export const GestureWorkspacePanel: React.FC<GestureWorkspacePanelProps> = ({
  helperConnected,
  scan,
  provider,
  onNavigateChat,
  onOpenKeyboard,
}) => {
  const [gsnap, setGsnap] = useState<GestureEngineSnapshot>(() => gestureControlEngine.getSnapshot());
  const [profiles, setProfiles] = useState<Record<string, WorkspaceProfile>>(() => loadProfiles());
  const [activeProfileName, setActiveProfileName] = useState<string>("Default");
  const [panels, setPanels] = useState<Record<WorkspacePanelId, PanelGeometry>>(
    () => loadProfiles().Default?.panels || DEFAULT_PANELS
  );
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [newProfileName, setNewProfileName] = useState("");
  const [zOrder, setZOrder] = useState<WorkspacePanelId[]>([
    "gesture",
    "sysinfo",
    "terminal",
    "tasks",
    "ai_chat",
    "browser",
    "keyboard",
  ]);

  // Quick Workspace Tasks
  const [tasks, setTasks] = useState<Array<{ id: string; text: string; done: boolean }>>(() => {
    try {
      const raw = window.localStorage.getItem("mayra_ws_tasks_v1");
      return raw ? JSON.parse(raw) : [{ id: "t1", text: "Test MediaPipe hand tracking calibration", done: false }];
    } catch {
      return [];
    }
  });
  const [taskInput, setTaskInput] = useState("");
  const [logs, setLogs] = useState<string[]>([
    "[workspace] Simulated floating desktop canvas initialized (local CPU friendly).",
    "[privacy] Webcam gesture control is OFF by default.",
  ]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dragState = useRef<{
    id: WorkspacePanelId;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const pushLog = (msg: string) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    setLogs((prev) => [`[${time}] ${msg}`, ...prev].slice(0, 30));
  };

  useEffect(() => {
    const unsub = gestureControlEngine.subscribe(setGsnap);
    gestureControlEngine.setVideoConsumer((vid) => {
      if (videoRef.current && vid && vid.srcObject) {
        videoRef.current.srcObject = vid.srcObject;
        void videoRef.current.play().catch(() => {});
      } else if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    });
    const onCycle = () => {
      setZOrder((prev) => {
        if (prev.length < 2) return prev;
        return [...prev.slice(1), prev[0]];
      });
    };
    window.addEventListener("mayra:workspace-cycle-panel", onCycle);
    return () => {
      unsub();
      gestureControlEngine.setVideoConsumer(null);
      window.removeEventListener("mayra:workspace-cycle-panel", onCycle);
    };
  }, []);

  // Draw optional hand landmark skeleton onto lightweight canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!gsnap.settings.showLandmarks || !gsnap.cameraActive || gsnap.hands.length === 0) {
      return;
    }

    for (const hand of gsnap.hands) {
      const color = hand.handedness === "Left" ? "#34d399" : "#38bdf8";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = hand.landmarks[a];
        const pb = hand.landmarks[b];
        if (!pa || !pb) continue;
        const ax = (gsnap.settings.mirrorX ? 1 - pa.x : pa.x) * canvas.width;
        const ay = pa.y * canvas.height;
        const bx = (gsnap.settings.mirrorX ? 1 - pb.x : pb.x) * canvas.width;
        const by = pb.y * canvas.height;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.fillStyle = "#f8fafc";
      for (let i = 0; i < hand.landmarks.length; i++) {
        const p = hand.landmarks[i];
        const px = (gsnap.settings.mirrorX ? 1 - p.x : p.x) * canvas.width;
        const py = p.y * canvas.height;
        ctx.beginPath();
        ctx.arc(px, py, i === 8 || i === 4 ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [gsnap.hands, gsnap.cameraActive, gsnap.settings.showLandmarks, gsnap.settings.mirrorX]);

  // Drag / Resize handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragState.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      setPanels((prev) => {
        const cur = prev[d.id];
        if (d.mode === "move") {
          return {
            ...prev,
            [d.id]: {
              ...cur,
              x: Math.max(0, snap(d.origX + dx, snapToGrid)),
              y: Math.max(0, snap(d.origY + dy, snapToGrid)),
            },
          };
        }
        return {
          ...prev,
          [d.id]: {
            ...cur,
            w: Math.max(220, snap(d.origW + dx, snapToGrid)),
            h: Math.max(110, snap(d.origH + dy, snapToGrid)),
          },
        };
      });
    };
    const onUp = () => {
      dragState.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [snapToGrid]);

  const bringToFront = (id: WorkspacePanelId) => {
    setZOrder((prev) => [...prev.filter((x) => x !== id), id]);
  };

  const togglePanel = (id: WorkspacePanelId) => {
    setPanels((prev) => ({
      ...prev,
      [id]: { ...prev[id], visible: !prev[id].visible },
    }));
  };

  const saveCurrentProfile = (name?: string) => {
    const clean = (name || newProfileName || activeProfileName).trim();
    if (!clean) return;
    const next = {
      ...profiles,
      [clean]: { name: clean, snapToGrid, panels },
    };
    setProfiles(next);
    setActiveProfileName(clean);
    setNewProfileName("");
    try {
      window.localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
    } catch {}
    pushLog(`Saved workspace profile "${clean}".`);
  };

  const loadProfile = (name: string) => {
    const prof = profiles[name];
    if (!prof) return;
    setActiveProfileName(name);
    setSnapToGrid(prof.snapToGrid);
    setPanels(prof.panels);
    pushLog(`Loaded profile "${name}".`);
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim()) return;
    const next = [{ id: `t_${Date.now()}`, text: taskInput.trim(), done: false }, ...tasks];
    setTasks(next);
    setTaskInput("");
    try {
      window.localStorage.setItem("mayra_ws_tasks_v1", JSON.stringify(next));
    } catch {}
  };

  const toggleTask = (id: string) => {
    const next = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    setTasks(next);
    try {
      window.localStorage.setItem("mayra_ws_tasks_v1", JSON.stringify(next));
    } catch {}
  };

  const deleteTask = (id: string) => {
    const next = tasks.filter((t) => t.id !== id);
    setTasks(next);
    try {
      window.localStorage.setItem("mayra_ws_tasks_v1", JSON.stringify(next));
    } catch {}
  };

  const renderPanelContent = (id: WorkspacePanelId) => {
    switch (id) {
      case "gesture":
        return (
          <div className="space-y-2 text-[11px]">
            <div className="relative h-28 rounded-lg bg-slate-950/90 border border-sky-400/25 overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                muted
                playsInline
                className={`w-full h-full object-cover ${gsnap.cameraActive ? "opacity-55" : "hidden"} ${gsnap.settings.mirrorX ? "-scale-x-100" : ""}`}
              />
              <canvas
                ref={canvasRef}
                width={320}
                height={180}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
              {!gsnap.cameraActive && (
                <div className="text-center px-3 text-slate-400 space-y-1">
                  <CameraOff className="w-5 h-5 mx-auto opacity-50" />
                  <div>Webcam OFF (local CPU only, no recording)</div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5 tabular-nums">
              <div className="rounded bg-white/5 px-2 py-1">Hands: <strong>{gsnap.handsDetected} ({gsnap.primaryHand})</strong></div>
              <div className="rounded bg-white/5 px-2 py-1">Gesture: <strong className="capitalize">{gsnap.currentGesture.replace("_", " ")}</strong></div>
              <div className="rounded bg-white/5 px-2 py-1">FPS: <strong>{gsnap.fps}</strong> · {gsnap.avgInferenceMs}ms</div>
              <div className="rounded bg-white/5 px-2 py-1">Cursor: <strong>{gsnap.cursorActive ? `${Math.round(gsnap.cursorX)}%,${Math.round(gsnap.cursorY)}%` : "Idle"}</strong></div>
            </div>
            {gsnap.lastError && <div className="text-[10px] text-rose-300">{gsnap.lastError}</div>}
            {gsnap.lastActionLabel && <div className="text-[10px] text-sky-200 truncate">{gsnap.lastActionLabel}</div>}
          </div>
        );

      case "sysinfo":
        return (
          <div className="space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between"><span style={{ color: "var(--m-muted)" }}>Active AI</span><strong className="capitalize">{provider}</strong></div>
            <div className="flex justify-between"><span style={{ color: "var(--m-muted)" }}>Desktop Helper</span><strong>{helperConnected ? "Online" : "Offline"}</strong></div>
            <div className="flex justify-between"><span style={{ color: "var(--m-muted)" }}>Host Heap</span><strong>{scan ? `${scan.runtime.heapUsedMb}/${scan.runtime.heapTotalMb} MB` : "—"}</strong></div>
            <div className="flex justify-between"><span style={{ color: "var(--m-muted)" }}>CPU Load (1m)</span><strong>{scan ? `${scan.runtime.loadAvg1m} (${scan.runtime.cpuCores}c)` : "—"}</strong></div>
            <div className="flex justify-between"><span style={{ color: "var(--m-muted)" }}>Node Uptime</span><strong>{scan ? `${scan.runtime.uptimeSec}s` : "—"}</strong></div>
          </div>
        );

      case "terminal":
        return (
          <div className="h-full flex flex-col gap-1.5">
            <div className="flex-1 rounded bg-slate-950/90 border border-white/10 p-2 font-mono text-[10px] text-emerald-300 overflow-y-auto space-y-0.5">
              {logs.map((l, i) => (
                <div key={i} className="break-all">{l}</div>
              ))}
            </div>
            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
              Read-only event console (gestures cannot run destructive shell commands).
            </div>
          </div>
        );

      case "tasks":
        return (
          <div className="h-full flex flex-col gap-2 text-[11px]">
            <form onSubmit={addTask} className="flex gap-1.5">
              <input
                type="text"
                value={taskInput}
                onChange={(e) => setTaskInput(e.target.value)}
                placeholder="Add workspace task..."
                className="mayra-input flex-1 px-2 py-1 text-[11px]"
              />
              <button type="submit" className="mayra-accent-btn px-2 py-1 cursor-pointer" aria-label="Add task">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="flex-1 overflow-y-auto space-y-1">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-1.5 bg-white/5 rounded px-2 py-1">
                  <button
                    type="button"
                    onClick={() => toggleTask(t.id)}
                    className={`cursor-pointer ${t.done ? "text-emerald-400" : "text-slate-400"}`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                  <span className={`flex-1 truncate ${t.done ? "line-through opacity-55" : ""}`}>{t.text}</span>
                  <button type="button" onClick={() => deleteTask(t.id)} className="text-rose-400 cursor-pointer">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        );

      case "ai_chat":
        return (
          <div className="space-y-2 text-[11px]">
            <p style={{ color: "var(--m-muted)" }}>
              Jump straight to MAYRA&rsquo;s active conversation or trigger voice mode without duplicating chat state.
            </p>
            <button
              type="button"
              onClick={onNavigateChat}
              className="mayra-accent-btn w-full py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Open Active Chat</span>
            </button>
          </div>
        );

      case "browser":
        return (
          <div className="space-y-1.5 text-[11px]">
            {[
              { label: "GitHub", url: "https://github.com" },
              { label: "YouTube", url: "https://youtube.com" },
              { label: "Google Search", url: "https://google.com" },
            ].map((site) => (
              <a
                key={site.url}
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/10"
              >
                <span>{site.label}</span>
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
            ))}
          </div>
        );

      case "keyboard":
        return (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span style={{ color: "var(--m-muted)" }}>Uses existing MAYRA Virtual Keyboard (gesture-hover ready).</span>
            <button
              type="button"
              onClick={() => {
                if (onOpenKeyboard) onOpenKeyboard();
                else window.dispatchEvent(new CustomEvent("mayra:toggle-keyboard"));
              }}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Toggle</span>
            </button>
          </div>
        );
    }
  };

  const panelIcon: Record<WorkspacePanelId, React.ReactNode> = {
    gesture: <Hand className="w-3.5 h-3.5 text-sky-300" />,
    sysinfo: <Cpu className="w-3.5 h-3.5 text-emerald-300" />,
    terminal: <Terminal className="w-3.5 h-3.5 text-emerald-300" />,
    tasks: <ListChecks className="w-3.5 h-3.5 text-amber-300" />,
    ai_chat: <MessageSquare className="w-3.5 h-3.5 text-indigo-300" />,
    browser: <Globe className="w-3.5 h-3.5 text-cyan-300" />,
    keyboard: <Keyboard className="w-3.5 h-3.5 text-sky-300" />,
  };

  return (
    <div className="space-y-4">
      {/* Compact Gesture Control Dashboard Header */}
      <section className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--m-text)" }}>
              <Hand className="w-4 h-4 text-sky-300" />
              <span>Gesture Control &amp; Simulated Floating Workspace</span>
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Local MediaPipe Tasks Vision (CPU delegate, Apache-2.0, free) · Simulated floating panels inside MAYRA (not AR/holographic hardware).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-1 rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-200 text-[10px] font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              <span>Local Only · No Upload · OFF Default</span>
            </span>
            <button
              type="button"
              onClick={() => {
                gestureControlEngine.emergencyStop();
                pushLog("Emergency Stop halted webcam & gesture engine.");
              }}
              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span>Emergency Stop</span>
            </button>
          </div>
        </div>

        {/* Enable / Pause / Calibration Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
          {!gsnap.enabled ? (
            <button
              type="button"
              onClick={() => {
                pushLog("Requesting webcam permission for local MediaPipe CPU hand tracking...");
                void gestureControlEngine.start();
              }}
              className="mayra-accent-btn px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Enable Gesture Control</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  gestureControlEngine.stop();
                  pushLog("Gesture control stopped & webcam released.");
                }}
                className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer text-rose-300"
              >
                <CameraOff className="w-3.5 h-3.5" />
                <span>Disable Webcam</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  gsnap.status === "paused"
                    ? gestureControlEngine.resume()
                    : gestureControlEngine.pause()
                }
                className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {gsnap.status === "paused" ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{gsnap.status === "paused" ? "Resume" : "Pause"}</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={!gsnap.cameraActive}
            onClick={() => {
              const ok = gestureControlEngine.calibrateFromCurrentHand();
              pushLog(ok ? "Calibrated around current hand tip." : "Show index finger first to calibrate.");
            }}
            className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Calibrate Here</span>
          </button>
          <button
            type="button"
            onClick={() => gestureControlEngine.resetCalibration()}
            className="mayra-panel px-2.5 py-1.5 text-xs cursor-pointer"
            title="Reset Calibration"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <label className="flex items-center gap-1.5 text-[11px] ml-auto cursor-pointer" style={{ color: "var(--m-muted)" }}>
            <input
              type="checkbox"
              checked={gsnap.settings.showLandmarks}
              onChange={(e) => gestureControlEngine.updateSettings({ showLandmarks: e.target.checked })}
            />
            <span>Show landmarks</span>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] cursor-pointer" style={{ color: "var(--m-muted)" }}>
            <input
              type="checkbox"
              checked={gsnap.settings.mirrorX}
              onChange={(e) => gestureControlEngine.updateSettings({ mirrorX: e.target.checked })}
            />
            <span>Mirror X</span>
          </label>
        </div>

        {/* Sliders + Gesture Mappings (Compact CPU-friendly tuning) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t text-[11px]" style={{ borderColor: "var(--m-border)" }}>
          <label className="space-y-1">
            <span className="flex justify-between"><span>Sensitivity</span><span className="tabular-nums">{gsnap.settings.sensitivity.toFixed(2)}x</span></span>
            <input type="range" min={0.6} max={2.0} step={0.05} value={gsnap.settings.sensitivity} onChange={(e) => gestureControlEngine.updateSettings({ sensitivity: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="flex justify-between"><span>Smoothing</span><span className="tabular-nums">{Math.round(gsnap.settings.smoothing * 100)}%</span></span>
            <input type="range" min={0.1} max={0.85} step={0.05} value={gsnap.settings.smoothing} onChange={(e) => gestureControlEngine.updateSettings({ smoothing: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="flex justify-between"><span>Target FPS (CPU)</span><span className="tabular-nums">{gsnap.settings.targetFps} FPS</span></span>
            <input type="range" min={5} max={20} step={1} value={gsnap.settings.targetFps} onChange={(e) => gestureControlEngine.updateSettings({ targetFps: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="flex justify-between"><span>Confidence Gate</span><span className="tabular-nums">{Math.round(gsnap.settings.confidenceThreshold * 100)}%</span></span>
            <input type="range" min={0.4} max={0.9} step={0.05} value={gsnap.settings.confidenceThreshold} onChange={(e) => gestureControlEngine.updateSettings({ confidenceThreshold: Number(e.target.value) })} className="w-full" />
          </label>
        </div>

        {/* Customizable Safe Gesture Mappings */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-2 border-t text-[11px]" style={{ borderColor: "var(--m-border)" }}>
          {(["point", "pinch", "open_palm", "victory", "thumb_up"] as const).map((g) => (
            <label key={g} className="space-y-1">
              <span className="capitalize font-medium" style={{ color: "var(--m-muted)" }}>
                {g.replace("_", " ")}
              </span>
              <select
                value={gsnap.settings.mappings[g]}
                onChange={(e) =>
                  gestureControlEngine.updateSettings({
                    mappings: { ...gsnap.settings.mappings, [g]: e.target.value as SafeGestureAction },
                  })
                }
                className="mayra-input w-full px-2 py-1 text-[11px]"
              >
                {SAFE_GESTURE_ACTIONS.map((act) => (
                  <option key={act.id} value={act.id}>{act.label}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </section>

      {/* Workspace Toolbar: Profiles, Snap-to-Grid & Show/Hide Panels */}
      <div className="mayra-card p-3 flex flex-wrap items-center gap-2 text-[11px]">
        <LayoutGrid className="w-4 h-4 text-sky-300 shrink-0" />
        <select
          aria-label="Workspace profile"
          value={activeProfileName}
          onChange={(e) => loadProfile(e.target.value)}
          className="mayra-input px-2 py-1 text-[11px]"
        >
          {Object.keys(profiles).map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <input
          type="text"
          value={newProfileName}
          onChange={(e) => setNewProfileName(e.target.value)}
          placeholder="New profile..."
          className="mayra-input px-2 py-1 text-[11px] w-28"
        />
        <button
          type="button"
          onClick={() => saveCurrentProfile()}
          className="mayra-panel px-2.5 py-1 flex items-center gap-1 cursor-pointer"
        >
          <Save className="w-3 h-3" />
          <span>Save Layout</span>
        </button>
        <button
          type="button"
          onClick={() => setSnapToGrid((s) => !s)}
          className={`px-2.5 py-1 rounded border flex items-center gap-1 cursor-pointer ${
            snapToGrid ? "border-sky-400/50 bg-sky-500/15 text-sky-200" : "border-white/15 bg-white/5 text-slate-300"
          }`}
        >
          <Grid className="w-3 h-3" />
          <span>Snap: {snapToGrid ? "ON" : "OFF"}</span>
        </button>

        <div className="flex flex-wrap items-center gap-1 ml-auto">
          {(Object.keys(panels) as WorkspacePanelId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => togglePanel(id)}
              className={`px-2 py-1 rounded border text-[10px] flex items-center gap-1 cursor-pointer ${
                panels[id].visible
                  ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
                  : "border-white/10 bg-white/5 text-slate-400"
              }`}
            >
              {panels[id].visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{panels[id].title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Movable & Resizable Snap-to-Grid Simulated Floating Canvas */}
      <div
        className="relative w-full h-[600px] overflow-auto rounded-xl border border-sky-400/25 bg-slate-950/75"
        style={{
          backgroundImage: snapToGrid
            ? "radial-gradient(rgba(56,189,248,0.16) 1px, transparent 1px)"
            : undefined,
          backgroundSize: snapToGrid ? `${GRID_SIZE}px ${GRID_SIZE}px` : undefined,
        }}
      >
        {(Object.keys(panels) as WorkspacePanelId[]).map((id) => {
          const p = panels[id];
          if (!p.visible) return null;
          const zIndex = 10 + zOrder.indexOf(id);
          return (
            <div
              key={id}
              onPointerDown={() => bringToFront(id)}
              className="absolute rounded-xl border border-sky-400/35 bg-slate-900/90 shadow-xl flex flex-col overflow-hidden"
              style={{
                left: p.x,
                top: p.y,
                width: p.w,
                height: p.h,
                zIndex,
              }}
            >
              {/* Drag Titlebar */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  bringToFront(id);
                  dragState.current = {
                    id,
                    mode: "move",
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: p.x,
                    origY: p.y,
                    origW: p.w,
                    origH: p.h,
                  };
                }}
                className="px-3 py-1.5 bg-slate-950/85 border-b border-white/10 flex items-center justify-between gap-2 cursor-move select-none"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 truncate">
                  {panelIcon[id]}
                  <span className="truncate">{p.title}</span>
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => togglePanel(id)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label={`Hide ${p.title}`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 p-3 overflow-auto">{renderPanelContent(id)}</div>

              {/* Resize Handle */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  bringToFront(id);
                  dragState.current = {
                    id,
                    mode: "resize",
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: p.x,
                    origY: p.y,
                    origW: p.w,
                    origH: p.h,
                  };
                }}
                className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize"
                title="Resize panel"
              >
                <div className="w-2 h-2 border-r-2 border-b-2 border-sky-400/70 absolute right-1 bottom-1" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
