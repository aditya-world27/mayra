import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Bot,
  Brain,
  Calendar,
  CalendarCheck,
  Code2,
  Cpu,
  Edit3,
  Eye,
  FolderKanban,
  FolderOpen,
  Globe,
  GraduationCap,
  ImagePlus,
  Keyboard,
  Languages,
  LayoutGrid,
  MessageSquare,
  Mic,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Stethoscope,
  Target,
  Terminal,
  Timer,
  Workflow,
  X,
  Zap,
  Clock,
} from "lucide-react";
import { POWER_500_COUNT } from "../lib/powerFeatures500";
import {
  ChatSession,
  DashboardWidgetConfig,
  LanguageId,
  LearningSubject,
  MyLifeState,
  NotificationInboxItem,
  PageId,
  ProductivityState,
  ProjectItem,
  ProviderId,
  SavedDashboardLayout,
  StudioConfig,
  UserProfile,
  WidgetKind,
} from "../types/mayra";
import { DEFAULT_DASHBOARD_WIDGETS } from "../styles/themes";
import { useAuth } from "../lib/authContext";
import { FridayCommandDeck } from "./FridayCommandDeck";
import {
  getHealingIncidents,
  HealingIncident,
  subscribeHealingIncidents,
} from "../lib/selfHealingEngine";
import type { ClapDetectorConfig, ClapMicStatus } from "../lib/clapDetector";

interface DashboardViewProps {
  profile: UserProfile;
  studio: StudioConfig;
  onUpdateStudio: (next: StudioConfig) => void;
  myLife: MyLifeState;
  productivity: ProductivityState;
  learningSubjects: LearningSubject[];
  chatsCount: number;
  memoriesCount: number;
  projectsCount: number;
  provider: ProviderId;
  sessions?: ChatSession[];
  projects?: ProjectItem[];
  notificationInbox?: NotificationInboxItem[];
  onSelectSession?: (session: ChatSession) => void;
  onQuickPrompt: (prompt: string, switchLang?: LanguageId) => void;
  onNavigate: (page: PageId) => void;
  onOpenAppearanceSettings?: () => void;
  onUploadCoverImage: (dataUrl: string) => void;
  inVoiceCall?: boolean;
  wakeWordEnabled?: boolean;
  onToggleWakeWord?: () => void;
  clapConfig?: ClapDetectorConfig;
  clapLevel?: number;
  clapStatus?: ClapMicStatus;
  clapError?: string | null;
  lastClapAt?: string | null;
  onUpdateClapConfig?: (next: ClapDetectorConfig) => void;
  onRetryClap?: () => void;
  onToggleVoiceMode?: () => void;
  onPushToTalkStart?: () => void;
  onPushToTalkEnd?: () => void;
  onSpeakBriefing?: () => void;
}

import cosmicSphereImg from "../assets/images/mayra_cosmic_sphere_1798810811668.jpg";
import botnestMistImg from "../assets/images/mayra_botnest_mist_1798810812195.jpg";

const COSMIC_SPHERE_IMG = cosmicSphereImg;
const BOTNEST_MIST_IMG = botnestMistImg;

const PROVIDER_LABELS: Record<string, string> = {
  gemini: "Gemini",
  groq: "Groq",
  openrouter: "OpenRouter",
  ollama: "Ollama",
  custom_openai: "Custom AI",
};

const BUILTIN_WIDGET_TEMPLATES: Array<{
  kind: WidgetKind;
  title: string;
  subtitle: string;
  targetPage?: PageId;
  colSpan: 1 | 2 | 3 | 4;
  heightPx: number;
}> = [
  { kind: "my_day", title: "My Day & Routines", subtitle: "Today's tasks & streaks", targetPage: "myday", colSpan: 2, heightPx: 220 },
  { kind: "goals_snapshot", title: "Goals & Roadmap", subtitle: "Career milestones", targetPage: "goals", colSpan: 2, heightPx: 220 },
  { kind: "pomodoro_mini", title: "Productivity & Focus", subtitle: "Focus stats & agenda", targetPage: "productivity", colSpan: 2, heightPx: 200 },
  { kind: "linux_telemetry", title: "Linux Desktop Center", subtitle: "Live CPU, RAM & disk", targetPage: "linux", colSpan: 2, heightPx: 200 },
  { kind: "learning_progress", title: "Learning Center", subtitle: "Cyber, Python, Japanese, B.Com", targetPage: "learning", colSpan: 2, heightPx: 200 },
  { kind: "recent_chats", title: "Recent Conversations", subtitle: "Jump back into chats", targetPage: "history", colSpan: 2, heightPx: 220 },
  { kind: "notifications_feed", title: "Notifications Inbox", subtitle: "Unread alerts & events", targetPage: "activity", colSpan: 2, heightPx: 200 },
  { kind: "projects_overview", title: "Active Projects", subtitle: "Workspaces & linked chats", targetPage: "projects", colSpan: 2, heightPx: 200 },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  studio,
  onUpdateStudio,
  myLife,
  productivity,
  learningSubjects,
  chatsCount,
  memoriesCount,
  projectsCount,
  provider,
  sessions = [],
  projects = [],
  notificationInbox = [],
  onSelectSession,
  onQuickPrompt,
  onNavigate,
  onOpenAppearanceSettings,
  onUploadCoverImage,
  inVoiceCall = false,
  wakeWordEnabled = false,
  onToggleWakeWord,
  clapConfig,
  clapLevel = 0,
  clapStatus = "idle",
  clapError = null,
  lastClapAt = null,
  onUpdateClapConfig,
  onRetryClap,
  onToggleVoiceMode,
  onPushToTalkStart,
  onPushToTalkEnd,
  onSpeakBriefing,
}) => {
  const { getAuthHeaders, account, user } = useAuth();
  const isLight = Boolean(studio.isLight);
  const isHunter = studio.theme === "haunted";

  const [showCustomizeDrawer, setShowCustomizeDrawer] = useState(false);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [showAddWidgetModal, setShowAddWidgetModal] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customSubtitle, setCustomSubtitle] = useState("");
  const [customContent, setCustomContent] = useState("");
  const [customPrompt, setCustomPrompt] = useState("");
  const [customColSpan, setCustomColSpan] = useState<1 | 2 | 3 | 4>(2);
  const [layoutNameInput, setLayoutNameInput] = useState("");
  const [linuxSnapshot, setLinuxSnapshot] = useState<{
    cpuCores: number;
    load1: number;
    ramPct: number;
    diskPct: string;
    hostname: string;
  } | null>(null);
  const [healingIncidents, setHealingIncidents] = useState<HealingIncident[]>(() =>
    getHealingIncidents()
  );
  const [nowLabel, setNowLabel] = useState(() =>
    new Date().toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    })
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowLabel(
        new Date().toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        })
      );
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => subscribeHealingIncidents(setHealingIncidents), []);

  useEffect(() => {
    if (!account && !user) return;
    let active = true;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const r = await fetch("/api/system/stats", { credentials: "include", headers });
        if (!r.ok || !active) return;
        const data = await r.json();
        if (!active || !data) return;
        setLinuxSnapshot({
          cpuCores: Number(data.cpuCores || 1),
          load1: Number(data.loadAvg?.[0] || 0),
          ramPct: Number(data.memory?.usedPct || 0),
          diskPct: String(data.disk?.usePct || "0%"),
          hostname: String(data.hostname || "linux-host"),
        });
      } catch {
        // Offline or unauthenticated
      }
    })();
    return () => {
      active = false;
    };
  }, [getAuthHeaders, account, user]);

  // Real derived metrics (zero fabricated data)
  const todayIso = new Date().toISOString().slice(0, 10);
  const totalRoutines = myLife.routines.length;
  const doneToday = myLife.routines.filter((r) => r.completionDates?.includes(todayIso)).length;
  const routinePct = totalRoutines > 0 ? Math.round((doneToday / totalRoutines) * 100) : 0;

  const totalGoals = myLife.goals.length;
  const doneGoals = myLife.goals.filter((g) => g.completed).length;
  const goalPct = totalGoals > 0 ? Math.round((doneGoals / totalGoals) * 100) : 0;

  const avgLearningPct = useMemo(() => {
    if (!learningSubjects.length) return 0;
    const sum = learningSubjects.reduce((acc, s) => {
      const target = Number(s.targetHours || 0);
      const logged = Number(s.hoursLogged || 0);
      const pct = target > 0 ? (logged / target) * 100 : 0;
      return acc + Math.max(0, Math.min(100, pct));
    }, 0);
    return Math.round(sum / learningSubjects.length);
  }, [learningSubjects]);

  const openIncidents = useMemo(
    () =>
      healingIncidents.filter(
        (i) => i.status !== "verified_fixed" && i.status !== "dismissed"
      ),
    [healingIncidents]
  );

  const healthScore = Math.max(40, 100 - openIncidents.length * 12);
  const activeUnreadAlerts = notificationInbox.filter((n) => !n.dismissed && !n.read).length;
  const focusMinutesToday = useMemo(() => {
    const mins = (productivity as unknown as { focusMinutesToday?: number; totalFocusMinutes?: number; sessionsCompleted?: number });
    if (typeof mins.focusMinutesToday === "number") return mins.focusMinutesToday;
    if (typeof mins.totalFocusMinutes === "number") return mins.totalFocusMinutes;
    if (typeof mins.sessionsCompleted === "number") return mins.sessionsCompleted * 25;
    return 0;
  }, [productivity]);

  const pendingRoutinesCount = Math.max(0, totalRoutines - doneToday);
  const pendingTasksCount =
    myLife.goals.filter((g) => !g.completed).length +
    myLife.milestones.filter((m) => !m.completed).length;

  // Real data series for diagonal-hatched SVG activity chart
  const chartSeries = useMemo(() => {
    const items = [
      { label: "Chats", value: Math.max(0, chatsCount), note: "saved conversations" },
      { label: "Memory", value: Math.max(0, memoriesCount), note: "recall entries" },
      { label: "Projects", value: Math.max(0, projectsCount), note: "active workspaces" },
      { label: "Routines", value: Math.max(0, doneToday), note: `of ${totalRoutines} done today` },
      { label: "Goals", value: Math.max(0, doneGoals), note: `of ${totalGoals} completed` },
      { label: "Learning", value: Math.max(0, learningSubjects.length), note: `${avgLearningPct}% avg progress` },
      { label: "Alerts", value: Math.max(0, activeUnreadAlerts), note: "unread inbox items" },
    ];
    const maxVal = Math.max(1, ...items.map((i) => i.value));
    return items.map((i) => ({ ...i, ratio: Math.max(0.08, i.value / maxVal) }));
  }, [
    chatsCount,
    memoriesCount,
    projectsCount,
    doneToday,
    totalRoutines,
    doneGoals,
    totalGoals,
    learningSubjects.length,
    avgLearningPct,
    activeUnreadAlerts,
  ]);

  const recentChats = useMemo(
    () =>
      [...sessions]
        .filter((s) => !s.deletedAt && !s.archived)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 4),
    [sessions]
  );

  // Widgets preservation (custom drawer)
  const widgets = useMemo(() => {
    const list = studio.widgets?.length ? studio.widgets : DEFAULT_DASHBOARD_WIDGETS;
    return [...list]
      .filter((w) => (w.kind as string) !== "vrm_companion")
      .sort((a, b) => a.order - b.order);
  }, [studio.widgets]);

  const updateWidgets = useCallback(
    (nextWidgets: DashboardWidgetConfig[]) => {
      onUpdateStudio({
        ...studio,
        widgets: nextWidgets.map((w, idx) => ({ ...w, order: idx })),
      });
    },
    [studio, onUpdateStudio]
  );

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onUploadCoverImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addBuiltinWidget = (tpl: (typeof BUILTIN_WIDGET_TEMPLATES)[number]) => {
    const newW: DashboardWidgetConfig = {
      id: `w-${tpl.kind}-${Date.now()}`,
      kind: tpl.kind,
      title: tpl.title,
      subtitle: tpl.subtitle,
      targetPage: tpl.targetPage,
      visible: true,
      order: widgets.length,
      colSpan: tpl.colSpan,
      heightPx: tpl.heightPx,
      minHeightPx: 140,
      maxHeightPx: 640,
    };
    updateWidgets([...widgets, newW]);
    setShowAddWidgetModal(false);
  };

  const addCustomWidget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const newW: DashboardWidgetConfig = {
      id: `w-custom-${Date.now()}`,
      kind: "custom",
      title: customTitle.trim(),
      subtitle: customSubtitle.trim() || undefined,
      customContent: customContent.trim() || "Custom note or metric card.",
      customPrompt: customPrompt.trim() || undefined,
      visible: true,
      order: widgets.length,
      colSpan: customColSpan,
      heightPx: 200,
      minHeightPx: 130,
      maxHeightPx: 600,
    };
    updateWidgets([...widgets, newW]);
    setCustomTitle("");
    setCustomSubtitle("");
    setCustomContent("");
    setCustomPrompt("");
    setShowAddWidgetModal(false);
  };

  const saveNamedLayout = () => {
    const name = layoutNameInput.trim() || `Layout ${(studio.savedLayouts?.length || 0) + 1}`;
    const entry: SavedDashboardLayout = {
      id: `layout-${Date.now()}`,
      name,
      gridColumns: studio.gridColumns || 4,
      gridGapPx: studio.gridGapPx || 16,
      widgets: widgets.map((w) => ({ ...w })),
      savedAt: new Date().toISOString(),
    };
    onUpdateStudio({
      ...studio,
      activeLayoutId: entry.id,
      savedLayouts: [...(studio.savedLayouts || []), entry],
    });
    setLayoutNameInput("");
  };

  const restoreDefaultLayout = () => {
    onUpdateStudio({
      ...studio,
      activeLayoutId: undefined,
      widgets: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
    });
  };

  // Module nodes orbiting the Assessor cosmic sphere
  const sphereModules: Array<{
    label: string;
    detail: string;
    page: PageId;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  }> = [
    { label: "Voice Mode", detail: inVoiceCall ? "Live call active" : "Radial spectrum studio", page: "voice", icon: AudioLines },
    { label: "Browser Engine", detail: "Playwright DOM control", page: "linux", icon: Globe },
    { label: "Multi-Agent Hub", detail: "Autonomous planning", page: "agents_hub", icon: Bot },
    { label: "Memory Core", detail: `${memoriesCount} stored facts`, page: "memory", icon: Brain },
    { label: "Mission Control", detail: "Live diagnostics", page: "mission_control", icon: Cpu },
  ];

  // Quick interactive tools & prompts
  const quickTools = [
    {
      label: `${POWER_500_COUNT} Voice Features`,
      icon: Zap,
      accent: true,
      action: () => onNavigate("power_50"),
    },
    {
      label: "AI Cursor",
      icon: Sparkles,
      action: () => window.dispatchEvent(new CustomEvent("mayra:visual-demo")),
    },
    {
      label: "Virtual Keyboard",
      icon: Keyboard,
      action: () => window.dispatchEvent(new CustomEvent("mayra:open-keyboard")),
    },
    {
      label: "Phone Vision",
      icon: Eye,
      action: () => window.dispatchEvent(new CustomEvent("mayra:open-vision")),
    },
    {
      label: "Guide & Permissions",
      icon: BookOpen,
      action: () =>
        window.dispatchEvent(new CustomEvent("mayra:open-guide-doctor", { detail: { tab: "guide" } })),
    },
    {
      label: "Self-Doctor",
      icon: Stethoscope,
      action: () =>
        window.dispatchEvent(new CustomEvent("mayra:open-guide-doctor", { detail: { tab: "doctor" } })),
    },
  ];

  const promptChips = [
    {
      label: "Daily Plan",
      icon: Calendar,
      action: () => onQuickPrompt("Build a structured study and coding plan for today."),
    },
    {
      label: "Write Code",
      icon: Code2,
      action: () => onQuickPrompt("Write a clean Python FastAPI starter with health endpoint."),
    },
    {
      label: "Learn Japanese",
      icon: Languages,
      action: () => onQuickPrompt("Teach me 5 natural everyday Japanese phrases with Romaji.", "Japanese"),
    },
    {
      label: "India & Japan Time",
      icon: Clock,
      action: () => onQuickPrompt("What is the current time in India and Japan right now?"),
    },
  ];

  const progressStrip = [
    {
      num: "01",
      label: "My Day Routines",
      meta: `${doneToday}/${totalRoutines || 0} done`,
      pct: routinePct,
      bar: "linear-gradient(90deg, #ec4899, #f472b6)",
      page: "myday" as PageId,
      icon: CalendarCheck,
    },
    {
      num: "02",
      label: "Goals Roadmap",
      meta: `${doneGoals}/${totalGoals || 0} complete`,
      pct: goalPct,
      bar: "linear-gradient(90deg, #a855f7, #c084fc)",
      page: "goals" as PageId,
      icon: Target,
    },
    {
      num: "03",
      label: "Learning Tracks",
      meta: `${learningSubjects.length} subjects`,
      pct: avgLearningPct,
      bar: "linear-gradient(90deg, #38bdf8, #818cf8)",
      page: "learning" as PageId,
      icon: GraduationCap,
    },
    {
      num: "04",
      label: "System & AI Health",
      meta: openIncidents.length === 0 ? "All clear" : `${openIncidents.length} open`,
      pct: healthScore,
      bar: "linear-gradient(90deg, #10b981, #34d399)",
      page: "system_center" as PageId,
      icon: Activity,
    },
  ];

  const agentDeck = [
    {
      num: "01",
      title: "Voice Agent",
      desc: "Low-latency live dialogue with radial spectrum ring, natural interruption, and 15 studio voices.",
      cta: "Open Voice Studio",
      icon: AudioLines,
      page: "voice" as PageId,
    },
    {
      num: "02",
      title: "Browser Automation",
      desc: "Persistent Playwright Chromium engine with DOM-first actions, multi-tab control, and permission safety.",
      cta: "Open Control Deck",
      icon: Globe,
      page: "linux" as PageId,
    },
    {
      num: "03",
      title: "Desktop & Workflows",
      desc: "Kali XFCE AT-SPI desktop execution, multi-agent task routing, and verified self-healing checks.",
      cta: "Open Agent Hub",
      icon: Terminal,
      page: "agents_hub" as PageId,
    },
  ];

  const heroBannerSrc =
    studio.coverImage && !studio.coverImage.includes("gradient")
      ? studio.coverImage
      : COSMIC_SPHERE_IMG;

  // Build smooth SVG polyline + area path for center hatched chart
  const chartW = 360;
  const chartH = 128;
  const stepX = chartW / Math.max(1, chartSeries.length - 1);
  const points = chartSeries.map((item, idx) => ({
    x: idx * stepX,
    y: chartH - 12 - item.ratio * (chartH - 28),
    ...item,
  }));
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${chartW} ${chartH} L 0 ${chartH} Z`;

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-4 mayra-page-enter pb-4">
      {/* ==================== 1. ASSESSOR SPATIAL COSMIC SPHERE HERO ==================== */}
      <section
        className="relative overflow-hidden border rounded-[26px] p-6 sm:p-8 lg:p-9 min-h-[340px] flex flex-col justify-between gap-7"
        style={{
          borderColor: isHunter
            ? "rgba(244, 63, 94, 0.24)"
            : isLight
              ? "rgba(17, 14, 23, 0.08)"
              : "rgba(255, 255, 255, 0.11)",
          background: isHunter
            ? "rgba(8, 6, 10, 0.24)"
            : isLight
              ? "linear-gradient(135deg, #ffffff 0%, #f5f2fb 52%, #fdf2f8 100%)"
              : "#07050b",
          backdropFilter: isHunter ? "blur(3px)" : undefined,
          WebkitBackdropFilter: isHunter ? "blur(3px)" : undefined,
          boxShadow: isHunter
            ? "0 20px 56px -32px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255,255,255,0.08)"
            : isLight
              ? "0 20px 48px -32px rgba(17, 14, 23, 0.2)"
              : "0 28px 68px -32px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255,255,255,0.12)",
        }}
      >
        {/* Cosmic Particle Sphere Backdrop (hidden in Hunter Mode so the rotating horror scene spans the entire page) */}
        {!isHunter && (
          <img
            src={heroBannerSrc}
            alt="MAYRA cosmic command sphere"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center mayra-sphere-breathe pointer-events-none select-none"
            style={{
              opacity: isLight ? 0.16 : 0.88,
              mixBlendMode: isLight ? "multiply" : "normal",
            }}
          />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: isHunter
              ? "linear-gradient(90deg, rgba(6,5,8,0.42) 0%, rgba(6,5,8,0.12) 52%, rgba(6,5,8,0.34) 100%)"
              : isLight
                ? "linear-gradient(100deg, rgba(255,255,255,0.88) 0%, rgba(248,245,253,0.68) 52%, rgba(253,242,248,0.52) 100%)"
                : "radial-gradient(circle at 52% 62%, rgba(236,72,153,0.18) 0%, rgba(124,58,237,0.14) 36%, rgba(7,5,11,0.72) 72%, rgba(7,5,11,0.92) 100%), linear-gradient(90deg, rgba(7,5,11,0.86) 0%, rgba(7,5,11,0.42) 48%, rgba(7,5,11,0.82) 100%)",
          }}
        />

        {/* Top Row: Editorial Greeting + Right-Side Numbered KPIs */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7 space-y-4">
            <div
              className="flex flex-wrap items-center gap-2 text-[11px] font-medium tracking-[0.14em] uppercase"
              style={{ color: isLight ? "#7e22ce" : "rgba(249, 168, 212, 0.9)" }}
            >
              <span>{profile.aiName || "MAYRA AI"}</span>
              <span aria-hidden="true">·</span>
              <span>{PROVIDER_LABELS[provider] || provider}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular normal-case tracking-normal opacity-85">{nowLabel}</span>
            </div>

            <h1
              className="font-editorial text-4xl sm:text-5xl lg:text-[54px] font-medium leading-[1.03] tracking-tight"
              style={{ color: isLight ? "#110e17" : "#faf8fc" }}
            >
              {profile.greeting || "Welcome back"},{" "}
              <span
                className="italic font-normal"
                style={{
                  backgroundImage: isLight
                    ? "linear-gradient(95deg, #be185d, #7c3aed)"
                    : "linear-gradient(95deg, #f9a8d4, #e879f9, #faf8fc)",
                  WebkitBackgroundClip: "text",
                  color: "transparent",
                }}
              >
                {profile.name}
              </span>
            </h1>

            <p
              className="text-xs sm:text-sm max-w-xl leading-relaxed"
              style={{ color: isLight ? "#4b4358" : "rgba(235, 229, 244, 0.78)" }}
            >
              {profile.bio ||
                "Your personal AI workspace uniting low-latency voice conversation, persistent Playwright browser control, and autonomous Linux desktop execution."}
            </p>

            {/* Primary Aesthetic Button Cluster */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("chat")}
                className="mayra-btn-primary h-10 px-5 flex items-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Start Chat</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("voice")}
                className="mayra-btn-ivory h-10 px-5 flex items-center gap-2 cursor-pointer"
              >
                <AudioLines className="w-3.5 h-3.5 shrink-0" />
                <span>Voice Mode</span>
              </button>

              {onSpeakBriefing && (
                <button
                  type="button"
                  onClick={onSpeakBriefing}
                  className="mayra-btn-glass h-10 px-4 flex items-center gap-1.5 cursor-pointer"
                  title="Speak voice greeting & daily briefing"
                >
                  <Mic className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                  <span>Briefing</span>
                </button>
              )}

              <label
                className="mayra-btn-icon w-10 h-10 flex items-center justify-center cursor-pointer shrink-0"
                title="Upload custom hero backdrop"
              >
                <ImagePlus className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* Right: Editorial Numbered KPIs (01, 02, 03) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-2 lg:pl-6">
            {[
              { num: "01", label: "Conversations", value: String(chatsCount), page: "history" as PageId },
              { num: "02", label: "Memory Facts", value: String(memoriesCount), page: "memory" as PageId },
              { num: "03", label: "Active Projects", value: String(projectsCount), page: "projects" as PageId },
            ].map((kpi, idx) => (
              <button
                key={kpi.num}
                type="button"
                onClick={() => onNavigate(kpi.page)}
                className={`group flex items-baseline justify-between gap-4 py-3 cursor-pointer text-left transition-opacity hover:opacity-100 ${
                  idx < 2 ? "border-b" : ""
                }`}
                style={{
                  borderColor: isLight ? "rgba(17,14,23,0.1)" : "rgba(255,255,255,0.12)",
                }}
              >
                <div className="flex items-baseline gap-3 min-w-0">
                  <span
                    className="text-[11px] font-mono-tabular opacity-60 shrink-0"
                    style={{ color: isLight ? "#6b5f7a" : "#f9a8d4" }}
                  >
                    {kpi.num}
                  </span>
                  <span
                    className="text-xs sm:text-sm font-medium truncate"
                    style={{ color: isLight ? "#3a3346" : "rgba(248,246,250,0.82)" }}
                  >
                    {kpi.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="font-editorial text-3xl sm:text-4xl font-medium tabular-nums leading-none"
                    style={{ color: isLight ? "#110e17" : "#ffffff" }}
                  >
                    {kpi.value}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ color: "var(--m-accent)" }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Horizon Arc: Floating Module Nodes (Assessor signature) */}
        <div className="relative z-10 flex flex-wrap items-center gap-2 pt-2">
          {sphereModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.label}
                type="button"
                onClick={() => onNavigate(mod.page)}
                className="group px-3.5 py-2 rounded-full border flex items-center gap-2 text-xs font-medium cursor-pointer transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                style={{
                  borderColor: isLight ? "rgba(17,14,23,0.12)" : "rgba(255,255,255,0.15)",
                  backgroundColor: isLight ? "rgba(255,255,255,0.82)" : "rgba(14,10,20,0.58)",
                  backdropFilter: "blur(14px)",
                  WebkitBackdropFilter: "blur(14px)",
                  color: isLight ? "#110e17" : "#f8f6fa",
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                <span>{mod.label}</span>
                <span className="text-[10px] opacity-55 hidden xl:inline">· {mod.detail}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== 2. ASSESSOR LOWER 3-COLUMN INSIGHT ROW ==================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Col 1: Primary Telemetry & 2×2 Sub-metrics */}
        <div className="lg:col-span-3 mayra-card p-5 flex flex-col justify-between gap-4 rounded-[22px]">
          <div className="space-y-1">
            <div className="text-[11px] font-medium" style={{ color: "var(--m-muted)" }}>
              Daily Completion
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-editorial text-4xl font-medium tabular-nums">
                {totalRoutines > 0 ? `${routinePct}%` : `${chatsCount}`}
              </span>
              <span className="text-xs" style={{ color: "var(--m-muted)" }}>
                {totalRoutines > 0 ? "routines" : "total chats"}
              </span>
            </div>
            <div className="text-[11px] truncate" style={{ color: "var(--m-accent)" }}>
              {PROVIDER_LABELS[provider] || provider} engine active
            </div>
          </div>

          <div
            className="grid grid-cols-2 gap-x-3 gap-y-3 pt-3 border-t text-xs"
            style={{ borderColor: "var(--m-border)" }}
          >
            <div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Routines</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">{doneToday}/{totalRoutines}</div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Goals</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">{doneGoals}/{totalGoals}</div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Focus Min</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">{focusMinutesToday}m</div>
            </div>
            <div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Host RAM</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">
                {linuxSnapshot ? `${linuxSnapshot.ramPct}%` : "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Col 2: Hatched SVG Activity Area Chart (Real App Data) */}
        <div className="lg:col-span-5 mayra-card p-5 flex flex-col justify-between gap-3 rounded-[22px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Workspace Activity Pulse</h2>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {hoveredBarIdx !== null
                  ? `${chartSeries[hoveredBarIdx].label}: ${chartSeries[hoveredBarIdx].value} (${chartSeries[hoveredBarIdx].note})`
                  : "Hover any point to inspect live workspace counts"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("activity")}
              className="mayra-btn-glass px-3 py-1 text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>Log</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="w-full h-[136px] relative">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              preserveAspectRatio="none"
              className="w-full h-full overflow-visible"
              aria-label="Workspace activity pulse chart"
            >
              <defs>
                <pattern
                  id="mayraHatch"
                  width="6"
                  height="6"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                    stroke="var(--m-accent)"
                    strokeWidth="1.2"
                    strokeOpacity={isLight ? "0.26" : "0.32"}
                  />
                </pattern>
                <linearGradient id="mayraLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#ec4899" />
                  <stop offset="55%" stopColor="#c026d3" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#mayraHatch)" />
              <path
                d={linePath}
                fill="none"
                stroke="url(#mayraLineGrad)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {points.map((pt, i) => {
                const isHov = hoveredBarIdx === i;
                return (
                  <g
                    key={pt.label}
                    onMouseEnter={() => setHoveredBarIdx(i)}
                    onMouseLeave={() => setHoveredBarIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - stepX / 2}
                      y={0}
                      width={stepX}
                      height={chartH}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHov ? 5.2 : 3.2}
                      fill={isHov ? "#faf8fc" : "var(--m-accent)"}
                      stroke="var(--m-accent)"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-7 gap-1 text-[10px] text-center" style={{ color: "var(--m-muted)" }}>
            {chartSeries.map((item, idx) => (
              <span
                key={item.label}
                onMouseEnter={() => setHoveredBarIdx(idx)}
                onMouseLeave={() => setHoveredBarIdx(null)}
                className="truncate cursor-pointer transition-colors"
                style={hoveredBarIdx === idx ? { color: "var(--m-text)", fontWeight: 600 } : undefined}
              >
                {item.label}
              </span>
            ))}
          </div>
        </div>

        {/* Col 3: Rose-Plum Frosted Assistant Spotlight Card (Assessor signature) */}
        <div
          className="lg:col-span-4 rounded-[22px] border p-5 flex flex-col justify-between gap-4 relative overflow-hidden"
          style={{
            borderColor: isLight ? "rgba(236,72,153,0.22)" : "rgba(236,72,153,0.3)",
            background: isLight
              ? "linear-gradient(145deg, rgba(253,242,248,0.95) 0%, rgba(243,232,255,0.9) 100%)"
              : "linear-gradient(145deg, rgba(131,24,67,0.42) 0%, rgba(59,7,100,0.44) 100%)",
            boxShadow: isLight
              ? "inset 0 1px 0 rgba(255,255,255,0.9)"
              : "inset 0 1px 0 rgba(255,255,255,0.16)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={profile.aiAvatarUrl}
                alt={profile.aiName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-2xl object-cover border shrink-0"
                style={{ borderColor: "rgba(255,255,255,0.3)" }}
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{profile.aiName || "MAYRA AI"}</div>
                <div className="text-[11px] truncate opacity-80">
                  {openIncidents.length > 0
                    ? `${openIncidents.length} diagnostic alert${openIncidents.length === 1 ? "" : "s"}`
                    : inVoiceCall
                      ? "Voice conversation active"
                      : "Assistant online & ready"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("mission_control")}
              className="mayra-btn-icon w-8 h-8 flex items-center justify-center cursor-pointer shrink-0"
              title="Open Mission Control"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <p
            className="text-xs leading-relaxed"
            style={{ color: isLight ? "#3f2e4c" : "rgba(252,231,243,0.88)" }}
          >
            {openIncidents.length > 0
              ? `${openIncidents.length} open diagnostic issue(s) tracked for review. Open Mission Control or run Self-Doctor to inspect.`
              : `Continue your latest session or launch hands-free voice with live radial spectrum and instant interruption.`}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigate("chat")}
              className="mayra-btn-ivory px-4 py-2 flex items-center gap-1.5 cursor-pointer"
            >
              <span>Explore</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("mission_control")}
              className="mayra-btn-glass px-4 py-2 cursor-pointer"
            >
              Mission Control
            </button>
          </div>
        </div>
      </section>

      {/* ==================== 3. STYLISH QUICK ACTIONS & PROMPTS STRIP ==================== */}
      <section className="mayra-card rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                onClick={tool.action}
                className={`${
                  tool.accent ? "mayra-btn-primary" : "mayra-btn-glass"
                } h-9 px-3.5 flex items-center gap-1.5 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0`}
              >
                <Icon
                  className="w-3.5 h-3.5 shrink-0"
                  style={tool.accent ? undefined : { color: "var(--m-accent)" }}
                />
                <span>{tool.label}</span>
              </button>
            );
          })}
          {promptChips.map((chip) => {
            const Icon = chip.icon;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={chip.action}
                className="mayra-btn-glass h-9 px-3.5 flex items-center gap-1.5 text-[11px] cursor-pointer whitespace-nowrap shrink-0 opacity-90 hover:opacity-100"
              >
                <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowCustomizeDrawer((v) => !v)}
          className="mayra-btn-glass h-9 px-3.5 flex items-center gap-1.5 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sliders className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
          <span>{showCustomizeDrawer ? "Hide Widgets" : "Customize"}</span>
        </button>
      </section>

      {/* ==================== 4. BOTTOM 4-COLUMN SLIM PROGRESS STRIP ==================== */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {progressStrip.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => onNavigate(item.page)}
              className="mayra-card mayra-card-interactive rounded-[18px] p-4 text-left flex flex-col gap-3 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-mono-tabular opacity-55">{item.num}</span>
                  <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                  <span className="text-xs font-semibold truncate">{item.label}</span>
                </div>
                <span className="text-xs font-mono-tabular font-semibold shrink-0">{item.pct}%</span>
              </div>

              <div
                className="w-full h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: isLight ? "rgba(17,14,23,0.08)" : "rgba(255,255,255,0.08)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(4, item.pct)}%`, background: item.bar }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--m-muted)" }}>
                <span>{item.meta}</span>
                <ArrowUpRight className="w-3 h-3 opacity-60" />
              </div>
            </button>
          );
        })}
      </section>

      {/* ==================== 5. BOTNEST ATMOSPHERIC AGENT DECK ==================== */}
      <section
        className="relative overflow-hidden rounded-[26px] border p-6 sm:p-8 space-y-5"
        style={{
          borderColor: isLight ? "rgba(17,14,23,0.1)" : "rgba(255,255,255,0.11)",
          backgroundColor: "#0c0f14",
        }}
      >
        <img
          src={BOTNEST_MIST_IMG}
          alt="Atmospheric misty ridges backdrop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
          style={{ opacity: 0.56 }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(10,12,17,0.72) 0%, rgba(10,12,17,0.58) 50%, rgba(10,12,17,0.88) 100%)",
          }}
        />

        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-300/75">
              Autonomous Modules
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-white">
              Intelligent Agents &amp; System Control
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("docs_hub")}
              className="mayra-btn-glass px-4 py-2 text-slate-100 border-white/20 bg-white/10 cursor-pointer"
            >
              Docs &amp; Guide
            </button>
            <button
              type="button"
              onClick={() => onNavigate("agents_hub")}
              className="mayra-btn-ivory px-4 py-2 flex items-center gap-1.5 cursor-pointer"
            >
              <span>Launch Hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {agentDeck.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.num}
                className="rounded-[20px] border p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
                style={{
                  borderColor: "rgba(255,255,255,0.14)",
                  backgroundColor: "rgba(12,15,22,0.62)",
                  backdropFilter: "blur(18px)",
                  WebkitBackdropFilter: "blur(18px)",
                }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/15"
                      style={{ backgroundColor: "rgba(236,72,153,0.16)" }}
                    >
                      <Icon className="w-4 h-4 text-pink-300" />
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-400">{card.num}</span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{card.title}</h3>
                  <p className="text-xs text-slate-300/80 leading-relaxed">{card.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(card.page)}
                  className="self-start px-3.5 py-1.5 rounded-full text-[11px] font-medium text-white border border-white/20 bg-white/10 hover:bg-white/20 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{card.cta}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== 6. RECENT CONVERSATIONS + PROJECTS STRIP ==================== */}
      {(recentChats.length > 0 || projects.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 mayra-card rounded-[22px] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <h3 className="text-sm font-semibold">Recent Conversations</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("history")}
                className="text-xs font-medium flex items-center gap-1 cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                <span>View all</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {recentChats.length === 0 ? (
              <p className="text-xs py-2" style={{ color: "var(--m-muted)" }}>
                Start a conversation to see your recent sessions here.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recentChats.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => (onSelectSession ? onSelectSession(s) : onNavigate("history"))}
                    className="mayra-panel px-3.5 py-2.5 text-left flex flex-col gap-0.5 cursor-pointer hover:border-pink-500/45 transition-colors rounded-2xl"
                  >
                    <span className="text-xs font-semibold truncate">{s.title}</span>
                    <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                      {s.messageCount ?? s.messages.length} msgs · {new Date(s.updatedAt).toLocaleDateString()}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 mayra-card rounded-[22px] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FolderKanban className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <h3 className="text-sm font-semibold">Active Projects</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("projects")}
                className="text-xs font-medium flex items-center gap-1 cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                <span>Manage</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {projects.length === 0 ? (
              <p className="text-xs py-2" style={{ color: "var(--m-muted)" }}>
                Organize chats and files inside dedicated project workspaces.
              </p>
            ) : (
              <div className="space-y-1.5">
                {projects.slice(0, 4).map((p) => {
                  const linked = sessions.filter((s) => !s.deletedAt && s.projectId === p.id).length;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onNavigate("projects")}
                      className="w-full mayra-panel px-3.5 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer rounded-xl hover:border-pink-500/45 transition-colors"
                    >
                      <span className="font-medium truncate">{p.title}</span>
                      <span className="text-[10px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                        {linked} chats
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================== 7. OPTIONAL FRIDAY WAKE-WORD & CLAP DECK ==================== */}
      {clapConfig && onUpdateClapConfig && onToggleWakeWord && onToggleVoiceMode && onSpeakBriefing && (
        <div className="shrink-0">
          <FridayCommandDeck
            aiName={profile.aiName || "MAYRA"}
            userName={profile.name || "Sir"}
            inVoiceCall={inVoiceCall}
            wakeWordEnabled={wakeWordEnabled}
            onToggleWakeWord={onToggleWakeWord}
            clapConfig={clapConfig}
            clapLevel={clapLevel}
            clapStatus={clapStatus}
            clapError={clapError}
            lastClapAt={lastClapAt}
            onUpdateClapConfig={onUpdateClapConfig}
            onRetryClap={onRetryClap}
            onToggleVoiceMode={onToggleVoiceMode}
            onPushToTalkStart={onPushToTalkStart}
            onPushToTalkEnd={onPushToTalkEnd}
            onSpeakBriefing={onSpeakBriefing}
            onQuickPrompt={(prompt) => onQuickPrompt(prompt)}
            onNavigate={onNavigate}
            pendingTasksCount={pendingTasksCount}
            pendingRoutinesCount={pendingRoutinesCount}
          />
        </div>
      )}

      {/* ==================== 8. OPTIONAL CUSTOMIZE WIDGETS DRAWER ==================== */}
      {showCustomizeDrawer && (
        <section className="mayra-card rounded-[22px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-semibold">Custom Dashboard Widgets</span>
              <span className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                {widgets.length} configured
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenAppearanceSettings && (
                <button
                  type="button"
                  onClick={onOpenAppearanceSettings}
                  className="mayra-btn-glass px-3 py-1.5 text-[11px] flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Appearance</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddWidgetModal(true)}
                className="mayra-btn-primary px-3.5 py-1.5 text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Widget</span>
              </button>
              <input
                type="text"
                value={layoutNameInput}
                onChange={(e) => setLayoutNameInput(e.target.value)}
                placeholder="Save preset..."
                className="mayra-input w-28 px-2.5 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={saveNamedLayout}
                className="mayra-btn-glass px-3 py-1.5 text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={restoreDefaultLayout}
                className="mayra-btn-danger px-3 py-1.5 text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              { id: "myday", label: "My Day", icon: CalendarCheck },
              { id: "goals", label: "Goals", icon: Target },
              { id: "productivity", label: "Productivity", icon: Timer },
              { id: "linux", label: "Linux Desktop", icon: Terminal },
              { id: "learning", label: "Learning", icon: GraduationCap },
              { id: "intelligence", label: "Intelligence", icon: Brain },
              { id: "automation", label: "Automation", icon: Workflow },
              { id: "files", label: "Files & Docs", icon: FolderOpen },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onNavigate(m.id as PageId)}
                  className="mayra-panel p-3 flex items-center justify-between text-xs font-medium cursor-pointer rounded-xl hover:border-pink-500/45 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>{m.label}</span>
                  </span>
                  <ArrowRight className="w-3 h-3 opacity-60" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Add Widget Modal */}
      {showAddWidgetModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="mayra-panel w-full max-w-xl p-5 space-y-4 max-h-[88vh] overflow-y-auto rounded-[24px]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Add or Create Dashboard Widget</h3>
              <button
                type="button"
                onClick={() => setShowAddWidgetModal(false)}
                className="mayra-btn-icon w-8 h-8 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BUILTIN_WIDGET_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.kind}
                  type="button"
                  onClick={() => addBuiltinWidget(tpl)}
                  className="mayra-card mayra-card-interactive p-3 text-left cursor-pointer rounded-2xl"
                >
                  <div className="text-xs font-semibold">{tpl.title}</div>
                  <div className="text-[10px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                    {tpl.subtitle}
                  </div>
                </button>
              ))}
            </div>

            <form onSubmit={addCustomWidget} className="mayra-card p-4 space-y-2.5 rounded-2xl">
              <div className="text-xs font-semibold" style={{ color: "var(--m-accent)" }}>
                Create Custom Widget
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Widget title..."
                  className="mayra-input px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={customSubtitle}
                  onChange={(e) => setCustomSubtitle(e.target.value)}
                  placeholder="Subtitle (optional)"
                  className="mayra-input px-2.5 py-1.5 text-xs"
                />
                <select
                  value={customColSpan}
                  onChange={(e) => setCustomColSpan(Number(e.target.value) as 1 | 2 | 3 | 4)}
                  className="mayra-input px-2.5 py-1.5 text-xs"
                >
                  <option value={1}>Width: 1 Col</option>
                  <option value={2}>Width: 2 Cols</option>
                  <option value={3}>Width: 3 Cols</option>
                  <option value={4}>Width: 4 Cols</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={customContent}
                onChange={(e) => setCustomContent(e.target.value)}
                placeholder="Notes, checklist, or quick reference text..."
                className="mayra-input w-full px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Optional AI prompt action..."
                className="mayra-input w-full px-2.5 py-1.5 text-xs"
              />
              <button type="submit" className="mayra-btn-primary px-4 py-2 cursor-pointer">
                Add Custom Widget
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
