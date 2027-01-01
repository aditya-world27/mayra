import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  Mic,
  MousePointer2,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Volume2,
  Wrench,
  X,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import {
  ALWAYS_ALLOW_CATEGORIES,
  AlwaysAllowCategory,
  loadPermissionPrefs,
  PERMISSION_PREFS_EVENT,
  PermissionPrefsState,
  savePermissionPrefs,
  setAutomationPermissionsEnabled,
} from "../lib/permissionPrefs";
import { loadMayraBrainConfig, saveMayraBrainConfig } from "../lib/mayraBrain";
import { playSoftTestTone, unlockSharedAudioContext } from "../lib/audioUnlock";
import { desktopBridge } from "../lib/desktopBridge";

export type GuideDoctorTab = "guide" | "permissions" | "doctor";

export interface FeatureGuideAndDoctorProps {
  open: boolean;
  initialTab?: GuideDoctorTab;
  onClose: () => void;
  onTryCursor: () => void;
  onOpenKeyboard: () => void;
  onOpenVision: () => void;
  onOpenVoices: () => void;
  onTryImageAnswer: () => void;
}

interface DoctorCheck {
  id: string;
  label: string;
  status: "ok" | "warn" | "error";
  detail: string;
  autoFixable?: boolean;
}

interface GuideItem {
  id: string;
  title: string;
  tag: string;
  icon: React.ReactNode;
  steps: string[];
  voiceHint: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const FeatureGuideAndDoctor: React.FC<FeatureGuideAndDoctorProps> = ({
  open,
  initialTab = "guide",
  onClose,
  onTryCursor,
  onOpenKeyboard,
  onOpenVision,
  onOpenVoices,
  onTryImageAnswer,
}) => {
  const [tab, setTab] = useState<GuideDoctorTab>(initialTab);
  const [prefs, setPrefs] = useState<PermissionPrefsState>(() => loadPermissionPrefs());
  const [checks, setChecks] = useState<DoctorCheck[]>([]);
  const [runningDoctor, setRunningDoctor] = useState(false);
  const [fixSummary, setFixSummary] = useState<string | null>(null);
  const [liveBrowserPerms, setLiveBrowserPerms] = useState<Record<string, string>>({});
  const [helperOnline, setHelperOnline] = useState(false);
  const [serverCaps, setServerCaps] = useState<Record<string, boolean> | null>(null);

  const probePermissionHealth = useCallback(async () => {
    const helperSnap = desktopBridge.getSnapshot();
    setHelperOnline(helperSnap.status === "connected" && !helperSnap.emergencyStopped);

    const browserMap: Record<string, string> = {};
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      for (const name of ["microphone", "camera", "notifications"] as const) {
        try {
          const st = await navigator.permissions.query({ name: name as PermissionName });
          browserMap[name] = st.state;
        } catch {
          browserMap[name] = "unknown";
        }
      }
    }
    setLiveBrowserPerms(browserMap);

    try {
      const r = await fetch("/api/permissions", { credentials: "include" });
      if (r.ok) {
        const data = (await r.json()) as { capabilities?: Record<string, unknown> };
        if (data.capabilities && typeof data.capabilities === "object") {
          const boolMap: Record<string, boolean> = {};
          for (const [k, v] of Object.entries(data.capabilities)) {
            if (typeof v === "boolean") boolMap[k] = v;
          }
          setServerCaps(boolMap);
        }
      }
    } catch {
      setServerCaps(null);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setPrefs(loadPermissionPrefs());
      void probePermissionHealth();
    }
  }, [open, initialTab, probePermissionHealth]);

  useEffect(() => {
    const sync = () => setPrefs(loadPermissionPrefs());
    window.addEventListener(PERMISSION_PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PERMISSION_PREFS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const runDiagnostics = useCallback(async () => {
    setRunningDoctor(true);
    setFixSummary(null);
    const out: DoctorCheck[] = [];

    // 1. Voice / Strict VAD check
    const brain = loadMayraBrainConfig();
    if (brain.humanVoiceOnly || brain.noiseSensitivity === "strict") {
      out.push({
        id: "vad",
        label: "Voice Mic Filter (VAD)",
        status: "warn",
        detail: `Strict filter active (humanVoiceOnly=${brain.humanVoiceOnly}, sensitivity=${brain.noiseSensitivity}) — quiet/Hindi voice drop ho sakti hai.`,
        autoFixable: true,
      });
    } else {
      out.push({
        id: "vad",
        label: "Voice Mic Filter (VAD)",
        status: "ok",
        detail: `Relaxed & ready (humanVoiceOnly=false, sensitivity=${brain.noiseSensitivity}).`,
      });
    }

    // 2. Always Allow Permissions check
    const p = loadPermissionPrefs();
    out.push({
      id: "perms",
      label: "Always Allow Permissions",
      status: p.alwaysAllowAll ? "ok" : "warn",
      detail: p.alwaysAllowAll
        ? "Always Allow ON — MAYRA baar-baar permission nahi mangegi."
        : "Prompt mode ON — toggle 'Always Allow All' to stop repeated prompts.",
      autoFixable: !p.alwaysAllowAll,
    });

    // 3. Hardware Devices (Mic & Phone Webcam)
    if (navigator.mediaDevices?.enumerateDevices) {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        const mics = list.filter((d) => d.kind === "audioinput").length;
        const cams = list.filter((d) => d.kind === "videoinput").length;
        out.push({
          id: "mic_hw",
          label: "Microphone Hardware",
          status: mics > 0 ? "ok" : "error",
          detail: mics > 0 ? `${mics} microphone device(s) detected.` : "No microphone found — connect headset/mic.",
        });
        out.push({
          id: "cam_hw",
          label: "Camera / Phone Webcam",
          status: cams > 0 ? "ok" : "warn",
          detail:
            cams > 0
              ? `${cams} camera device(s) ready (includes DroidCam/Iriun/USB if connected).`
              : "No camera detected yet. Connect phone via Iriun/DroidCam or USB.",
        });
      } catch {
        out.push({
          id: "mic_hw",
          label: "Media Devices",
          status: "warn",
          detail: "Browser blocked device listing until permission is granted.",
        });
      }
    }

    // 4. Backend Health Check
    try {
      const t0 = performance.now();
      const r = await fetch("/api/diagnostics/scan");
      const ms = Math.round(performance.now() - t0);
      out.push({
        id: "backend",
        label: "MAYRA Server & Self-Heal API",
        status: r.ok ? "ok" : "error",
        detail: r.ok ? `Healthy (${ms}ms).` : `HTTP ${r.status}`,
      });
    } catch {
      out.push({
        id: "backend",
        label: "MAYRA Server & Self-Heal API",
        status: "error",
        detail: "Server unreachable — check dev server or network.",
      });
    }

    // 4b. Multi-Agent Backend Check
    try {
      const t0 = performance.now();
      const r = await fetch("/api/ai/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId: "gemini", modelId: "gemini-3.5-flash-lite", systemInstruction: "Reply OK", prompt: "OK" }),
      });
      const ms = Math.round(performance.now() - t0);
      out.push({
        id: "multi_agent",
        label: "Multi-Agent Orchestrator API",
        status: r.ok ? "ok" : "warn",
        detail: r.ok ? `Gemini agent runner responding (${ms}ms).` : `HTTP ${r.status}`,
      });
    } catch {
      out.push({
        id: "multi_agent",
        label: "Multi-Agent Orchestrator API",
        status: "warn",
        detail: "Multi-Agent endpoint unreachable.",
      });
    }

    // 4c. Speaker Mute / Volume Check
    try {
      const mutedRaw = window.localStorage.getItem("mayra_voice_speaker_muted");
      const volRaw = window.localStorage.getItem("mayra_voice_volume");
      const isMuted = mutedRaw ? JSON.parse(mutedRaw) === true : false;
      const vol = volRaw ? Number(JSON.parse(volRaw)) : 0.9;
      if (isMuted || vol < 0.25) {
        out.push({
          id: "speaker_vol",
          label: "Speaker Mute / Volume",
          status: "warn",
          detail: isMuted ? "Speaker is MUTED in saved settings!" : `Volume is very low (${Math.round(vol * 100)}%).`,
          autoFixable: true,
        });
      } else {
        out.push({
          id: "speaker_vol",
          label: "Speaker Mute / Volume",
          status: "ok",
          detail: `Unmuted (${Math.round(vol * 100)}%).`,
        });
      }
    } catch {}

    // 5. Visual Image Search Check
    try {
      const t0 = performance.now();
      const r = await fetch("/api/visual-search?q=Taj%20Mahal");
      const ms = Math.round(performance.now() - t0);
      out.push({
        id: "visual_api",
        label: "Image Explanations API",
        status: r.ok ? "ok" : "warn",
        detail: r.ok ? `Live Wikipedia/image search ready (${ms}ms).` : `HTTP ${r.status}`,
      });
    } catch {
      out.push({
        id: "visual_api",
        label: "Image Explanations API",
        status: "warn",
        detail: "Visual search currently unreachable.",
      });
    }

    // 6. Voice Synthesis Check (/api/speak)
    try {
      const t0 = performance.now();
      const r = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Hi", voiceModel: "hindi_girl", language: "Hindi" }),
      });
      const ct = r.headers.get("content-type") || "";
      const ms = Math.round(performance.now() - t0);
      out.push({
        id: "tts_api",
        label: "Studio Voice Engine (/api/speak)",
        status: r.ok && ct.includes("audio") ? "ok" : "warn",
        detail:
          r.ok && ct.includes("audio")
            ? `Live studio audio working (${ms}ms).`
            : `Fallback TTS mode active (${ct || r.status}).`,
      });
    } catch {
      out.push({
        id: "tts_api",
        label: "Studio Voice Engine (/api/speak)",
        status: "warn",
        detail: "Network issue reaching /api/speak — browser voice fallback used.",
      });
    }

    // 7. Browser AudioContext Unlock Check (check shared unlocked context)
    try {
      const ctx = unlockSharedAudioContext();
      const state = ctx?.state || "unavailable";
      out.push({
        id: "audio_ctx",
        label: "Audio Output Engine",
        status: state === "running" ? "ok" : "warn",
        detail: state === "running" ? "Shared AudioContext active & unlocked." : "Click 'Auto-Fix All Problems' to unlock audio playback.",
        autoFixable: state !== "running",
      });
    } catch {
      out.push({
        id: "audio_ctx",
        label: "Audio Output Engine",
        status: "warn",
        detail: "AudioContext check skipped.",
      });
    }

    setChecks(out);
    setRunningDoctor(false);
  }, []);

  useEffect(() => {
    if (open && tab === "doctor" && checks.length === 0) {
      void runDiagnostics();
    }
  }, [open, tab, checks.length, runDiagnostics]);

  const handleAutoFixAll = async () => {
    const fixed: string[] = [];

    // Fix 1: Reset strict VAD / humanVoiceOnly so voice is always heard
    const brain = loadMayraBrainConfig();
    if (brain.humanVoiceOnly || brain.noiseSensitivity === "strict") {
      saveMayraBrainConfig({
        ...brain,
        humanVoiceOnly: false,
        noiseSensitivity: "sensitive",
        voiceAutoCutEnabled: false,
      });
      fixed.push("Strict mic filter disabled -> Sensitive mode");
    }

    // Fix 2: Unmute speakers, raise volume, clear TTS cooldown in live app state
    try {
      window.localStorage.setItem("mayra_voice_speaker_muted", JSON.stringify(false));
      window.localStorage.setItem("mayra_voice_volume", JSON.stringify(0.92));
      window.dispatchEvent(new CustomEvent("mayra:auto-fix-applied"));
      fixed.push("Speakers unmuted (92%) & TTS cooldown reset");
    } catch {}

    // Fix 3: Enable centralized Automation Permissions for safe actions
    const p = loadPermissionPrefs();
    if (!p.automationEnabled || !p.alwaysAllowAll) {
      const next = setAutomationPermissionsEnabled(true);
      setPrefs(next);
      fixed.push("Automation Permissions enabled for ordinary actions");
    }

    // Fix 4: Unlock shared AudioContext & play soft confirmation chime
    if (playSoftTestTone(0.16)) {
      fixed.push("Audio unlocked (confirmation chime played)");
    }

    // Fix 5: Re-trigger healthy cursor overlay demo
    window.dispatchEvent(new CustomEvent("mayra:visual-demo"));
    fixed.push("AI Cursor & overlay refreshed");

    setFixSummary(`Auto-fixed ${fixed.length} item(s): ${fixed.join(" · ")}`);
    await runDiagnostics();
  };

  if (!open) return null;

  const guides: GuideItem[] = [
    {
      id: "cursor",
      title: "AI Animated Cursor",
      tag: "Updated",
      icon: <MousePointer2 className="w-4 h-4 text-sky-300" />,
      steps: [
        "Dashboard par 'Test AI Cursor' button dabao ya bolo 'test cursor'.",
        "Cursor smooth curved path + ribbon trail + ripple ring ke saath screen par glide karega.",
        "Hataane ke liye bolo 'hide cursor'.",
      ],
      voiceHint: "test cursor / cursor dikhao",
      actionLabel: "Try AI Cursor",
      onAction: () => {
        onClose();
        onTryCursor();
      },
    },
    {
      id: "vkey",
      title: "MAYRA Virtual Keyboard",
      tag: "New",
      icon: <Keyboard className="w-4 h-4 text-emerald-300" />,
      steps: [
        "Dashboard chip 'Virtual Keyboard' click karo ya bolo 'keyboard kholo'.",
        "Koi bhi phrase likhne ke liye bolo: 'type hello mayra' — keys live glow hongi & AI Cursor sath move karega!",
        "Send dabao to seedha chat mein bhej dega.",
      ],
      voiceHint: "keyboard kholo / type namaste",
      actionLabel: "Open Keyboard",
      onAction: () => {
        onClose();
        onOpenKeyboard();
      },
    },
    {
      id: "phone_cam",
      title: "Phone Webcam Vision (Ankhe)",
      tag: "New",
      icon: <Eye className="w-4 h-4 text-cyan-300" />,
      steps: [
        "Phone & PC mein Iriun Webcam ya DroidCam install karke USB/Wi-Fi se connect karo.",
        "'Phone Vision' kholkar camera dropdown se phone select karo.",
        "'Start Camera' dabao phir 'Look & Explain' ya 'Auto-Scan' on karo.",
      ],
      voiceHint: "phone camera kholo / ankhe kholo",
      actionLabel: "Open Phone Vision",
      onAction: () => {
        onClose();
        onOpenVision();
      },
    },
    {
      id: "voices15",
      title: "15 Voices + Clear Hunter Mode",
      tag: "Updated",
      icon: <Volume2 className="w-4 h-4 text-violet-300" />,
      steps: [
        "3 Hindi Girls, 3 Japanese Girls, 3 English Girls + 6 Cute/Mast Boy Voices = 15 voices!",
        "Kisi bhi voice card par click karo — turant preview sunai dega.",
        "Hunter Mode ki awaaz ab deep aur clear hai (no muddy echo, no dot-dot).",
      ],
      voiceHint: "voice change karo / hunter mode",
      actionLabel: "Open Voices",
      onAction: () => {
        onClose();
        onOpenVoices();
      },
    },
    {
      id: "web_apps",
      title: "Open Any Web App + Type",
      tag: "Updated",
      icon: <Sparkles className="w-4 h-4 text-amber-300" />,
      steps: [
        "Seedha bolo ya likho: 'youtube kholo', 'github open karo', 'whatsapp web kholo', 'gmail kholo'.",
        "Kisi bhi website ka naam bhi bol sakte ho: 'open notion.so'.",
        "Permissions tab mein 'Always Allow All' ON rahega to baar-baar popup nahi aayega.",
      ],
      voiceHint: "youtube kholo / github open karo",
    },
    {
      id: "img_answers",
      title: "Image Explanations (Auto)",
      tag: "New",
      icon: <ImageIcon className="w-4 h-4 text-pink-300" />,
      steps: [
        "Koi bhi sawaal puchho jaise 'black hole kya hai', 'taj mahal dikhao', 'OSI model explain'.",
        "Answer ke saath live fetched image cards aur links automatic show honge.",
      ],
      voiceHint: "taj mahal kya hai / black hole dikhao",
      actionLabel: "Try Image Answer",
      onAction: () => {
        onClose();
        onTryImageAnswer();
      },
    },
    {
      id: "mic_fix",
      title: "Fast Two-Way Voice Listening",
      tag: "Fixed",
      icon: <Mic className="w-4 h-4 text-sky-300" />,
      steps: [
        "Strict noise filter off + real 16kHz resampling lag gaya hai — quiet mic & Hindi/Hinglish ab sunta hai.",
        "Agar MAYRA bol rahi ho to beech mein bolkar interrupt (barge-in) kar sakte ho.",
        "Live API issue hone par browser mic automatically fallback ho jata hai.",
      ],
      voiceHint: "auto fix karo",
    },
  ];

  const toggleCategory = (key: AlwaysAllowCategory) => {
    const next: PermissionPrefsState = {
      ...prefs,
      alwaysAllowAll: false,
      categories: {
        ...prefs.categories,
        [key]: !prefs.categories[key],
      },
      updatedAt: new Date().toISOString(),
    };
    setPrefs(next);
    savePermissionPrefs(next);
  };

  return (
    <div className="fixed inset-0 z-[135] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-white/15 bg-slate-950 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-300" />
            <h2 className="text-sm font-bold">MAYRA Guide, Permissions &amp; Self-Doctor</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10 px-4 gap-1 pt-2 bg-slate-900/60">
          {[
            { id: "guide" as const, label: "How to Use (New)", icon: BookOpen },
            { id: "permissions" as const, label: "Always Allow", icon: ShieldCheck },
            { id: "doctor" as const, label: "Self-Doctor (Auto-Fix)", icon: Stethoscope },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 rounded-t-lg text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-sky-400 text-sky-200 bg-slate-950"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === "guide" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {guides.map((g) => (
                <div key={g.id} className="rounded-xl border border-white/10 bg-slate-900/70 p-3 flex flex-col justify-between gap-2.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {g.icon}
                        <h3 className="text-xs font-bold text-white">{g.title}</h3>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold uppercase">
                        {g.tag}
                      </span>
                    </div>
                    <ol className="space-y-1 text-[11px] text-slate-300 leading-relaxed list-decimal list-inside">
                      {g.steps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <span className="text-[10px] text-slate-400 truncate">Say: &ldquo;{g.voiceHint}&rdquo;</span>
                    {g.onAction && g.actionLabel && (
                      <button
                        type="button"
                        onClick={g.onAction}
                        className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {g.actionLabel}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "permissions" && (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                  prefs.automationEnabled
                    ? "border-emerald-400/35 bg-emerald-950/30"
                    : "border-rose-400/35 bg-rose-950/30"
                }`}
              >
                <div>
                  <div className={`text-xs font-bold ${prefs.automationEnabled ? "text-emerald-200" : "text-rose-200"}`}>
                    Automation Permissions · {prefs.automationEnabled ? "ON" : "OFF"}
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {prefs.automationEnabled
                      ? "Ordinary actions run without repeat popups. Payments, purchases, delete, shell, passwords, and sensitive sends always ask confirmation."
                      : "Automation is turned OFF. Desktop and browser automation actions are blocked until enabled."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void probePermissionHealth()}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-white/20 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Re-check Health
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = setAutomationPermissionsEnabled(!prefs.automationEnabled);
                      setPrefs(next);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      prefs.automationEnabled
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-rose-500/80 text-white"
                    }`}
                  >
                    {prefs.automationEnabled ? "Automation: ON" : "Automation: OFF"}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {ALWAYS_ALLOW_CATEGORIES.map((cat) => {
                  const allowed = prefs.automationEnabled && (prefs.alwaysAllowAll || prefs.categories[cat.key]);
                  const isRequired = ["microphone", "screen_capture", "accessibility"].includes(cat.key);
                  const browserState =
                    cat.key === "microphone" || cat.key === "camera" || cat.key === "notifications"
                      ? liveBrowserPerms[cat.key] || "unknown"
                      : null;
                  const needsHelper = ["accessibility", "application_control", "file_access"].includes(cat.key);
                  const realHealthy = browserState
                    ? browserState === "granted"
                    : needsHelper
                      ? helperOnline
                      : true;
                  const warningText =
                    browserState === "denied"
                      ? "Blocked by browser! Allow in site lock icon → Site Settings."
                      : browserState === "prompt"
                        ? "Browser permission not granted yet — browser will prompt on first use."
                        : needsHelper && !helperOnline
                          ? "Local desktop-helper (127.0.0.1:8765) is offline — physical OS control unavailable."
                          : null;
                  const grantHint =
                    cat.key === "microphone" || cat.key === "camera" || cat.key === "notifications"
                      ? `Browser: Lock icon → ${cat.label} → Allow`
                      : cat.key === "screen_capture"
                        ? "Browser: Click 'Share Screen' when prompted (or run desktop-helper on Kali/Windows)."
                        : cat.key === "browser_control"
                          ? "Allow pop-ups for this site so MAYRA can launch web apps cleanly."
                          : "Start local desktop-helper (./desktop-helper/install.sh) and grant OS Accessibility / X11 input.";
                  return (
                    <div
                      key={cat.key}
                      className="rounded-xl border border-white/10 bg-slate-900/70 p-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-white">{cat.label}</span>
                            <span
                              className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded ${
                                isRequired
                                  ? "bg-sky-500/20 text-sky-200"
                                  : "bg-slate-700/80 text-slate-300"
                              }`}
                            >
                              {isRequired ? "Required" : "Optional"}
                            </span>
                            <span
                              className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded ${
                                realHealthy
                                  ? "bg-emerald-500/20 text-emerald-200"
                                  : "bg-amber-500/20 text-amber-200"
                              }`}
                            >
                              {browserState
                                ? `Browser: ${browserState}`
                                : needsHelper
                                  ? helperOnline
                                    ? "Helper: Online"
                                    : "Helper: Offline"
                                  : "Ready"}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">{cat.desc}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleCategory(cat.key)}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                            allowed
                              ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                              : "bg-slate-800 text-slate-300 border border-white/15"
                          }`}
                        >
                          {allowed ? "Always Allow" : "Ask First"}
                        </button>
                      </div>
                      {warningText && (
                        <div className="text-[10px] text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{warningText}</span>
                        </div>
                      )}
                      <div className="text-[10px] text-slate-400">
                        Grant instructions: {grantHint}
                      </div>
                    </div>
                  );
                })}
              </div>
              {serverCaps && (
                <div className="rounded-lg border border-white/10 bg-slate-900/50 px-3 py-2 text-[10px] text-slate-400">
                  Server host OS capabilities detected:{" "}
                  {Object.entries(serverCaps)
                    .map(([k, v]) => `${k}=${v ? "yes" : "no"}`)
                    .join(" · ")}
                </div>
              )}
            </div>
          )}

          {tab === "doctor" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-300">
                  MAYRA khud mic, camera, voice engine, APIs aur settings check karke safe problems auto-fix karti hai.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={runningDoctor}
                    onClick={() => void runDiagnostics()}
                    className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {runningDoctor ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5 hidden" />}
                    <span>Re-Scan</span>
                  </button>
                  <button
                    type="button"
                    disabled={runningDoctor}
                    onClick={() => void handleAutoFixAll()}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Auto-Fix All Problems</span>
                  </button>
                </div>
              </div>

              {fixSummary && (
                <div className="rounded-lg border border-emerald-400/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
                  {fixSummary}
                </div>
              )}

              <div className="space-y-2">
                {checks.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2.5 flex items-start gap-2.5"
                  >
                    {c.status === "ok" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : c.status === "warn" ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white flex items-center gap-2">
                        <span>{c.label}</span>
                        {c.autoFixable && (
                          <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
                            Auto-fixable
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{c.detail}</div>
                    </div>
                  </div>
                ))}
                {runningDoctor && checks.length === 0 && (
                  <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
                    <span>Scanning MAYRA systems...</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
