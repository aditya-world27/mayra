import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  Brain,
  Calendar,
  CalendarCheck,
  Code2,
  Copy,
  Cpu,
  Edit3,
  Eye,
  EyeOff,
  FolderKanban,
  FolderOpen,
  GraduationCap,
  GripVertical,
  ImagePlus,
  Keyboard,
  Languages,
  LayoutGrid,
  MessageSquare,
  Mic,
  PictureInPicture2,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Stethoscope,
  Target,
  Terminal,
  Timer,
  Trash2,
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
import { MayraAiCore3D, AiCoreState } from "./MayraAiCore3D";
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

const TEN_SECTIONS: Array<{
  num: string;
  id: PageId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { num: "01", id: "myday", label: "My Day", desc: "Tasks, routines & reports", icon: CalendarCheck },
  { num: "02", id: "goals", label: "Goals & Roadmap", desc: "Career milestones", icon: Target },
  { num: "03", id: "activity", label: "Smart Activity", desc: "Chats, files & logs", icon: Activity },
  { num: "04", id: "productivity", label: "Productivity", desc: "Pomodoro & notes", icon: Timer },
  { num: "05", id: "linux", label: "Linux Desktop", desc: "CPU, RAM & audio", icon: Terminal },
  { num: "06", id: "learning", label: "Learning Center", desc: "Cyber, Python, JP", icon: GraduationCap },
  { num: "07", id: "intelligence", label: "Intelligence", desc: "Gemini, voice & vision", icon: Brain },
  { num: "08", id: "automation", label: "Automation", desc: "Workflows & runs", icon: Workflow },
  { num: "09", id: "files", label: "Files & Docs", desc: "Explorer & summaries", icon: FolderOpen },
  { num: "10", id: "commands", label: "Command Center", desc: "Apps & shortcuts", icon: Zap },
];

const BUILTIN_WIDGET_TEMPLATES: Array<{
  kind: WidgetKind;
  title: string;
  subtitle: string;
  targetPage?: PageId;
  colSpan: 1 | 2 | 3 | 4;
  heightPx: number;
}> = [
  { kind: "hero", title: "Command Hero Banner", subtitle: "Greeting, quick actions & KPIs", colSpan: 4, heightPx: 290 },
  { kind: "sections_hub", title: "10-Section Command Deck", subtitle: "Launch any MAYRA module", colSpan: 4, heightPx: 260 },
  { kind: "my_day", title: "My Day & Routines", subtitle: "Today's tasks & streaks", targetPage: "myday", colSpan: 2, heightPx: 230 },
  { kind: "goals_snapshot", title: "Goals & Roadmap", subtitle: "Career milestones", targetPage: "goals", colSpan: 2, heightPx: 230 },
  { kind: "pomodoro_mini", title: "Productivity & Focus", subtitle: "Focus stats & agenda", targetPage: "productivity", colSpan: 2, heightPx: 210 },
  { kind: "linux_telemetry", title: "Linux Desktop Center", subtitle: "Live CPU, RAM & disk", targetPage: "linux", colSpan: 2, heightPx: 210 },
  { kind: "learning_progress", title: "Learning Center", subtitle: "Cyber, Python, Japanese, B.Com", targetPage: "learning", colSpan: 2, heightPx: 210 },
  { kind: "quick_actions", title: "Personal Command Center", subtitle: "Apps, chat & studio shortcuts", targetPage: "commands", colSpan: 2, heightPx: 210 },
  { kind: "ai_health", title: "AI & System Health", subtitle: "Active provider, latency & security center", targetPage: "system_center", colSpan: 2, heightPx: 210 },
  { kind: "recent_chats", title: "Recent Conversations", subtitle: "Jump right back into recent chats", targetPage: "history", colSpan: 2, heightPx: 220 },
  { kind: "notifications_feed", title: "Notifications Inbox", subtitle: "Unread alerts & system events", targetPage: "activity", colSpan: 2, heightPx: 210 },
  { kind: "projects_overview", title: "Active Projects", subtitle: "Project workspaces & linked chats", targetPage: "projects", colSpan: 2, heightPx: 210 },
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
  const [editLayout, setEditLayout] = useState(false);
  const [inspectWidgetId, setInspectWidgetId] = useState<string | null>(null);
  const [showAddWidgetModal, setShowAddWidgetModal] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customSubtitle, setCustomSubtitle] = useState("");
  const [customContent, setCustomContent] = useState("");
  const [customPrompt, setCustomPrompt] = useState("");
  const [customColSpan, setCustomColSpan] = useState<1 | 2 | 3 | 4>(2);
  const [layoutNameInput, setLayoutNameInput] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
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

  useEffect(() => subscribeHealingIncidents(setHealingIncidents), []);

  const resizeRef = useRef<{
    widgetId: string;
    startY: number;
    startHeight: number;
    minH: number;
    maxH: number;
  } | null>(null);

  const widgets = useMemo(() => {
    const list = studio.widgets?.length ? studio.widgets : DEFAULT_DASHBOARD_WIDGETS;
    return [...list]
      .filter((w) => (w.kind as string) !== "vrm_companion")
      .sort((a, b) => a.order - b.order);
  }, [studio.widgets]);

  const visibleWidgets = useMemo(
    () => widgets.filter((w) => w.visible),
    [widgets]
  );
  const hiddenWidgets = useMemo(() => widgets.filter((w) => !w.visible), [widgets]);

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
        // Unauthenticated or unreachable stats endpoint
      }
    })();
    return () => {
      active = false;
    };
  }, [getAuthHeaders, account, user]);

  const updateWidgets = useCallback(
    (nextWidgets: DashboardWidgetConfig[]) => {
      const normalized = nextWidgets.map((w, idx) => ({ ...w, order: idx }));
      onUpdateStudio({ ...studio, widgets: normalized });
    },
    [studio, onUpdateStudio]
  );

  const updateOneWidget = useCallback(
    (id: string, patch: Partial<DashboardWidgetConfig>) => {
      updateWidgets(widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)));
    },
    [widgets, updateWidgets]
  );

  // Interactive Vertical Resize Handle
  useEffect(() => {
    const onMouseMove = (ev: MouseEvent) => {
      const active = resizeRef.current;
      if (!active) return;
      const deltaY = ev.clientY - active.startY;
      const nextH = Math.max(active.minH, Math.min(active.maxH, Math.round(active.startHeight + deltaY)));
      const nextWidgets = widgets.map((w) =>
        w.id === active.widgetId ? { ...w, heightPx: nextH } : w
      );
      onUpdateStudio({ ...studio, widgets: nextWidgets });
    };
    const onMouseUp = () => {
      resizeRef.current = null;
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [widgets, studio, onUpdateStudio]);

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = String(ev.target?.result || "");
      if (url) onUploadCoverImage(url);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleDropReorder = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const copy = [...widgets];
    const fromIdx = copy.findIndex((w) => w.id === draggedId);
    const toIdx = copy.findIndex((w) => w.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    updateWidgets(copy);
    setDraggedId(null);
  };

  const duplicateWidget = (w: DashboardWidgetConfig) => {
    const copy: DashboardWidgetConfig = {
      ...w,
      id: `w-dup-${Date.now()}`,
      title: `${w.title} (Copy)`,
      order: widgets.length,
    };
    updateWidgets([...widgets, copy]);
  };

  const removeWidget = (id: string) => {
    updateWidgets(widgets.filter((w) => w.id !== id));
    if (inspectWidgetId === id) setInspectWidgetId(null);
  };

  const addBuiltinWidget = (tpl: (typeof BUILTIN_WIDGET_TEMPLATES)[number]) => {
    const next: DashboardWidgetConfig = {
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
      maxHeightPx: 600,
    };
    updateWidgets([...widgets, next]);
    setShowAddWidgetModal(false);
  };

  const addCustomWidget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const next: DashboardWidgetConfig = {
      id: `w-custom-${Date.now()}`,
      kind: "custom",
      title: customTitle.trim(),
      subtitle: customSubtitle.trim() || "Custom Dashboard Widget",
      customContent: customContent.trim() || "Click to ask MAYRA or edit this custom widget.",
      customPrompt: customPrompt.trim() || undefined,
      visible: true,
      order: widgets.length,
      colSpan: customColSpan,
      heightPx: 200,
      minHeightPx: 130,
      maxHeightPx: 540,
    };
    updateWidgets([...widgets, next]);
    setCustomTitle("");
    setCustomSubtitle("");
    setCustomContent("");
    setCustomPrompt("");
    setShowAddWidgetModal(false);
  };

  const saveNamedLayout = () => {
    const name = layoutNameInput.trim() || `Layout ${(studio.savedLayouts?.length || 0) + 1}`;
    const entry: SavedDashboardLayout = {
      id: `lay-${Date.now()}`,
      name,
      gridColumns: studio.gridColumns || 4,
      gridGapPx: studio.gridGapPx ?? 14,
      widgets: widgets.map((w) => ({ ...w })),
      savedAt: new Date().toISOString(),
    };
    onUpdateStudio({
      ...studio,
      savedLayouts: [entry, ...(studio.savedLayouts || [])],
      activeLayoutId: entry.id,
    });
    setLayoutNameInput("");
  };

  const loadSavedLayout = (layoutId: string) => {
    const found = (studio.savedLayouts || []).find((l) => l.id === layoutId);
    if (!found) return;
    onUpdateStudio({
      ...studio,
      gridColumns: found.gridColumns,
      gridGapPx: found.gridGapPx,
      widgets: found.widgets.map((w) => ({ ...w })),
      activeLayoutId: found.id,
    });
  };

  const restoreDefaultLayout = () => {
    onUpdateStudio({
      ...studio,
      gridColumns: 4,
      gridGapPx: 14,
      widgets: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
      activeLayoutId: undefined,
    });
  };

  const gridCols = studio.gridColumns || 4;
  const gridGapPx = studio.gridGapPx ?? 14;
  const today = new Date().toISOString().slice(0, 10);
  const doneToday = myLife.routines.filter((r) => r.completionDates.includes(today)).length;
  const isGradientCover = studio.coverImage.startsWith("linear-gradient");
  const heroHeight = Math.max(200, Math.min(560, studio.heroHeightPx ?? 290));
  const heroWidthPct = Math.max(60, Math.min(100, studio.heroWidthPct ?? 100));
  const heroIsPartial = studio.heroImageMode === "partial";
  const heroFitClass =
    studio.heroImageFit === "contain"
      ? "object-contain"
      : studio.heroImageFit === "fill"
        ? "object-fill"
        : "object-cover";
  const heroZoom = Math.max(100, Math.min(200, studio.heroImageZoom ?? 100)) / 100;
  const heroPanX = studio.heroImagePanX ?? 50;
  const heroPanY = studio.heroImagePanY ?? 50;
  const heroImgOpacity = studio.heroImageOpacity ?? 1;
  const heroOverlayOpacity = studio.heroOverlayOpacity ?? 0.72;
  const heroTitleClass =
    studio.heroTextSize === "sm"
      ? "text-2xl lg:text-3xl"
      : studio.heroTextSize === "md"
        ? "text-2xl lg:text-[34px]"
        : studio.heroTextSize === "xl"
          ? "text-4xl lg:text-[48px]"
          : "text-3xl lg:text-[40px]";

  const quickChips = [
    { label: "Ask anything", icon: Sparkles, action: () => onQuickPrompt("What can you automate on my Linux desktop today?") },
    { label: "Daily Plan", icon: Calendar, action: () => onQuickPrompt("Build a structured study and coding plan for today.") },
    { label: "Write Code", icon: Code2, action: () => onQuickPrompt("Write a clean Python FastAPI starter with health endpoint.") },
    { label: "Learn Japanese", icon: Languages, action: () => onQuickPrompt("Teach me 5 natural everyday Japanese phrases with Romaji.", "Japanese") },
    { label: "India & Japan Time", icon: Clock, action: () => onQuickPrompt("What is the current time in India and Japan right now?") },
  ];

  const providerDisplayNames: Record<string, string> = {
    gemini: "Gemini",
    groq: "Groq",
    openrouter: "OpenRouter",
    grok: "xAI Grok",
    ollama: "Ollama",
    custom_openai: "Custom AI",
  };
  const statsStrip = [
    { label: "Total Chats", value: String(chatsCount), page: "history" as PageId },
    { label: "Memory Facts", value: String(memoriesCount), page: "memory" as PageId },
    { label: "Projects", value: String(projectsCount), page: "projects" as PageId },
    { label: "Active Engine", value: providerDisplayNames[provider] || provider, page: "intelligence" as PageId },
  ];

  const renderWidgetBody = (w: DashboardWidgetConfig) => {
    if (w.kind === "hero") {
      const heroBannerSrc =
        !isGradientCover && studio.coverImage
          ? studio.coverImage
          : "/images/hero_sanctuary_banner.jpg";
      return (
        <div
          className="relative overflow-hidden border flex flex-col justify-between mx-auto transition-all p-6 sm:p-7"
          style={{
            minHeight: `${Math.max(heroHeight, w.heightPx, 300)}px`,
            width: `${heroWidthPct}%`,
            borderRadius: w.borderRadiusPx ? `${w.borderRadiusPx}px` : "var(--m-radius)",
            borderColor: w.borderColor || "rgba(255,255,255,0.12)",
            background: isGradientCover ? studio.coverImage : "#05070d",
            boxShadow: "0 20px 60px -24px rgba(0, 0, 0, 0.85)",
          }}
        >
          {!isGradientCover && (
            <img
              src={heroBannerSrc}
              alt="MAYRA Command Sanctuary"
              referrerPolicy="no-referrer"
              className={
                heroIsPartial
                  ? `absolute right-0 top-0 bottom-0 w-1/2 h-full ${heroFitClass}`
                  : `absolute inset-0 w-full h-full ${heroFitClass}`
              }
              style={{
                opacity: Math.max(0.75, heroImgOpacity),
                objectPosition: `${heroPanX}% ${heroPanY}%`,
                transform: `scale(${heroZoom})`,
              }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(100deg, rgba(5,7,13,0.92) 0%, rgba(5,7,13,0.68) 46%, rgba(5,7,13,0.18) 100%), linear-gradient(180deg, rgba(5,7,13,0.12) 0%, rgba(5,7,13,0.72) 100%)",
            }}
          />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="max-w-xl space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-cyan-300/85">
                {profile.aiName} · Personal Linux &amp; Voice Command Core
              </div>
              <h1 className={`${heroTitleClass} font-extrabold tracking-tight text-white leading-[1.08] text-balance drop-shadow-sm`}>
                {profile.greeting}{" "}
                <span
                  className="text-transparent bg-clip-text"
                  style={{ backgroundImage: "linear-gradient(95deg, #38bdf8, #a78bfa, #f8fafc)" }}
                >
                  {profile.name}
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/85 max-w-lg leading-relaxed">
                {profile.bio}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onSpeakBriefing && (
                <button
                  type="button"
                  onClick={onSpeakBriefing}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-300/35 text-cyan-100 text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md cursor-pointer transition-colors"
                  title="Speak voice greeting & daily briefing"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Speak Greeting</span>
                </button>
              )}
              <label
                className="px-3 py-1.5 rounded-lg bg-black/55 hover:bg-black/75 border border-white/20 text-white text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
                title="Upload your own hero banner image"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Banner</span>
                <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 pt-4">
            <button
              type="button"
              onClick={() => onNavigate("power_50")}
              className="px-3.5 py-1.5 rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{POWER_500_COUNT} Voice Features</span>
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("mayra:visual-demo"))}
              className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-xs font-semibold text-sky-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Watch MAYRA's animated AI cursor glide across your screen"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>Test AI Cursor</span>
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-keyboard"))}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/45 text-xs font-semibold text-emerald-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Open MAYRA's Virtual Keyboard with live AI typing"
            >
              <Keyboard className="w-3.5 h-3.5 text-emerald-300" />
              <span>Virtual Keyboard</span>
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-vision"))}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-semibold text-cyan-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Connect your Phone as Webcam so MAYRA can see"
            >
              <Eye className="w-3.5 h-3.5 text-cyan-300" />
              <span>Phone Vision</span>
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-guide-doctor", { detail: { tab: "guide" } }))}
              className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/30 border border-violet-400/45 text-xs font-semibold text-violet-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="See how to use every new feature + Always Allow settings"
            >
              <BookOpen className="w-3.5 h-3.5 text-violet-300" />
              <span>Guide &amp; Permissions</span>
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-guide-doctor", { detail: { tab: "doctor" } }))}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/45 text-xs font-semibold text-amber-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Diagnose and auto-fix voice, mic, camera & API issues"
            >
              <Stethoscope className="w-3.5 h-3.5 text-amber-300" />
              <span>Self-Doctor</span>
            </button>
            {quickChips.map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.action}
                  className="px-3 py-1.5 rounded-lg bg-black/50 hover:bg-black/75 border border-white/15 text-xs font-medium text-slate-100 flex items-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Icon className="w-3.5 h-3.5 text-cyan-300" />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 mt-4">
            {statsStrip.map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => onNavigate(stat.page)}
                className="text-left group cursor-pointer"
              >
                <div className="text-[11px] text-slate-300/80 group-hover:text-cyan-200 transition-colors">{stat.label}</div>
                <div className="text-base font-bold text-white font-mono-tabular mt-0.5">{stat.value}</div>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (w.kind === "sections_hub") {
      const hidden = new Set(studio.hiddenNavIds || []);
      const order = studio.workspaceSectionOrder || [];
      const orderMap = new Map(order.map((id, i) => [id, i]));
      const orderedSections = TEN_SECTIONS.filter((sec) => !hidden.has(sec.id)).sort((a, b) => {
        const ia = orderMap.get(a.id);
        const ib = orderMap.get(b.id);
        if (ia !== undefined && ib !== undefined) return ia - ib;
        if (ia !== undefined) return -1;
        if (ib !== undefined) return 1;
        return 0;
      });
      return (
        <div className="space-y-3 h-full flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">{w.title}</div>
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {w.subtitle}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenAppearanceSettings ? onOpenAppearanceSettings() : onNavigate("settings")
              }
              className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              style={{ color: "var(--m-accent)" }}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Design Studio</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {orderedSections.map((sec) => {
              const Icon = sec.icon;
              const customLabel = studio.navLabelOverrides?.[sec.id]?.trim() || sec.label;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onNavigate(sec.id)}
                  className="mayra-panel p-2.5 text-left hover:border-current transition-all cursor-pointer flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: "var(--m-accent-soft)", color: "var(--m-accent)" }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[10px] font-mono-tabular opacity-60">{sec.num}</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold truncate">{customLabel}</div>
                    <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                      {sec.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (w.kind === "my_day") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-xs font-mono-tabular font-bold" style={{ color: "var(--m-accent)" }}>
              {doneToday}/{myLife.routines.length} done
            </span>
          </div>
          <div className="space-y-1.5 overflow-y-auto flex-1">
            {myLife.routines.slice(0, 4).map((r) => {
              const done = r.completionDates.includes(today);
              return (
                <div key={r.id} className="mayra-panel px-2.5 py-1.5 flex items-center justify-between text-xs">
                  <span className={done ? "line-through opacity-60 truncate" : "truncate"}>{r.title}</span>
                  <span className="text-[10px] font-mono-tabular shrink-0 ml-2" style={{ color: "var(--m-muted)" }}>
                    {r.timeHHMM} · {r.streak}d
                  </span>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("myday")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open My Day</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "goals_snapshot") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-xs font-mono-tabular" style={{ color: "var(--m-muted)" }}>
              {myLife.goals.length} goals · {myLife.milestones.length} milestones
            </span>
          </div>
          <div className="space-y-2 overflow-y-auto flex-1">
            {myLife.goals.slice(0, 3).map((g) => (
              <div key={g.id} className="mayra-panel p-2 space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium truncate">{g.title}</span>
                  <span className="font-mono-tabular font-bold shrink-0" style={{ color: "var(--m-accent)" }}>
                    {g.progress}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
                  <div className="h-full" style={{ width: `${g.progress}%`, backgroundColor: "var(--m-accent)" }} />
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("goals")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open Goals &amp; Roadmap</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "pomodoro_mini") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-xs font-mono-tabular font-bold" style={{ color: "var(--m-accent)" }}>
              {productivity.focusMinutesToday}m focus
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="mayra-panel p-2">
              <div className="text-base font-bold font-mono-tabular">{productivity.completedPomodoros}</div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Sessions</div>
            </div>
            <div className="mayra-panel p-2">
              <div className="text-base font-bold font-mono-tabular">{productivity.notes.length}</div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Notes</div>
            </div>
            <div className="mayra-panel p-2">
              <div className="text-base font-bold font-mono-tabular">{productivity.agendaEvents.length}</div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Agenda</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("productivity")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open Productivity Center</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "linux_telemetry") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
              {linuxSnapshot?.hostname || "linux"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="mayra-panel p-2">
              <div className="text-sm font-bold font-mono-tabular">
                {linuxSnapshot ? `${linuxSnapshot.load1.toFixed(2)}` : "--"}
              </div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                CPU ({linuxSnapshot?.cpuCores || "-"}c)
              </div>
            </div>
            <div className="mayra-panel p-2">
              <div className="text-sm font-bold font-mono-tabular">
                {linuxSnapshot ? `${linuxSnapshot.ramPct}%` : "--"}
              </div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>RAM</div>
            </div>
            <div className="mayra-panel p-2">
              <div className="text-sm font-bold font-mono-tabular">
                {linuxSnapshot ? linuxSnapshot.diskPct : "--"}
              </div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Storage</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("linux")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open Linux Desktop Center</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "learning_progress") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-xs font-mono-tabular" style={{ color: "var(--m-muted)" }}>
              {learningSubjects.length} tracks
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {learningSubjects.map((sub) => {
              const pct = sub.topics.length
                ? Math.round((sub.topics.filter((t) => t.done).length / sub.topics.length) * 100)
                : 0;
              return (
                <div key={sub.id} className="mayra-panel p-2 space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span className="truncate">{sub.name}</span>
                    <span className="font-mono-tabular" style={{ color: "var(--m-accent)" }}>{pct}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-black/30 overflow-hidden">
                    <div className="h-full" style={{ width: `${pct}%`, backgroundColor: "var(--m-accent)" }} />
                  </div>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("learning")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open Learning Center</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "quick_actions") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span className="text-sm font-bold">{w.title}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onNavigate("chat")} className="mayra-panel p-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <MessageSquare className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Active Chat</span>
            </button>
            <button type="button" onClick={() => onNavigate("automation")} className="mayra-panel p-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <Workflow className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Automations</span>
            </button>
            <button type="button" onClick={() => onNavigate("files")} className="mayra-panel p-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <FolderOpen className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>File Explorer</span>
            </button>
            <button type="button" onClick={() => onNavigate("commands")} className="mayra-panel p-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <Terminal className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>App Launcher</span>
            </button>
          </div>
        </div>
      );
    }

    if (w.kind === "ai_health") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-[11px] font-mono-tabular uppercase" style={{ color: "var(--m-accent)" }}>
              {providerDisplayNames[provider] || provider}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="mayra-panel p-2">
              <div className="text-xs font-bold font-mono-tabular uppercase">{provider}</div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Active AI</div>
            </div>
            <div className="mayra-panel p-2">
              <div className="text-xs font-bold font-mono-tabular">
                {linuxSnapshot ? `${linuxSnapshot.ramPct}%` : "Local"}
              </div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Host RAM</div>
            </div>
            <div className="mayra-panel p-2">
              <div className="text-xs font-bold font-mono-tabular">{chatsCount}</div>
              <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>Chats</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("system_center")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open System &amp; Health Center</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "recent_chats") {
      const recent = sessions.filter((s) => !s.deletedAt && !s.archived).slice(0, 4);
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-xs font-mono-tabular" style={{ color: "var(--m-muted)" }}>
              {sessions.filter((s) => !s.deletedAt).length} total
            </span>
          </div>
          <div className="space-y-1.5 overflow-y-auto flex-1">
            {recent.length === 0 ? (
              <div className="text-xs" style={{ color: "var(--m-muted)" }}>
                Start a conversation to see recent chats here.
              </div>
            ) : (
              recent.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => (onSelectSession ? onSelectSession(s) : onNavigate("history"))}
                  className="w-full text-left mayra-panel px-2.5 py-1.5 flex items-center justify-between text-xs cursor-pointer hover:opacity-90"
                >
                  <span className="truncate font-medium">{s.title}</span>
                  <span className="text-[10px] font-mono-tabular shrink-0 ml-2" style={{ color: "var(--m-muted)" }}>
                    {s.messages.length} msgs
                  </span>
                </button>
              ))
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("history")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open Chat History</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "notifications_feed") {
      const unread = notificationInbox.filter((n) => !n.dismissed);
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-xs font-mono-tabular font-bold" style={{ color: "var(--m-accent)" }}>
              {unread.filter((n) => !n.read).length} unread
            </span>
          </div>
          <div className="space-y-1.5 overflow-y-auto flex-1">
            {unread.length === 0 ? (
              <div className="text-xs" style={{ color: "var(--m-muted)" }}>
                Inbox clear — scheduled alerts &amp; security notices appear here.
              </div>
            ) : (
              unread.slice(0, 3).map((n) => (
                <div key={n.id} className="mayra-panel px-2.5 py-1.5 text-xs">
                  <div className="font-semibold truncate">{n.title}</div>
                  <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                    {n.message}
                  </div>
                </div>
              ))
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("activity")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open Activity Feed</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    if (w.kind === "projects_overview") {
      return (
        <div className="h-full flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span className="text-sm font-bold">{w.title}</span>
            </div>
            <span className="text-xs font-mono-tabular" style={{ color: "var(--m-muted)" }}>
              {projects.length} workspaces
            </span>
          </div>
          <div className="space-y-1.5 overflow-y-auto flex-1">
            {projects.slice(0, 3).map((p) => {
              const linkedCount = sessions.filter((s) => !s.deletedAt && s.projectId === p.id).length;
              return (
                <div key={p.id} className="mayra-panel px-2.5 py-1.5 flex items-center justify-between text-xs gap-2">
                  <span className="font-medium truncate">{p.title}</span>
                  <span className="text-[10px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                    {linkedCount} chats
                  </span>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("projects")}
            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer self-end"
            style={{ color: "var(--m-accent)" }}
          >
            <span>Open Projects</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      );
    }

    // Custom user-created widget
    return (
      <div className="h-full flex flex-col justify-between gap-2">
        <div>
          <div className="text-sm font-bold">{w.title}</div>
          {w.subtitle && (
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {w.subtitle}
            </div>
          )}
        </div>
        <p className="text-xs leading-relaxed flex-1 overflow-y-auto whitespace-pre-wrap">
          {w.customContent}
        </p>
        {w.customPrompt && (
          <button
            type="button"
            onClick={() => onQuickPrompt(w.customPrompt!)}
            className="mayra-accent-btn mayra-btn-sized self-start cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Run Prompt</span>
          </button>
        )}
      </div>
    );
  };

  const pendingRoutinesCount = Math.max(0, myLife.routines.length - doneToday);
  const pendingTasksCount =
    myLife.goals.filter((g) => !g.completed).length +
    myLife.milestones.filter((m) => !m.completed).length;
  const heroWidget = !editLayout ? visibleWidgets.find((w) => w.kind === "hero") : undefined;
  const gridWidgets = heroWidget
    ? visibleWidgets.filter((w) => w.id !== heroWidget.id)
    : visibleWidgets;

  return (
    <div className="h-full flex flex-col gap-3 overflow-y-auto pr-1">
      {heroWidget && (
        <div
          className="shrink-0 flex flex-col"
          style={{
            minHeight: `${heroWidget.heightPx}px`,
            borderRadius: heroWidget.borderRadiusPx ? `${heroWidget.borderRadiusPx}px` : undefined,
            opacity: heroWidget.opacity ?? undefined,
          }}
        >
          {renderWidgetBody(heroWidget)}
        </div>
      )}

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

      {/* Interactive 3D AI Core & Live Intelligence Strip */}
      <div className="mayra-card shrink-0 px-5 py-4 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-5 min-w-0">
          <MayraAiCore3D
            state={
              (inVoiceCall
                ? "listening"
                : healingIncidents.some(
                      (i) =>
                        i.status !== "verified_fixed" &&
                        i.status !== "dismissed" &&
                        (i.severity === "high" || i.severity === "critical")
                    )
                  ? "alert"
                  : "idle") as AiCoreState
            }
            audioLevel={clapLevel}
            size="compact"
            accentColor={studio.customAccent || undefined}
          />
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
              {profile.aiName || "MAYRA AI"} Intelligence Core
            </h2>
            <p className="text-xs max-w-md" style={{ color: "var(--m-muted)" }}>
              {healingIncidents.filter((i) => i.status !== "verified_fixed" && i.status !== "dismissed").length > 0
                ? `${healingIncidents.filter((i) => i.status !== "verified_fixed" && i.status !== "dismissed").length} open diagnostic issue(s) tracked for review or recovery.`
                : "Autonomous mission execution, self-healing diagnostics, live research, and contextual memory ready."}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums" style={{ color: "var(--m-muted)" }}>
              <span>RAM {linuxSnapshot ? `${linuxSnapshot.ramPct}%` : "—"}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{provider}</span>
              <span aria-hidden="true">·</span>
              <span>{projectsCount} project{projectsCount === 1 ? "" : "s"}</span>
              <span aria-hidden="true">·</span>
              <span>{memoriesCount} memor{memoriesCount === 1 ? "y" : "ies"}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("mission_control")}
            className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>Open Mission Control</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("agents_hub")}
            className="mayra-panel px-3 py-2 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            Multi-Agent Hub
          </button>
        </div>
      </div>

      {/* Interactive Dashboard Layout Toolbar */}
      <div className="mayra-card shrink-0 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
          <span className="text-xs font-bold">Command Dashboard</span>
          <span className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
            {visibleWidgets.length} active · {gridCols}-col grid
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditLayout((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border ${
              editLayout ? "mayra-accent-btn" : "mayra-panel"
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editLayout ? "Done Editing" : "Edit Layout"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddWidgetModal(true)}
            className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Add Widget</span>
          </button>

          {(studio.savedLayouts?.length || 0) > 0 && (
            <select
              value={studio.activeLayoutId || ""}
              onChange={(e) => {
                if (e.target.value) loadSavedLayout(e.target.value);
              }}
              className="mayra-input px-2 py-1 text-[11px]"
            >
              <option value="">Saved Layouts ({studio.savedLayouts.length})</option>
              {studio.savedLayouts.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          )}

          {editLayout && (
            <>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={layoutNameInput}
                  onChange={(e) => setLayoutNameInput(e.target.value)}
                  placeholder="Layout name..."
                  className="mayra-input w-28 px-2 py-1 text-[11px]"
                />
                <button
                  type="button"
                  onClick={saveNamedLayout}
                  className="mayra-panel px-2 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  title="Save current layout"
                >
                  <Save className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                  <span>Save</span>
                </button>
              </div>
              <button
                type="button"
                onClick={restoreDefaultLayout}
                className="mayra-panel px-2 py-1 text-[11px] text-rose-400 flex items-center gap-1 cursor-pointer"
                title="Restore default dashboard layout"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Default</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hidden Widgets Restore Strip */}
      {editLayout && hiddenWidgets.length > 0 && (
        <div className="mayra-panel p-2.5 flex flex-wrap items-center gap-2 text-[11px]">
          <span style={{ color: "var(--m-muted)" }}>Hidden widgets:</span>
          {hiddenWidgets.map((hw) => (
            <button
              key={hw.id}
              type="button"
              onClick={() => updateOneWidget(hw.id, { visible: true })}
              className="mayra-card px-2.5 py-1 flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
              <span>{hw.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* Drag-and-Drop Responsive CSS Grid */}
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
          gap: `${gridGapPx}px`,
        }}
      >
        {gridWidgets.map((w) => {
          const effectiveSpan = Math.min(gridCols, w.colSpan);
          const isInspecting = editLayout && inspectWidgetId === w.id;
          return (
            <div
              key={w.id}
              draggable={editLayout}
              onDragStart={() => setDraggedId(w.id)}
              onDragOver={(e) => {
                if (editLayout) e.preventDefault();
              }}
              onDrop={() => handleDropReorder(w.id)}
              className={`${w.kind === "hero" ? "" : "mayra-card"} relative transition-all flex flex-col`}
              style={{
                gridColumn: `span ${effectiveSpan} / span ${effectiveSpan}`,
                minHeight: `${w.heightPx}px`,
                backgroundColor: w.kind === "hero" ? undefined : w.bgColor || undefined,
                borderColor: w.borderColor || undefined,
                borderWidth: w.borderWidth ? `${w.borderWidth}px` : undefined,
                borderRadius: w.borderRadiusPx ? `${w.borderRadiusPx}px` : undefined,
                opacity: w.opacity ?? undefined,
                padding:
                  w.kind === "hero"
                    ? w.paddingPx
                      ? `${w.paddingPx}px`
                      : 0
                    : w.paddingPx
                      ? `${w.paddingPx}px`
                      : "var(--m-card-pad)",
              }}
            >
              {editLayout && (
                <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 border-b text-[10px] bg-black/35 rounded-t-xl z-20" style={{ borderColor: "var(--m-border)" }}>
                  <div className="flex items-center gap-1.5 cursor-grab">
                    <GripVertical className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span className="font-bold truncate max-w-[140px]">{w.title}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {([1, 2, 3, 4] as const).map((span) => (
                      <button
                        key={span}
                        type="button"
                        onClick={() => updateOneWidget(w.id, { colSpan: span })}
                        className={`px-1.5 py-0.5 rounded font-mono-tabular cursor-pointer ${
                          w.colSpan === span ? "mayra-accent-btn" : "mayra-panel"
                        }`}
                        title={`Set width to ${span} columns`}
                      >
                        {span}c
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setInspectWidgetId(isInspecting ? null : w.id)}
                      className="mayra-panel px-1.5 py-0.5 cursor-pointer"
                      title="Customize card style"
                    >
                      Style
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateWidget(w)}
                      className="mayra-panel p-1 cursor-pointer"
                      title="Duplicate widget"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateOneWidget(w.id, { visible: false })}
                      className="mayra-panel p-1 cursor-pointer"
                      title="Hide widget"
                    >
                      <EyeOff className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeWidget(w.id)}
                      className="mayra-panel p-1 text-rose-400 cursor-pointer"
                      title="Remove widget"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {isInspecting && (
                <div className="p-2.5 border-b grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] bg-black/45 z-20" style={{ borderColor: "var(--m-border)" }}>
                  <div>
                    <label className="block mb-0.5">Height ({w.heightPx}px)</label>
                    <input
                      type="range"
                      min={w.minHeightPx}
                      max={w.maxHeightPx}
                      step="10"
                      value={w.heightPx}
                      onChange={(e) => updateOneWidget(w.id, { heightPx: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5">Padding ({w.paddingPx ?? studio.cardPaddingPx}px)</label>
                    <input
                      type="range"
                      min="4"
                      max="32"
                      step="2"
                      value={w.paddingPx ?? studio.cardPaddingPx}
                      onChange={(e) => updateOneWidget(w.id, { paddingPx: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5">Radius ({w.borderRadiusPx ?? studio.radiusPx}px)</label>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      step="2"
                      value={w.borderRadiusPx ?? studio.radiusPx}
                      onChange={(e) => updateOneWidget(w.id, { borderRadiusPx: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div>
                      <label className="block mb-0.5">BG</label>
                      <input
                        type="color"
                        value={w.bgColor || "#14141A"}
                        onChange={(e) => updateOneWidget(w.id, { bgColor: e.target.value })}
                        className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block mb-0.5">Border</label>
                      <input
                        type="color"
                        value={w.borderColor || "#D4AF37"}
                        onChange={(e) => updateOneWidget(w.id, { borderColor: e.target.value })}
                        className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateOneWidget(w.id, {
                          bgColor: undefined,
                          borderColor: undefined,
                          borderRadiusPx: undefined,
                          paddingPx: undefined,
                        })
                      }
                      className="mayra-panel px-1.5 py-1 cursor-pointer ml-auto"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1">{renderWidgetBody(w)}</div>

              {editLayout && (
                <div
                  onMouseDown={(e) => {
                    e.preventDefault();
                    resizeRef.current = {
                      widgetId: w.id,
                      startY: e.clientY,
                      startHeight: w.heightPx,
                      minH: w.minHeightPx,
                      maxH: w.maxHeightPx,
                    };
                  }}
                  title="Drag vertically to resize card height"
                  className="h-2.5 w-full cursor-ns-resize flex items-center justify-center opacity-70 hover:opacity-100"
                >
                  <span className="w-10 h-1 rounded-full" style={{ backgroundColor: "var(--m-accent)" }} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Widget / Create Custom Widget Modal */}
      {showAddWidgetModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="mayra-panel w-full max-w-xl p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Add or Create Dashboard Widget</h3>
              <button
                type="button"
                onClick={() => setShowAddWidgetModal(false)}
                className="p-1 opacity-75 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold" style={{ color: "var(--m-muted)" }}>
                Built-In Dashboard Widgets
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BUILTIN_WIDGET_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.kind}
                    type="button"
                    onClick={() => addBuiltinWidget(tpl)}
                    className="mayra-card p-3 text-left cursor-pointer hover:border-current"
                  >
                    <div className="text-xs font-bold">{tpl.title}</div>
                    <div className="text-[10px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                      {tpl.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={addCustomWidget} className="mayra-card p-3.5 space-y-2.5">
              <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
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
                  <option value={4}>Width: 4 Cols (Full)</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={customContent}
                onChange={(e) => setCustomContent(e.target.value)}
                placeholder="Notes, daily affirmation, checklist, or quick reference text..."
                className="mayra-input w-full px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Optional AI prompt action (e.g. Summarize my cybersecurity tasks)"
                className="mayra-input w-full px-2.5 py-1.5 text-xs"
              />
              <button type="submit" className="mayra-accent-btn mayra-btn-sized cursor-pointer">
                Add Custom Widget
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
