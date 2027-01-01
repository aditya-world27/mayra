import React, { useCallback, useEffect, useRef, useState } from "react";
import { App as CapApp } from "@capacitor/app";
import { HauntedAtmosphere } from "./components/HauntedAtmosphere";
import {
  WeatherAtmosphere,
  WeatherMode,
  WeatherPopoverButton,
  toggleMonsoonAmbientAudio,
  useLiveWeather,
} from "./components/WeatherAtmosphere";
import {
  POWER_500_COUNT,
  PowerFeature500,
  matchVoiceFeature500,
} from "./lib/powerFeatures500";
import { FloatingVoiceOrb, useFloatingVoicePip } from "./components/FloatingVoiceOrb";
import { VisualOverlayPreview } from "./components/VisualOverlayPreview";
import { MayraHudWidget } from "./components/MayraHudWidget";
import { MayraVirtualKeyboard } from "./components/MayraVirtualKeyboard";
import { PhoneVisionModal } from "./components/PhoneVisionModal";
import { FeatureGuideAndDoctor, type GuideDoctorTab } from "./components/FeatureGuideAndDoctor";
import { SmartWebShowcase, type SmartShowcaseState } from "./components/SmartWebShowcase";
import {
  allowAllSafeDesktopTools,
  allowToolAlways,
  isHardDestructiveTool,
  setAutomationPermissionsEnabled,
  shouldBypassDesktopEndpointConfirm,
} from "./lib/permissionPrefs";
import { matchSmartWebOrUiAction, openWebAppSafely } from "./lib/smartWebActions";
import {
  buildFastSiteSearchPayload,
  resolveKnownSiteUrl,
  verifyYouTubeSongMatch,
} from "./lib/browserAutomationEngine";
import {
  YUVAHI_COMMAND_EVENT,
  type YuvahiCommandDetail,
  findYuvahiImageByNumber,
  getAllYuvahiImages,
  loadYuvahiUserImages,
} from "./data/yuvahiGallery";
import {
  attachGlobalAudioUnlockListeners,
  ensureRunningAudioContext,
  unlockSharedAudioContext,
} from "./lib/audioUnlock";
import {
  loadVisualSettings,
  previewVoiceIntent,
  saveVisualSettings,
} from "./lib/visualIntelligenceClient";
import type {
  CursorState,
  ExplanationCardData,
  OverlayShape,
  VisualFeatureFlags,
  VisualFeatureKey,
} from "./types/visualIntelligence";
import {
  attachHauntedVoiceDsp,
  playHauntedActivationSting,
  setHunterEffectsEnabled,
  setHunterFxPausedForSpeech,
  setHunterVolumeLimit,
  spookifySpeechText,
  stopAllHunterEffects,
  stopHauntedAmbient,
} from "./lib/hauntedAudio";
import { hunterCinematicEngine } from "./lib/hunterCinematicEngine";
import {
  VoicePlaybackManager,
  evaluateTtsFallbackPolicy,
  resolveLockedVoiceConfig,
  selectPinnedBrowserVoice,
  splitSpeechChunks,
  type LockedVoiceConfig,
} from "./lib/voicePlaybackManager";
import { Clipboard, Crown, Eye, GitBranch, Image as ImageIcon, Maximize2, Megaphone, Monitor, OctagonX, Play, Send, ShieldAlert, ShieldCheck, X } from "lucide-react";
import {
  ActivityLogItem,
  AiResponseMode,
  AutomationRunLog,
  AutomationWorkflow,
  ChatMessage,
  ChatSession,
  AgentTraceStep,
  ClientActionPayload,
  ConversationFolder,
  CustomNotificationAlert,
  CustomShortcut,
  DailyRoutineTask,
  GeminiModelInfo,
  GfModeConfig,
  GroqModelInfo,
  GroundingSource,
  HackerAccentId,
  IntegrationSettings,
  KeyboardShortcutMap,
  KnowledgeDocument,
  LanguageId,
  LearningSubject,
  MemoryItem,
  MobileDeviceSettings,
  MyLifeGoal,
  MyLifeState,
  NotificationInboxItem,
  NotificationSettings,
  OsCapabilities,
  PageId,
  PermissionEntry,
  PermissionKey,
  PermissionStatus,
  ProductivityState,
  ProjectItem,
  ProviderId,
  RoadmapMilestone,
  SettingsCategoryId,
  StudioConfig,
  ThemeId,
  UserProfile,
  VaultState,
  VoiceModelId,
  VoiceModelInfo,
  VoicePersonalitySettings,
  VoicePhase,
  VoiceTurnEntry,
  WelcomeLanguage,
} from "./types/mayra";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  inferLanguageIdFromWelcome,
  isWithinQuietHours,
  mergeVoicePersonalitySettings,
  pickNextWelcomeSentence,
  DEFAULT_BOOT_GREETING,
  HAUNTED_BOOT_GREETING,
  renderWelcomeSentence,
} from "./data/welcomeSentences";
import {
  buildCustomAlertNotificationItem,
  collectDueNotificationItems,
  detectSleepOrClosedGap,
  evaluateSpokenAlertPolicy,
  LocalTaskSnapshot,
  SpokenNotificationItem,
} from "./lib/smartNotificationScheduler";
import {
  applyThemeTokens,
  DEFAULT_COLOR_PRESETS,
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_STUDIO_CONFIG,
  THEME_DEFINITIONS,
} from "./styles/themes";
import { useAuth } from "./lib/authContext";
import {
  ClapDetectorConfig,
  ClapDetectorHandle,
  ClapMicStatus,
  isClapModeActive,
  loadClapConfig,
  playFridayChime,
  saveClapConfig,
  startBrowserClapDetector,
} from "./lib/clapDetector";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { DashboardView } from "./components/DashboardView";
import { ChatView } from "./components/ChatView";
import { InputDock, TranscribeStatus } from "./components/InputDock";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { VoiceModeView } from "./components/VoiceModeView";
import { PowerDeck50View } from "./components/PowerDeck50View";
import { JapanDreamView } from "./components/JapanDreamView";
import { YuvahiView } from "./components/YuvahiView";
import { SocialMediaModeView } from "./components/SocialMediaModeView";
import { SubPages } from "./components/SubPages";
import { AvatarPreviewModal } from "./components/AvatarPreviewModal";
import { MapsView } from "./components/MapsView";
import { MyLifeView } from "./components/MyLifeView";
import { AuthModal } from "./components/AuthModal";

// Set to true later when you want to re-enable the blocking login screen
const LOGIN_GATE_ENABLED = false;
import { OnboardingWizard } from "./components/OnboardingWizard";
import { AdminCenterView, HelpFeedbackView } from "./components/HelpAndAdminViews";
import { ElectronCompanionView } from "./components/ElectronCompanionView";
import { ScreenContextModal } from "./components/ScreenContextModal";
import { ClipboardAiOperation, ClipboardToolsModal } from "./components/ClipboardToolsModal";
import { AgentModeModal } from "./components/AgentModeModal";
import { DocumentationHubView } from "./components/DocumentationHubView";
import { MissionControlView } from "./components/MissionControlView";
import { MayraBrainView } from "./components/MayraBrainView";
import { MultiAgentOrchestratorPanel } from "./components/MultiAgentOrchestratorPanel";
import { parseHandsFreeCommand } from "./lib/handsFreeAutomations";
import {
  buildBrainSystemPrompt,
  isLikelyPhantomNoiseTranscript,
  loadMayraBrainConfig,
} from "./lib/mayraBrain";
import { installGlobalErrorMonitors } from "./lib/selfHealingEngine";
import {
  broadcastCompanionEvent,
  connectCompanionSyncSocket,
  isElectronCompanion,
  subscribeCompanionEvents,
} from "./lib/companionBridge";
import { loadAgentsCatalog } from "./agents/catalog";
import { routeCommandWithLeader } from "./agents/orchestrator";
import {
  ProductivityCenterView,
  SmartActivityView,
} from "./components/sections/ActivityAndProductivityViews";
import {
  LearningCenterView,
  LinuxDesktopCenterView,
} from "./components/sections/LinuxAndLearningViews";
import {
  AutomationCenterView,
  MayraIntelligenceView,
} from "./components/sections/IntelAndAutomationViews";
import {
  FileKnowledgeCenterView,
  PersonalCommandCenterView,
} from "./components/sections/FilesAndCommandViews";
import { GmailPage } from "./components/google/GmailPage";
import { CalendarPage } from "./components/google/CalendarPage";
import { DrivePage } from "./components/google/DrivePage";
import { TasksPage } from "./components/google/TasksPage";
import { registerWorkspaceActivityLogger } from "./lib/workspaceApi";
import { LiveVoiceClient, MicDiagnostics, VoiceSessionState } from "./lib/liveVoiceClient";
import {
  computeVisemesFromFft,
  estimateVisemeFromTextWindow,
} from "./lib/audioFormantAnalyzer";
import {
  controlAndroidMedia,
  getMobileDeviceSettings,
  hasConfiguredServer,
  hasNativeAndroidStt,
  hasNativeAndroidTts,
  hasNativeMicPermission,
  initMobileRuntime,
  isCapacitorAndroid,
  isCapacitorNative,
  isMobileTouchViewport,
  openAndroidApp,
  openAndroidUri,
  requestNativeMicPermissionAsync,
  saveMobileDeviceSettings,
  speakWithNativeAndroidTts,
  startNativeAndroidStt,
  subscribeMobileDeviceSettings,
  stopNativeAndroidStt,
  stopNativeAndroidTts,
  syncAndroidStatusBar,
} from "./lib/mobileRuntime";
import {
  streamDirectAiChat,
  synthesizeDirectGeminiSpeech,
  transcribeDirectAudio,
} from "./lib/directProviderClient";
import {
  DesktopSafetyPrompt,
  ScreenContextCaptureResult,
  cancelActiveDesktopTask,
  checkDesktopHelperHealth,
  desktopBridge,
  emergencyStopDesktopBridge,
  getDesktopHelperSnapshot,
  getTimeAwareHinglishGreeting,
  isDesktopBridgeUsable,
  looksLikeSecretClient,
  pushDesktopVoiceState,
  registerDesktopActivityLogger,
  registerDesktopAuthHeadersGetter,
  registerDesktopConfirmationHandler,
  resumeAfterSoftCancel,
  sleepDesktopVoice,
  useDesktopBridgeStatus,
} from "./lib/desktopBridge";
import { PluginsPage } from "./components/plugins/PluginsPage";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import { OfflineIndicator } from "./components/PWAInstallButton";
import { VOICE_CATALOG_10, VALID_VOICE_MODEL_IDS, getVoiceSpec } from "./lib/voiceCatalog";
import { SystemCenterView } from "./components/SystemCenterView";
import { ModelCompareModal } from "./components/ModelCompareModal";
import { PromptLibraryModal } from "./components/PromptLibraryModal";
import {
  executePluginToolCall,
  getAllPlugins,
  getEnabledDesktopToolNames,
  getPluginStatus,
  getSerializedPluginAiTools,
  parsePluginMention,
} from "./plugins/registry";
import { registerPluginMemoryBridge } from "./plugins/manifests/memoryPlugin";
import { registerPluginVoiceBridge } from "./plugins/manifests/voicePlugin";
import {
  markToolFirstConfirmed,
  registerPluginConfirmHandler,
  registerPluginSmartActivityBridge,
  setToolPermission,
} from "./plugins/store";
import { PluginConfirmationRequest } from "./plugins/types";

const DEFAULT_USER_AVATAR = "/src/assets/images/avatar_aditya_anime_1795274032664.jpg";
const DEFAULT_AI_AVATAR = "/src/assets/images/avatar_mayra_ai_1795274033465.jpg";

const DEFAULT_PROFILE: UserProfile = {
  name: "Aditya",
  username: "its.aditya.world",
  bio: "Dream Big • Learn More • Grow Together",
  avatarUrl: DEFAULT_USER_AVATAR,
  aiName: "MAYRA AI",
  aiLogoText: "M",
  aiLogoUrl: "",
  aiAvatarUrl: DEFAULT_AI_AVATAR,
  greeting: "Hello",
  personality:
    "Intelligent, poised, loyal, professional, and warmly romantic personal AI assistant.",
  systemInstructions: "",
  responseStyle: "adaptive",
};

const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: "mem-1",
    key: "owner_profile",
    text: "User name is Aditya and prefers Dark Developer desktop workspace.",
    category: "Personal",
    source: "manual",
    createdAt: "2026-11-21",
  },
  {
    id: "mem-2",
    key: "voice_languages",
    text: "Supports Hindi, English (Aria Studio), and Japanese female voice conversations.",
    category: "Preferences",
    source: "manual",
    createdAt: "2026-11-21",
  },
];

const DEFAULT_PROJECTS: ProjectItem[] = [
  {
    id: "proj-1",
    title: "MAYRA AI Desktop Web",
    description: "5-Theme Customizable Dual-API Assistant (Gemini + Groq)",
    stack: "React + TypeScript + Express + Python Bundle",
    status: "Active",
  },
  {
    id: "proj-2",
    title: "Multilingual Girl Voice & Automation",
    description: "Aria Studio English, Swara Hindi, Nanami Japanese + YouTube & WhatsApp",
    stack: "Gemini TTS + edge-tts + Google Search Grounding",
    status: "Completed",
  },
];

const DEFAULT_INTEGRATIONS: IntegrationSettings = {
  enableWebGrounding: true,
  enableYouTubeEmbed: true,
  enableWhatsApp: true,
  enableAutoMemory: true,
  contacts: [
    {
      id: "c-1",
      name: "Rahul",
      phone: "919876543210",
      notes: "Friend",
    },
  ],
};

const DEFAULT_GF_MODE: GfModeConfig = {
  enabled: false,
  affectionLevel: 75,
  speakingStyle: "warm_playful",
  languageMix: "Hinglish",
  preferredVoice: "hindi_girl",
  customNotes: "",
};

const DEFAULT_MY_LIFE: MyLifeState = {
  goals: [
    {
      id: "goal-1",
      title: "Build MAYRA AI into complete Kali Linux Personal Assistant",
      category: "Career",
      horizon: "Short-Term",
      progress: 80,
      completed: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  milestones: [
    {
      id: "mile-1",
      phase: "Phase 1 · Systems & AI Automation",
      title: "Master Python + TypeScript full-stack desktop automation",
      progress: 70,
      completed: false,
    },
  ],
  routines: [
    {
      id: "rt-1",
      title: "Evening Coding & System Practice",
      timeHHMM: "20:00",
      recurring: "daily",
      priority: "high",
      reminderEnabled: true,
      completionDates: [],
      streak: 0,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
};

const DEFAULT_PRODUCTIVITY: ProductivityState = {
  notes: [
    {
      id: "note-1",
      title: "MAYRA Automation Ideas",
      content: "Voice shortcuts for VS Code, YouTube study music, and Kali Linux diagnostics.",
      updatedAt: "2026-11-22T09:00:00.000Z",
    },
  ],
  focusMinutesToday: 50,
  completedPomodoros: 2,
  agendaEvents: [
    {
      id: "ev-1",
      title: "Python & Cybersecurity Lab",
      date: new Date().toISOString().slice(0, 10),
      timeHHMM: "18:30",
      category: "Study",
    },
  ],
};

const DEFAULT_LEARNING_SUBJECTS: LearningSubject[] = [
  {
    id: "cybersecurity",
    name: "Cybersecurity",
    currentModule: "Network Reconnaissance & Linux Hardening",
    hoursLogged: 14,
    targetHours: 40,
    topics: [
      { id: "cy-1", title: "TCP/IP & Nmap Scanning Fundamentals", done: true },
      { id: "cy-2", title: "OWASP Top 10 & Web App Auditing", done: false },
      { id: "cy-3", title: "Kali Linux Privilege & Firewall Auditing", done: false },
    ],
    notes: "Practice in isolated local VMs only.",
  },
  {
    id: "python",
    name: "Python Engineering",
    currentModule: "FastAPI, Playwright & Desktop Automation",
    hoursLogged: 22,
    targetHours: 50,
    topics: [
      { id: "py-1", title: "Asyncio & FastAPI REST APIs", done: true },
      { id: "py-2", title: "Playwright Browser Automation", done: true },
      { id: "py-3", title: "PyAutoGUI & Screen Vision Pipelines", done: false },
    ],
    notes: "Integrating Python automation bundle with MAYRA.",
  },
  {
    id: "japanese",
    name: "Japanese (JLPT N5/N4)",
    currentModule: "Hiragana, Katakana & Daily Conversation",
    hoursLogged: 10,
    targetHours: 45,
    topics: [
      { id: "jp-1", title: "Hiragana & Katakana Fluency", done: true },
      { id: "jp-2", title: "Essential Polite Verb Conjugation", done: false },
      { id: "jp-3", title: "100 Core Kanji & Listening Practice", done: false },
    ],
    notes: "Use Japanese Girl Nanami voice mode to practice listening.",
  },
  {
    id: "bcom",
    name: "B.Com Studies",
    currentModule: "Corporate Accounting & Business Finance",
    hoursLogged: 12,
    targetHours: 35,
    topics: [
      { id: "bc-1", title: "Financial Statements & Balance Sheets", done: true },
      { id: "bc-2", title: "Cost Accounting & Break-Even Analysis", done: false },
      { id: "bc-3", title: "Business Law & Taxation Basics", done: false },
    ],
    notes: "Review ledger ratios before exams.",
  },
];

const DEFAULT_WORKFLOWS: AutomationWorkflow[] = [
  {
    id: "wf-morning",
    name: "Daily Workspace Health & Briefing",
    description: "Inspect disk usage and summarize workspace system readiness.",
    trigger: "Manual / Voice Trigger",
    enabled: true,
    steps: [
      { id: "s1", tool: "terminal_cmd", input: "df -h" },
      { id: "s2", tool: "ai_prompt", input: "Give me a crisp 3-bullet morning focus briefing for Python & Cybersecurity." },
    ],
    runCount: 0,
  },
  {
    id: "wf-study-env",
    name: "Launch Coding & Study Environment",
    description: "Opens VS Code and summarizes active workspace files.",
    trigger: "Voice: Start Coding",
    enabled: true,
    steps: [
      { id: "s3", tool: "desktop_app", input: "vscode" },
    ],
    runCount: 0,
  },
];

const DEFAULT_SHORTCUTS: CustomShortcut[] = [
  { id: "sc-1", label: "Daily Focus Brief", kind: "prompt", target: "Review my top tasks and give me a focused 2-hour sprint plan.", iconKey: "Sparkles" },
  { id: "sc-2", label: "Open Terminal", kind: "app", target: "terminal", iconKey: "Terminal" },
  { id: "sc-3", label: "Check Disk Space", kind: "terminal", target: "df -h", iconKey: "Terminal" },
  { id: "sc-4", label: "Japanese Practice", kind: "prompt", target: "Give me a short 3-line Japanese conversation quiz with Romaji.", iconKey: "Globe" },
];

const DEFAULT_VAULT: VaultState = {
  prompts: [
    {
      id: "pr-1",
      title: "Code Security Audit",
      category: "Cybersecurity",
      prompt: "Audit this code for authentication, authorization, injection, and input validation issues with concise fixes.",
    },
    {
      id: "pr-2",
      title: "Daily Sprint Plan",
      category: "Productivity",
      prompt: "Create a focused 3-block sprint schedule from my current My Day tasks and learning goals.",
    },
  ],
  clipboard: [],
  commands: [
    { id: "cmd-1", title: "Disk Free", command: "df -h", tags: "linux,storage" },
    { id: "cmd-2", title: "Memory Usage", command: "free -h", tags: "linux,ram" },
  ],
  knowledge: [],
  meetingNotes: [],
};

const DEFAULT_KEYBOARD_SHORTCUTS: KeyboardShortcutMap = {
  newChat: "Ctrl+N",
  voiceMode: "Alt+V",
  openSettings: "Alt+S",
  commandPalette: "Ctrl+K",
  focusInput: "/",
  searchChats: "Ctrl+Shift+F",
  toggleSidebar: "Ctrl+B",
  toggleTheme: "Alt+T",
};

const CYCLABLE_THEMES: ThemeId[] = [
  "obsidian-luxe",
  "dark-dev",
  "ethical-hacker",
  "sakura",
  "enterprise",
];

function matchesShortcut(e: KeyboardEvent, combo: string): boolean {
  const parts = combo
    .toLowerCase()
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const key = parts[parts.length - 1];
  const needsCtrl = parts.includes("ctrl") || parts.includes("cmd") || parts.includes("meta");
  const needsAlt = parts.includes("alt");
  const needsShift = parts.includes("shift");
  const hasCtrl = e.ctrlKey || e.metaKey;
  if (needsCtrl !== hasCtrl) return false;
  if (needsAlt !== e.altKey) return false;
  if (needsShift !== e.shiftKey) return false;
  return e.key.toLowerCase() === key;
}

const FALLBACK_GEMINI_MODELS: GeminiModelInfo[] = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Fast Default)", tier: "standard" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash (Balanced)", tier: "standard" },
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite (Ultra Fast)", tier: "standard" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro (Complex)", tier: "standard" },
];

const FALLBACK_GROQ_MODELS: GroqModelInfo[] = [
  { id: "openai/gpt-oss-120b", label: "OpenAI GPT-OSS 120B (Recommended)" },
  { id: "meta-llama/llama-4-scout-17b-16e-instruct", label: "Llama 4 Scout 17B (Fast)" },
  { id: "openai/gpt-oss-20b", label: "OpenAI GPT-OSS 20B (Ultra Fast)" },
  { id: "meta-llama/llama-4-maverick-17b-128e-instruct", label: "Llama 4 Maverick 17B" },
  { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile" },
  { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
];

const FALLBACK_VOICE_MODELS: VoiceModelInfo[] = VOICE_CATALOG_10;

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResultRow extends ArrayLike<SpeechRecognitionResultItem> {
  isFinal?: boolean;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<SpeechRecognitionResultRow> }) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [urlParams] = useState(() =>
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams()
  );
  const isCompanionWindowMode = urlParams.get("mode") === "companion";
  const [startupPage, setStartupPage] = useState<"dashboard" | "chat" | "myday">(() =>
    readStored("mayra_startup_page", "dashboard")
  );
  const [activePage, setActivePage] = useState<PageId>(() => {
    const qp = urlParams.get("page") as PageId | null;
    return qp || readStored("mayra_startup_page", "dashboard");
  });
  const [initialSettingsTab, setInitialSettingsTab] = useState<SettingsCategoryId>(
    () => (urlParams.get("tab") as SettingsCategoryId) || "general"
  );
  const [notificationsPrefs, setNotificationsPrefs] = useState<NotificationSettings>(() => ({
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...readStored<Partial<NotificationSettings>>("mayra_notifications_v1", {}),
  }));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [agentsHubTab, setAgentsHubTab] = useState<"agents" | "orchestrator">("agents");
  useEffect(() => {
    installGlobalErrorMonitors();
  }, []);
  const [studio, setStudio] = useState<StudioConfig>(() => {
    const stored = readStored<Partial<StudioConfig>>("mayra_studio_v2", {});
    const rawWidgets = (
      Array.isArray(stored.widgets) && stored.widgets.length > 0
        ? stored.widgets
        : DEFAULT_DASHBOARD_WIDGETS
    ).filter((w) => (w.kind as string) !== "vrm_companion");
    return {
      ...DEFAULT_STUDIO_CONFIG,
      ...stored,
      customColorPresets:
        Array.isArray(stored.customColorPresets) && stored.customColorPresets.length > 0
          ? stored.customColorPresets
          : DEFAULT_COLOR_PRESETS,
      widgets: rawWidgets,
      savedLayouts: Array.isArray(stored.savedLayouts) ? stored.savedLayouts : [],
      navLabelOverrides: stored.navLabelOverrides || {},
      navIconOverrides: stored.navIconOverrides || {},
    };
  });
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Providers & Models
  const [provider, setProvider] = useState<ProviderId>(() => readStored("mayra_provider", "gemini"));
  const [geminiModel, setGeminiModel] = useState<string>(() => {
    const raw = readStored("mayra_gemini_model", "gemini-3.5-flash-lite");
    if (!raw || /gemini-2\.5-flash$|gemini-4-hydrogen/i.test(raw)) {
      return "gemini-3.5-flash-lite";
    }
    return raw;
  });
  const [groqModel, setGroqModel] = useState<string>(() =>
    readStored("mayra_groq_model", "openai/gpt-oss-120b")
  );
  const [geminiModels, setGeminiModels] = useState<GeminiModelInfo[]>(FALLBACK_GEMINI_MODELS);
  const [groqModels, setGroqModels] = useState<GroqModelInfo[]>(FALLBACK_GROQ_MODELS);
  const [voiceModels, setVoiceModels] = useState<VoiceModelInfo[]>(FALLBACK_VOICE_MODELS);
  const [virtualKeyboardOpen, setVirtualKeyboardOpen] = useState(false);
  const [phoneVisionOpen, setPhoneVisionOpen] = useState(false);
  const [guideDoctorState, setGuideDoctorState] = useState<{ open: boolean; tab: GuideDoctorTab }>({
    open: false,
    tab: "guide",
  });
  const [geminiConfigured, setGeminiConfigured] = useState(true);
  const [groqConfigured, setGroqConfigured] = useState(false);
  const [autoFailover, setAutoFailover] = useState<boolean>(() =>
    readStored("mayra_auto_failover", true)
  );
  const [mobileSettings, setMobileSettings] = useState<MobileDeviceSettings>(() =>
    getMobileDeviceSettings()
  );
  const effectiveGeminiConfigured =
    geminiConfigured || Boolean(mobileSettings.geminiApiKey.trim());
  const effectiveGroqConfigured =
    groqConfigured || Boolean(mobileSettings.groqApiKey.trim());

  // Language & Voice (English Aria Studio default)
  const [language, setLanguage] = useState<LanguageId>(() =>
    readStored("mayra_language", "English")
  );
  const [voiceModel, setVoiceModel] = useState<VoiceModelId>(() =>
    readStored("mayra_voice_model", "english_girl")
  );
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => readStored("mayra_auto_speak", true));
  const [voiceSpeed, setVoiceSpeed] = useState<number>(() => readStored("mayra_voice_speed", 0.98));
  const [voicePitch, setVoicePitch] = useState<number>(() => readStored("mayra_voice_pitch", 1.02));
  const [voiceVolume, setVoiceVolume] = useState<number>(() => {
    const raw = readStored("mayra_voice_volume", 1.0);
    return typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 1.0;
  });
  const [voicePersonality, setVoicePersonality] = useState<VoicePersonalitySettings>(() =>
    mergeVoicePersonalitySettings(
      readStored<Partial<VoicePersonalitySettings> | null>("mayra_voice_personality_v1", null)
    )
  );
  const [voiceSpeakerMuted, setVoiceSpeakerMuted] = useState<boolean>(() =>
    readStored("mayra_voice_speaker_muted", false)
  );
  const [localTasks, setLocalTasks] = useState<LocalTaskSnapshot[]>(() =>
    readStored<LocalTaskSnapshot[]>("mayra_local_tasks_v1", [])
  );

  // User Data
  const [profile, setProfile] = useState<UserProfile>(() => ({
    ...DEFAULT_PROFILE,
    ...readStored<Partial<UserProfile>>("mayra_profile_v2", {}),
  }));

  const [memories, setMemories] = useState<MemoryItem[]>(() => {
    const raw = readStored<MemoryItem[]>("mayra_memories_v2", DEFAULT_MEMORIES);
    return raw.map((m, idx) => ({
      id: m.id || `mem-${idx}`,
      key: m.key || "saved_fact",
      text: m.text || "",
      category: m.category || "Personal",
      source: m.source || "manual",
      createdAt: m.createdAt || new Date().toISOString().slice(0, 10),
    }));
  });

  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(() =>
    readStored("mayra_memory_enabled", true)
  );
  const [projects, setProjects] = useState<ProjectItem[]>(() =>
    readStored("mayra_projects", DEFAULT_PROJECTS)
  );
  const [integrations, setIntegrations] = useState<IntegrationSettings>(() => ({
    ...DEFAULT_INTEGRATIONS,
    ...readStored<Partial<IntegrationSettings>>("mayra_integrations_v2", {}),
  }));

  const [sessions, setSessions] = useState<ChatSession[]>(() => readStored("mayra_sessions", []));
  const [folders, setFolders] = useState<ConversationFolder[]>(() => readStored("mayra_folders_v1", []));
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [responseMode, setResponseMode] = useState<AiResponseMode>(() =>
    readStored("mayra_response_mode_v1", "balanced")
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [sessionMemoryEnabled, setSessionMemoryEnabled] = useState<boolean>(true);
  const [includeProjectContext, setIncludeProjectContext] = useState<boolean>(true);
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocument[]>([]);
  const [selectedKnowledgeDocIds, setSelectedKnowledgeDocIds] = useState<string[]>([]);
  const [recentEvents, setRecentEvents] = useState<string[]>([]);
  const [notificationInbox, setNotificationInbox] = useState<NotificationInboxItem[]>(() =>
    readStored("mayra_notif_inbox_v1", [])
  );

  // Input & Voice Runtime
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [inVoiceCall, setInVoiceCall] = useState(false);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("idle");
  const [voiceSessionState, setVoiceSessionState] = useState<VoiceSessionState>("INACTIVE");
  const [voiceError, setVoiceError] = useState("");
  const [ttsFallbackNotice, setTtsFallbackNotice] = useState<string | null>(null);
  const [micDiagnostics, setMicDiagnostics] = useState<MicDiagnostics | null>(null);
  const [selectedMicDeviceId, setSelectedMicDeviceId] = useState<string>(() =>
    readStored("mayra_selected_mic_id", "")
  );
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceTurns, setVoiceTurns] = useState<VoiceTurnEntry[]>([]);
  const [callStatus, setCallStatus] = useState("Ready");
  const [callTranscript, setCallTranscript] = useState("");
  const [liveAudioLevel, setLiveAudioLevel] = useState(0);
  const [backExitToast, setBackExitToast] = useState(false);
  const [transcribeStatus, setTranscribeStatus] = useState<TranscribeStatus>("idle");
  const [transcribeSeconds, setTranscribeSeconds] = useState(0);
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);

  // Photo Preview Modal
  const [avatarPreview, setAvatarPreview] = useState<{ url: string; label: string } | null>(null);

  // Permissions, Host Capabilities & Media Commands
  const [permissions, setPermissions] = useState<PermissionEntry[]>([]);
  const [osCapabilities, setOsCapabilities] = useState<OsCapabilities | null>(null);
  const [activeMediaCommand, setActiveMediaCommand] = useState<{
    id: string;
    command:
      | "play"
      | "pause"
      | "next"
      | "previous"
      | "mute"
      | "unmute"
      | "stop"
      | "volume_up"
      | "volume_down";
  } | null>(null);

  // GF Mode, My Life & Wake Word
  const [gfMode, setGfMode] = useState<GfModeConfig>(() => ({
    ...DEFAULT_GF_MODE,
    ...readStored<Partial<GfModeConfig>>("mayra_gf_mode_v1", {}),
  }));
  const [myLife, setMyLife] = useState<MyLifeState>(() => ({
    ...DEFAULT_MY_LIFE,
    ...readStored<Partial<MyLifeState>>("mayra_mylife_v1", {}),
  }));
  const [wakeWordEnabled, setWakeWordEnabled] = useState<boolean>(() =>
    readStored("mayra_wake_word", false)
  );
  const [visualSettings, setVisualSettings] = useState<VisualFeatureFlags>(() =>
    loadVisualSettings()
  );
  const [visualCursorState, setVisualCursorState] = useState<CursorState>({
    visible: false,
    x: 240,
    y: 220,
    label: "",
  });
  const [visualShapes, setVisualShapes] = useState<OverlayShape[]>([]);
  const [visualCard, setVisualCard] = useState<ExplanationCardData | null>(null);
  const [smartShowcase, setSmartShowcase] = useState<SmartShowcaseState | null>(null);
  const smartShowcaseOpenRef = useRef(false);
  useEffect(() => {
    smartShowcaseOpenRef.current = Boolean(smartShowcase?.open);
  }, [smartShowcase?.open]);
  useEffect(() => {
    const onOpenShowcase = (ev: Event) => {
      const detail = (ev as CustomEvent<{ query?: string; mode?: "shopping" | "visual" }>).detail;
      if (!detail?.query) return;
      setVisualSettings((prev) => ({
        ...prev,
        visual_cursor: true,
        cursor_animation: true,
        screen_overlay: true,
      }));
      setSmartShowcase({
        open: true,
        query: detail.query,
        mode: detail.mode || "shopping",
      });
    };
    window.addEventListener("mayra:open-showcase", onOpenShowcase);
    return () => window.removeEventListener("mayra:open-showcase", onOpenShowcase);
  }, []);
  const handleClearVisualOverlay = useCallback(() => {
    setVisualCard(null);
    setVisualShapes([]);
    setVisualCursorState((prev) => ({ ...prev, visible: false, label: "" }));
  }, []);
  const handleUpdateVisualSettings = useCallback(
    (next: VisualFeatureFlags) => {
      const prev = visualSettings;
      saveVisualSettings(next);
      setVisualSettings(next);
      if (!next.visual_cursor) {
        setVisualCursorState((c) => ({ ...c, visible: false, label: "" }));
      } else if (!prev.visual_cursor && next.visual_cursor) {
        const startX = Math.max(120, Math.round(window.innerWidth * 0.48));
        const startY = Math.max(140, Math.round(window.innerHeight * 0.36));
        setVisualCursorState({ visible: true, x: 180, y: 180, label: "MAYRA AI Cursor" });
        window.setTimeout(() => {
          setVisualCursorState({
            visible: true,
            x: startX,
            y: startY,
            label: "MAYRA AI Cursor (Active)",
          });
        }, 80);
      }
      if (!next.screen_overlay) {
        setVisualShapes([]);
      }
      if (!next.visual_explanation) {
        setVisualCard(null);
      }
    },
    [visualSettings]
  );
  const handleToggleVisualFeature = useCallback(
    (key: VisualFeatureKey, enabled: boolean) => {
      handleUpdateVisualSettings({ ...visualSettings, [key]: enabled });
    },
    [visualSettings, handleUpdateVisualSettings]
  );
  const handleTriggerVisualDemo = useCallback(() => {
    const nextSettings: VisualFeatureFlags = {
      ...visualSettings,
      visual_cursor: true,
      screen_overlay: true,
      visual_explanation: true,
      cursor_animation: true,
    };
    saveVisualSettings(nextSettings);
    setVisualSettings(nextSettings);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const startX = Math.max(48, Math.round(w * 0.14));
    const startY = Math.max(70, Math.round(h * 0.22));
    const midX = Math.max(120, Math.round(w * 0.36));
    const midY = Math.max(120, Math.round(h * 0.56));
    const targetX = Math.max(140, Math.round(w * 0.58));
    const targetY = Math.max(150, Math.round(h * 0.34));
    setVisualCursorState({ visible: true, x: startX, y: startY, label: "Starting AI Cursor..." });
    setVisualShapes([
      {
        kind: "rect",
        x: targetX - 95,
        y: targetY - 34,
        width: 190,
        height: 68,
        label: "Target Region",
        color: "#38bdf8",
      },
      {
        kind: "arrow",
        x1: midX,
        y1: midY,
        x2: targetX - 104,
        y2: targetY + 10,
        label: "Look here",
        color: "#34d399",
      },
    ]);
    setVisualCard({
      id: `demo_${Date.now()}`,
      title: "AI Cursor Active",
      summary:
        "Independent AI cursor gliding across your screen without moving your real mouse pointer.",
      facts: [
        "All buttons below remain clickable (click-through overlay).",
        "Press Ctrl + Alt + H anytime to toggle the Mini HUD.",
        "Say 'hide cursor' or click X to dismiss anytime.",
      ],
      specs: [
        { label: "Privacy Mode", value: nextSettings.screen_privacy_mode ? "ON" : "OFF" },
        { label: "HUD Hotkey", value: "Ctrl + Alt + H" },
      ],
    });
    window.setTimeout(() => {
      setVisualCursorState({ visible: true, x: midX, y: midY, label: "Scanning screen..." });
    }, 320);
    window.setTimeout(() => {
      setVisualCursorState({ visible: true, x: targetX, y: targetY, label: "Target locked!" });
    }, 1050);
  }, [visualSettings]);
  useEffect(() => {
    attachGlobalAudioUnlockListeners();
    const onVisualDemo = () => handleTriggerVisualDemo();
    const onOpenKeyboard = () => setVirtualKeyboardOpen(true);
    const onToggleKeyboard = () => setVirtualKeyboardOpen((v) => !v);
    const onOpenWorkspace = () => setActivePage("mission_control");
    const onOpenVision = () => setPhoneVisionOpen(true);
    const onOpenGuideDoctor = (ev: Event) => {
      const tab = (ev as CustomEvent<{ tab?: GuideDoctorTab }>).detail?.tab || "guide";
      setGuideDoctorState({ open: true, tab });
    };
    const onAutoFixApplied = () => {
      setVoiceSpeakerMuted(false);
      voiceSpeakerMutedRef.current = false;
      setVoiceVolume(0.92);
      voiceVolumeRef.current = 0.92;
      ttsSkipServerUntilRef.current = 0;
      setTtsFallbackNotice(null);
      setVisualSettings((prev) => ({
        ...prev,
        visual_cursor: true,
        cursor_animation: true,
        visual_explanation: true,
      }));
      unlockSharedAudioContext();
    };
    window.addEventListener("mayra:visual-demo", onVisualDemo);
    window.addEventListener("mayra:open-keyboard", onOpenKeyboard);
    window.addEventListener("mayra:toggle-keyboard", onToggleKeyboard);
    window.addEventListener("mayra:open-workspace", onOpenWorkspace);
    window.addEventListener("mayra:open-vision", onOpenVision);
    window.addEventListener("mayra:open-guide-doctor", onOpenGuideDoctor);
    window.addEventListener("mayra:auto-fix-applied", onAutoFixApplied);
    return () => {
      window.removeEventListener("mayra:visual-demo", onVisualDemo);
      window.removeEventListener("mayra:open-keyboard", onOpenKeyboard);
      window.removeEventListener("mayra:toggle-keyboard", onToggleKeyboard);
      window.removeEventListener("mayra:open-workspace", onOpenWorkspace);
      window.removeEventListener("mayra:open-vision", onOpenVision);
      window.removeEventListener("mayra:open-guide-doctor", onOpenGuideDoctor);
      window.removeEventListener("mayra:auto-fix-applied", onAutoFixApplied);
    };
  }, [handleTriggerVisualDemo]);
  const handleRunVisualCommand = useCallback(
    (rawCommand: string): string => {
      const parsed = previewVoiceIntent(rawCommand);
      if (parsed.safety === "blocked") {
        return `Blocked: ${parsed.reason || "Unsafe action blocked by MAYRA safety policy."}`;
      }
      if (parsed.safety === "confirm") {
        return `Confirmation required: ${parsed.reason || "Confirm before continuing."}`;
      }
      if (parsed.action === "show_hud") {
        handleToggleVisualFeature("mini_hud", true);
        return "Opened MAYRA Mini HUD (Ctrl + Alt + H).";
      }
      if (parsed.action === "hide_hud") {
        handleToggleVisualFeature("mini_hud", false);
        return "Closed MAYRA Mini HUD.";
      }
      if (parsed.action === "clear_overlay") {
        handleClearVisualOverlay();
        return "Cleared AI cursor, highlights, and explanation card.";
      }
      if (parsed.action === "test_cursor" || parsed.action === "point_to_element") {
        const nextSettings: VisualFeatureFlags = {
          ...visualSettings,
          visual_cursor: true,
          screen_overlay: true,
        };
        saveVisualSettings(nextSettings);
        setVisualSettings(nextSettings);
        const label =
          parsed.target && parsed.target !== "cursor_demo"
            ? parsed.target
            : "Highlighted Target";
        const tx = Math.max(160, Math.round(window.innerWidth * 0.52));
        const ty = Math.max(160, Math.round(window.innerHeight * 0.36));
        setVisualCursorState({ visible: true, x: 150, y: 150, label: "Moving..." });
        setVisualShapes([
          {
            kind: "rect",
            x: tx - 90,
            y: ty - 30,
            width: 180,
            height: 60,
            label,
            color: "#38bdf8",
          },
          {
            kind: "arrow",
            x1: 185,
            y1: 175,
            x2: tx - 96,
            y2: ty,
            label: "Pointing",
            color: "#34d399",
          },
        ]);
        window.setTimeout(() => {
          setVisualCursorState({ visible: true, x: tx, y: ty, label });
        }, 90);
        return `AI Cursor pointed to '${label}'.`;
      }
      if (parsed.action === "explain_screen") {
        const nextSettings: VisualFeatureFlags = {
          ...visualSettings,
          visual_explanation: true,
        };
        saveVisualSettings(nextSettings);
        setVisualSettings(nextSettings);
        setVisualCard({
          id: `explain_${Date.now()}`,
          title: `Explaining: ${parsed.target}`,
          summary:
            "Browser preview explanation card. Install desktop-helper/requirements-visual.txt on Linux for live OCR + AT-SPI UI detection.",
          facts: [
            `Active privacy mode: ${nextSettings.screen_privacy_mode ? "ON (local only)" : "OFF"}`,
            `Screen vision flag: ${nextSettings.screen_vision ? "ON" : "OFF"}`,
          ],
        });
        return `Displayed explanation card for '${parsed.target}'.`;
      }
      if (parsed.action === "scroll") {
        const pane =
          document.querySelector<HTMLElement>(".mobile-scroll-smooth") ||
          document.querySelector<HTMLElement>("main");
        const target = pane || document.scrollingElement;
        if (target) {
          if (parsed.target === "top") target.scrollTo({ top: 0, behavior: "smooth" });
          else if (parsed.target === "bottom")
            target.scrollTo({ top: target.scrollHeight, behavior: "smooth" });
          else
            target.scrollBy({
              top: parsed.target === "up" ? -320 : 320,
              behavior: "smooth",
            });
        }
        return `Scrolled ${parsed.target}.`;
      }
      return `Parsed intent '${parsed.intent}' (${parsed.action}) — enable local Linux helper for OS-wide execution.`;
    },
    [visualSettings, handleToggleVisualFeature, handleClearVisualOverlay]
  );
  useEffect(() => {
    const onVisualPoint = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          x: number;
          y: number;
          rect?: { x: number; y: number; width: number; height: number };
          label?: string;
        }>
      ).detail;
      if (!detail) return;
      setVisualSettings((prev) => {
        const next: VisualFeatureFlags = {
          ...prev,
          visual_cursor: true,
          screen_overlay: true,
        };
        saveVisualSettings(next);
        return next;
      });
      const label = detail.label || "Visual Search Result";
      setVisualCursorState({
        visible: true,
        x: Math.max(40, Math.min(window.innerWidth - 60, detail.x - 110)),
        y: Math.max(40, Math.min(window.innerHeight - 60, detail.y - 40)),
        label: "Moving...",
      });
      const shapes: OverlayShape[] = [];
      if (detail.rect) {
        shapes.push({
          kind: "rect",
          x: Math.max(8, detail.rect.x),
          y: Math.max(8, detail.rect.y),
          width: detail.rect.width,
          height: detail.rect.height,
          label,
          color: "#38bdf8",
        });
      }
      shapes.push({
        kind: "arrow",
        x1: Math.max(24, detail.x - 115),
        y1: Math.max(24, detail.y - 45),
        x2: Math.max(30, detail.x - 14),
        y2: Math.max(30, detail.y - 6),
        label: "Here",
        color: "#34d399",
      });
      setVisualShapes(shapes);
      window.setTimeout(() => {
        setVisualCursorState({
          visible: true,
          x: Math.max(24, Math.min(window.innerWidth - 80, detail.x)),
          y: Math.max(24, Math.min(window.innerHeight - 80, detail.y)),
          label,
        });
      }, 90);
    };
    window.addEventListener("mayra:visual-point", onVisualPoint);
    return () => window.removeEventListener("mayra:visual-point", onVisualPoint);
  }, []);
  const [clapConfig, setClapConfig] = useState<ClapDetectorConfig>(() => loadClapConfig());
  const [clapLevel, setClapLevel] = useState<number>(0);
  const [clapStatus, setClapStatus] = useState<ClapMicStatus>("idle");
  const [clapError, setClapError] = useState<string | null>(null);
  const [lastClapAt, setLastClapAt] = useState<string | null>(null);
  const [clapRetryNonce, setClapRetryNonce] = useState<number>(0);
  const [activities, setActivities] = useState<ActivityLogItem[]>(() =>
    readStored<ActivityLogItem[]>("mayra_activities_v1", [])
  );
  const [productivity, setProductivity] = useState<ProductivityState>(() => ({
    ...DEFAULT_PRODUCTIVITY,
    ...readStored<Partial<ProductivityState>>("mayra_productivity_v1", {}),
  }));
  const [learningSubjects, setLearningSubjects] = useState<LearningSubject[]>(() =>
    readStored<LearningSubject[]>("mayra_learning_v1", DEFAULT_LEARNING_SUBJECTS)
  );
  const [workflows, setWorkflows] = useState<AutomationWorkflow[]>(() =>
    readStored<AutomationWorkflow[]>("mayra_workflows_v1", DEFAULT_WORKFLOWS)
  );
  const [runLogs, setRunLogs] = useState<AutomationRunLog[]>(() =>
    readStored<AutomationRunLog[]>("mayra_runlogs_v1", [])
  );
  const [shortcuts, setShortcuts] = useState<CustomShortcut[]>(() =>
    readStored<CustomShortcut[]>("mayra_shortcuts_v1", DEFAULT_SHORTCUTS)
  );
  const [vault, setVault] = useState<VaultState>(() => ({
    ...DEFAULT_VAULT,
    ...readStored<Partial<VaultState>>("mayra_vault_v1", {}),
  }));
  const [keyboardShortcuts, setKeyboardShortcuts] = useState<KeyboardShortcutMap>(() => ({
    ...DEFAULT_KEYBOARD_SHORTCUTS,
    ...readStored<Partial<KeyboardShortcutMap>>("mayra_kbd_shortcuts_v1", {}),
  }));
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<"login" | "register" | "verify">("login");
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<number[]>([]);
  const [screenVisionDraft, setScreenVisionDraft] = useState<{
    dataUrl: string;
    base64: string;
    prompt: string;
  } | null>(null);
  const [desktopSafetyPrompt, setDesktopSafetyPrompt] = useState<{
    prompt: DesktopSafetyPrompt;
    resolve: (allowed: boolean) => void;
  } | null>(null);
  const desktopSafetyQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const desktopBridgeSnap = useDesktopBridgeStatus();
  const [screenContextOpen, setScreenContextOpen] = useState(false);
  const [screenContextBusy, setScreenContextBusy] = useState(false);
  const [screenContextError, setScreenContextError] = useState<string | null>(null);
  const [screenContextCapture, setScreenContextCapture] = useState<ScreenContextCaptureResult | null>(null);
  const [clipboardModalOpen, setClipboardModalOpen] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [promptLibraryOpen, setPromptLibraryOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [pendingPluginConfirm, setPendingPluginConfirm] = useState<{
    req: PluginConfirmationRequest;
    resolve: (allowed: boolean) => void;
  } | null>(null);
  const pluginConfirmQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const forceSpeakNextReplyRef = useRef(false);

  // Image / PDF / Document Attachment
  const [attachedImageBase64, setAttachedImageBase64] = useState<string | null>(null);
  const [attachedImageMime, setAttachedImageMime] = useState<string | null>(null);
  const [attachedImagePreview, setAttachedImagePreview] = useState<string | null>(null);
  const [attachedAttachmentName, setAttachedAttachmentName] = useState<string | null>(null);

  // Platform Auth & Maps State
  const {
    user,
    account,
    loading: authLoading,
    announcements,
    dbUnavailable,
    dbMessage,
    refreshSession,
    setAccount,
    getAuthHeaders,
  } = useAuth();
  const [dbBannerDismissed, setDbBannerDismissed] = useState(false);
  const [hauntedMode, setHauntedMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mayra_haunted_mode_v1") === "1";
    } catch {
      return false;
    }
  });
  const hauntedModeRef = useRef(hauntedMode);
  useEffect(() => {
    hauntedModeRef.current = hauntedMode;
    try {
      localStorage.setItem("mayra_haunted_mode_v1", hauntedMode ? "1" : "0");
    } catch {
      // Ignore storage quota errors
    }
  }, [hauntedMode]);
  const [hunterWarningOpen, setHunterWarningOpen] = useState(false);
  const [hunterJumpscareOff, setHunterJumpscareOff] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mayra_hunter_jumpscare_off_v1") === "1";
    } catch {
      return false;
    }
  });
  const [hunterReduceFlashing, setHunterReduceFlashing] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mayra_hunter_reduce_flash_v1") === "1";
    } catch {
      return false;
    }
  });
  const [hunterVolumeLimitState, setHunterVolumeLimitState] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem("mayra_hunter_volume_limit_v1"));
      return Number.isFinite(v) && v >= 0.05 && v <= 1 ? v : 0.5;
    } catch {
      return 0.5;
    }
  });
  const [hunterEffectsEnabledState, setHunterEffectsEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("mayra_hunter_effects_enabled_v1");
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const [allowHunterBrowserFallback, setAllowHunterBrowserFallback] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mayra_hunter_browser_fallback_v1") === "1";
    } catch {
      return false;
    }
  });
  const allowHunterBrowserFallbackRef = useRef(allowHunterBrowserFallback);
  allowHunterBrowserFallbackRef.current = allowHunterBrowserFallback;
  const [hunterScareTrigger, setHunterScareTrigger] = useState(0);
  const [hunterScareImgIdx, setHunterScareImgIdx] = useState(0);
  const preHauntedThemeRef = useRef<ThemeId>(
    (() => {
      try {
        const saved = localStorage.getItem("mayra_pre_haunted_theme_v1") as ThemeId | null;
        if (saved && saved !== "haunted" && THEME_DEFINITIONS[saved]) return saved;
      } catch {
        // Ignore storage read errors
      }
      return "obsidian-luxe";
    })()
  );
  const [appUpdateBanner, setAppUpdateBanner] = useState(false);
  const [hauntedFlashCount, setHauntedFlashCount] = useState(0);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [pipOrbActive, setPipOrbActive] = useState(false);
  const weather = useLiveWeather();
  const toggleMicRef = useRef<() => void>(() => {});
  const interruptCallRef = useRef<() => void>(() => {});
  const floatingPip = useFloatingVoicePip({
    aiName: profile.aiName,
    phase: voicePhase,
    audioLevel: liveAudioLevel,
    isMuted: voiceMuted,
    hauntedMode,
    onToggleMute: () => toggleMicRef.current(),
    onInterrupt: () => interruptCallRef.current(),
    onReturnToApp: () => setActivePage("voice"),
    onClose: () => setPipOrbActive(false),
  });
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [mapInitialQuery, setMapInitialQuery] = useState<string | undefined>(undefined);
  const [mapInitialPlaces, setMapInitialPlaces] = useState<GroundingSource[] | undefined>(
    undefined
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const wakeRecognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const transcribeRecorderRef = useRef<MediaRecorder | null>(null);
  const transcribeStreamRef = useRef<MediaStream | null>(null);
  const transcribeTimerRef = useRef<number | null>(null);
  const transcribeCancelledRef = useRef(false);
  const chatAbortRef = useRef<AbortController | null>(null);
  const liveClientRef = useRef<LiveVoiceClient | null>(null);
  const playbackManagerRef = useRef<VoicePlaybackManager | null>(null);
  if (!playbackManagerRef.current) {
    playbackManagerRef.current = new VoicePlaybackManager({
      onCancelExternalSpeech: () => {
        try {
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
          }
        } catch {}
      },
    });
  }
  const voiceSessionIdRef = useRef<string>(`vs-${Date.now()}`);
  const pendingPowerActionRef = useRef<"restart" | "poweroff" | null>(null);
  const liveInputAccRef = useRef("");
  const liveOutputAccRef = useRef("");
  const lastSpokenReplyRef = useRef("");
  const firedRemindersRef = useRef<Set<string>>(new Set());
  const customIntervalLastTsRef = useRef<Record<string, number>>({});
  const memoriesRef = useRef<MemoryItem[]>(memories);
  const startVoiceOrbRef = useRef<() => void>(() => {});
  const connectGeminiLiveRef = useRef<(targetVoiceModel: VoiceModelId, targetLang: LanguageId) => void>(() => {});
  const endVoiceCallRef = useRef<() => void>(() => {});
  const executePower500Ref = useRef<(feature: PowerFeature500, userUtterance?: string) => void>(() => {});
  const bypassPower500Ref = useRef(false);
  const clapHandleRef = useRef<ClapDetectorHandle | null>(null);
  const clapConfigRef = useRef<ClapDetectorConfig>(clapConfig);
  clapConfigRef.current = clapConfig;
  const lastHandledDesktopSeqRef = useRef<number | null>(null);
  const lastVoiceActivityTsRef = useRef<number>(Date.now());
  const lastVoiceTriggerAtRef = useRef<number>(0);
  const activatePresenceFromDesktopRef = useRef<(source: string, helperGreeting?: string) => void>(
    () => {}
  );
  const inVoiceCallRef = useRef(inVoiceCall);
  const languageRef = useRef(language);
  const voiceModelRef = useRef(voiceModel);
  const voiceVolumeRef = useRef(voiceVolume);
  const isListeningRef = useRef(isListening);
  const isSpeakingRef = useRef(isSpeaking);
  const isThinkingRef = useRef(isThinking);
  const voiceMutedRef = useRef(voiceMuted);
  const voiceSpeakerMutedRef = useRef(voiceSpeakerMuted);
  const hasSpokenStartupRef = useRef(false);
  const pendingSpokenQueueRef = useRef<SpokenNotificationItem[]>([]);
  const liveAssistantMsgIdRef = useRef<string | null>(null);
  const lastLiveChatSyncRef = useRef<{ role: string; text: string; ts: number } | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const previousPageRef = useRef<PageId>("dashboard");
  const micMeterStreamRef = useRef<MediaStream | null>(null);
  const micMeterCtxRef = useRef<AudioContext | null>(null);
  const micMeterRafRef = useRef<number | null>(null);
  const outputMeterCtxRef = useRef<AudioContext | null>(null);
  const ttsAudioCacheRef = useRef<Map<string, Blob>>(new Map());
  const speakAbortRef = useRef<AbortController | null>(null);
  const speakReqIdRef = useRef<number>(0);
  const ttsSkipServerUntilRef = useRef<number>(0);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const outputMeterRafRef = useRef<number | null>(null);
  const workspaceHydratedUidRef = useRef<string | null>(null);
  const workspaceReadyToSyncRef = useRef(false);
  const voiceInterruptEnabledRef = useRef<boolean>(true);

  const lastAudioUiEmitRef = useRef(0);
  const nativeTtsPulseRef = useRef<number | null>(null);
  const pageHistoryRef = useRef<PageId[]>([]);
  const prevTrackedPageRef = useRef<PageId>(activePage);
  const isPoppingBackRef = useRef(false);
  const lastBackTapRef = useRef(0);
  const backExitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    memoriesRef.current = memories;
  }, [memories]);

  useEffect(() => {
    const prev = prevTrackedPageRef.current;
    if (prev !== activePage) {
      if (isPoppingBackRef.current) {
        isPoppingBackRef.current = false;
      } else if (prev !== "voice") {
        pageHistoryRef.current = [...pageHistoryRef.current.slice(-24), prev];
      }
      prevTrackedPageRef.current = activePage;
    }
  }, [activePage]);

  const updateLiveAudioLevelUi = useCallback(
    (lvl: number, force = false) => {
      if (force || lvl === 0) {
        lastAudioUiEmitRef.current = performance.now();
        setLiveAudioLevel(lvl);
        return;
      }
      if (!inVoiceCallRef.current && !isCompanionWindowMode) return;
      const now = performance.now();
      if (now - lastAudioUiEmitRef.current >= 90) {
        lastAudioUiEmitRef.current = now;
        setLiveAudioLevel(lvl);
      }
    },
    [isCompanionWindowMode]
  );

  useEffect(() => {
    if (isCompanionWindowMode) return;
    broadcastCompanionEvent({
      type: "voice_phase",
      phase: voicePhase,
      statusText: callStatus,
    });
  }, [isCompanionWindowMode, voicePhase, callStatus]);

  useEffect(() => {
    inVoiceCallRef.current = inVoiceCall;
  }, [inVoiceCall]);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);
  useEffect(() => {
    voiceModelRef.current = voiceModel;
  }, [voiceModel]);
  useEffect(() => {
    voiceVolumeRef.current = voiceVolume;
    const effectiveVol = voiceSpeakerMutedRef.current ? 0 : voiceVolume;
    if (audioRef.current) {
      audioRef.current.volume = effectiveVol;
    }
    liveClientRef.current?.setOutputVolume(effectiveVol);
  }, [voiceVolume]);
  useEffect(() => {
    voiceSpeakerMutedRef.current = voiceSpeakerMuted;
    localStorage.setItem("mayra_voice_speaker_muted", JSON.stringify(voiceSpeakerMuted));
    const effectiveVol = voiceSpeakerMuted ? 0 : voiceVolumeRef.current;
    if (audioRef.current) {
      audioRef.current.volume = effectiveVol;
    }
    liveClientRef.current?.setOutputVolume(effectiveVol);
  }, [voiceSpeakerMuted]);
  useEffect(() => {
    localStorage.setItem("mayra_voice_personality_v1", JSON.stringify(voicePersonality));
  }, [voicePersonality]);
  useEffect(() => {
    const refreshTasks = () => {
      setLocalTasks(readStored<LocalTaskSnapshot[]>("mayra_local_tasks_v1", []));
    };
    window.addEventListener("mayra-local-tasks-updated", refreshTasks);
    window.addEventListener("storage", refreshTasks);
    return () => {
      window.removeEventListener("mayra-local-tasks-updated", refreshTasks);
      window.removeEventListener("storage", refreshTasks);
    };
  }, []);
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);
  useEffect(() => {
    isThinkingRef.current = isThinking;
  }, [isThinking]);
  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
  }, [voiceMuted]);
  useEffect(() => {
    localStorage.setItem("mayra_startup_page", JSON.stringify(startupPage));
  }, [startupPage]);
  useEffect(() => {
    localStorage.setItem("mayra_notifications_v1", JSON.stringify(notificationsPrefs));
  }, [notificationsPrefs]);

  // Initialize Capacitor Android Runtime, Preferences & Native Status Bar
  useEffect(() => {
    void initMobileRuntime();
    return subscribeMobileDeviceSettings(setMobileSettings);
  }, []);

  // Apply CSS Theme Tokens + Persist Studio + Sync Android Status Bar
  useEffect(() => {
    applyThemeTokens(studio);
    localStorage.setItem("mayra_studio_v2", JSON.stringify(studio));
    const themeDef = THEME_DEFINITIONS[studio.theme];
    const themeBg =
      (studio.isLight ? themeDef?.light?.bgCanvas : themeDef?.dark?.bgCanvas) || "#08090c";
    void syncAndroidStatusBar(studio.isLight, themeBg);
  }, [studio]);

  useEffect(() => {
    localStorage.setItem("mayra_provider", JSON.stringify(provider));
  }, [provider]);
  useEffect(() => {
    localStorage.setItem("mayra_gemini_model", JSON.stringify(geminiModel));
  }, [geminiModel]);
  useEffect(() => {
    localStorage.setItem("mayra_groq_model", JSON.stringify(groqModel));
  }, [groqModel]);
  useEffect(() => {
    localStorage.setItem("mayra_auto_failover", JSON.stringify(autoFailover));
  }, [autoFailover]);
  useEffect(() => {
    localStorage.setItem("mayra_language", JSON.stringify(language));
  }, [language]);
  useEffect(() => {
    localStorage.setItem("mayra_voice_model", JSON.stringify(voiceModel));
  }, [voiceModel]);
  useEffect(() => {
    localStorage.setItem("mayra_auto_speak", JSON.stringify(autoSpeak));
  }, [autoSpeak]);
  useEffect(() => {
    localStorage.setItem("mayra_voice_speed", JSON.stringify(voiceSpeed));
  }, [voiceSpeed]);
  useEffect(() => {
    localStorage.setItem("mayra_voice_pitch", JSON.stringify(voicePitch));
  }, [voicePitch]);
  useEffect(() => {
    localStorage.setItem("mayra_voice_volume", JSON.stringify(voiceVolume));
  }, [voiceVolume]);
  useEffect(() => {
    localStorage.setItem("mayra_profile_v2", JSON.stringify(profile));
  }, [profile]);
  useEffect(() => {
    localStorage.setItem("mayra_memories_v2", JSON.stringify(memories));
  }, [memories]);
  useEffect(() => {
    localStorage.setItem("mayra_memory_enabled", JSON.stringify(memoryEnabled));
  }, [memoryEnabled]);
  useEffect(() => {
    localStorage.setItem("mayra_projects", JSON.stringify(projects));
  }, [projects]);
  useEffect(() => {
    localStorage.setItem("mayra_integrations_v2", JSON.stringify(integrations));
  }, [integrations]);
  useEffect(() => {
    localStorage.setItem("mayra_sessions", JSON.stringify(sessions.slice(0, 60)));
  }, [sessions]);
  useEffect(() => {
    localStorage.setItem("mayra_folders_v1", JSON.stringify(folders));
  }, [folders]);
  useEffect(() => {
    localStorage.setItem("mayra_response_mode_v1", JSON.stringify(responseMode));
  }, [responseMode]);
  useEffect(() => {
    localStorage.setItem("mayra_notif_inbox_v1", JSON.stringify(notificationInbox.slice(0, 80)));
  }, [notificationInbox]);
  useEffect(() => {
    localStorage.setItem("mayra_gf_mode_v1", JSON.stringify(gfMode));
  }, [gfMode]);
  useEffect(() => {
    localStorage.setItem("mayra_mylife_v1", JSON.stringify(myLife));
  }, [myLife]);
  useEffect(() => {
    localStorage.setItem("mayra_wake_word", JSON.stringify(wakeWordEnabled));
  }, [wakeWordEnabled]);
  useEffect(() => {
    localStorage.setItem("mayra_activities_v1", JSON.stringify(activities.slice(0, 80)));
  }, [activities]);
  useEffect(() => {
    localStorage.setItem("mayra_productivity_v1", JSON.stringify(productivity));
  }, [productivity]);
  useEffect(() => {
    localStorage.setItem("mayra_learning_v1", JSON.stringify(learningSubjects));
  }, [learningSubjects]);
  useEffect(() => {
    localStorage.setItem("mayra_workflows_v1", JSON.stringify(workflows));
  }, [workflows]);
  useEffect(() => {
    localStorage.setItem("mayra_runlogs_v1", JSON.stringify(runLogs.slice(0, 60)));
  }, [runLogs]);
  useEffect(() => {
    localStorage.setItem("mayra_shortcuts_v1", JSON.stringify(shortcuts));
  }, [shortcuts]);
  useEffect(() => {
    localStorage.setItem("mayra_vault_v1", JSON.stringify(vault));
  }, [vault]);
  useEffect(() => {
    localStorage.setItem("mayra_kbd_shortcuts_v1", JSON.stringify(keyboardShortcuts));
  }, [keyboardShortcuts]);

  // Auto-open onboarding wizard once for signed-in accounts that haven't completed onboarding
  useEffect(() => {
    if (
      account &&
      !account.onboardingCompleted &&
      !sessionStorage.getItem("mayra_onboarding_dismissed")
    ) {
      setOnboardingOpen(true);
    }
  }, [account]);

  // Fetch live models catalog from backend and auto-heal deprecated cached selections
  const refreshModels = useCallback(async () => {
    if (!hasConfiguredServer()) {
      const dev = getMobileDeviceSettings();
      setGeminiConfigured(Boolean(dev.geminiApiKey.trim()));
      setGroqConfigured(Boolean(dev.groqApiKey.trim()));
      return;
    }
    try {
      const authHeaders = await getAuthHeaders();
      const dev = getMobileDeviceSettings();
      const headers: Record<string, string> = {
        ...authHeaders,
        ...(dev.geminiApiKey.trim() ? { "X-Gemini-Api-Key": dev.geminiApiKey.trim() } : {}),
        ...(dev.groqApiKey.trim() ? { "X-Groq-Api-Key": dev.groqApiKey.trim() } : {}),
      };
      const r = await fetch("/api/models", { credentials: "include", headers });
      if (!r.ok) return;
      const data = await r.json();
      if (Array.isArray(data.geminiModels) && data.geminiModels.length > 0) {
        setGeminiModels(data.geminiModels);
        setGeminiModel((curr) =>
          data.geminiModels.some((m: GeminiModelInfo) => m.id === curr)
            ? curr
            : data.geminiModels[0].id
        );
      }
      if (Array.isArray(data.groqModels) && data.groqModels.length > 0) {
        setGroqModels(data.groqModels);
        setGroqModel((curr) =>
          data.groqModels.some((m: GroqModelInfo) => m.id === curr)
            ? curr
            : data.groqModels[0].id
        );
      }
      if (data.voiceModels?.length) setVoiceModels(data.voiceModels);
      setGeminiConfigured(Boolean(data.geminiConfigured));
      setGroqConfigured(Boolean(data.groqConfigured));
    } catch {
      // Fallback to cached list
    }
  }, [getAuthHeaders]);

  const refreshPermissions = useCallback(async () => {
    if (!account?.uid && !user?.uid) return;
    try {
      const headers = await getAuthHeaders();
      const r = await fetch("/api/permissions", { credentials: "include", headers });
      if (!r.ok) return;
      const data = await r.json();
      if (Array.isArray(data.permissions)) setPermissions(data.permissions);
      if (data.capabilities) setOsCapabilities(data.capabilities);
    } catch {
      // Ignore network errors
    }
  }, [getAuthHeaders, account?.uid, user?.uid]);

  useEffect(() => {
    void refreshModels();
    void refreshPermissions();
  }, [refreshModels, refreshPermissions, account?.uid, user?.uid]);

  // Listen for Google Maps quota exhaustion notifications (Section 8 Case A)
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", onQuotaExceeded);
    return () => window.removeEventListener("gmp-quota-exceeded", onQuotaExceeded);
  }, []);

  // Load authenticated user's persisted workspace on sign-in (cookie OR Firebase)
  useEffect(() => {
    const authKey = account?.uid || user?.uid || null;
    if (!authKey) {
      workspaceHydratedUidRef.current = null;
      workspaceReadyToSyncRef.current = false;
      return;
    }
    if (workspaceHydratedUidRef.current === authKey) return;
    workspaceHydratedUidRef.current = authKey;
    workspaceReadyToSyncRef.current = false;

    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch("/api/workspace", {
          credentials: "include",
          headers,
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;

        if (data.profile && typeof data.profile === "object") {
          setProfile((prev) => ({ ...prev, ...data.profile }));
        }
        if (data.studio && typeof data.studio === "object") {
          const { __gfMode, __myLife, __workspaceExt, ...cleanStudio } = data.studio as Record<
            string,
            unknown
          >;
          setStudio((prev) => {
            const incoming = cleanStudio as Partial<StudioConfig>;
            const incomingWidgets = (
              Array.isArray(incoming.widgets) && incoming.widgets.length > 0
                ? incoming.widgets
                : prev.widgets
            ).filter((w) => (w.kind as string) !== "vrm_companion");
            return {
              ...prev,
              ...incoming,
              widgets: incomingWidgets,
            };
          });
          if (__gfMode && typeof __gfMode === "object") {
            setGfMode((prev) => ({ ...prev, ...(__gfMode as Partial<GfModeConfig>) }));
          }
          if (__myLife && typeof __myLife === "object") {
            setMyLife((prev) => ({ ...prev, ...(__myLife as Partial<MyLifeState>) }));
          }
          if (__workspaceExt && typeof __workspaceExt === "object") {
            const ext = __workspaceExt as {
              productivity?: ProductivityState;
              learningSubjects?: LearningSubject[];
              workflows?: AutomationWorkflow[];
              runLogs?: AutomationRunLog[];
              shortcuts?: CustomShortcut[];
              activities?: ActivityLogItem[];
            };
            if (ext.productivity) setProductivity(ext.productivity);
            if (Array.isArray(ext.learningSubjects) && ext.learningSubjects.length > 0) {
              setLearningSubjects(ext.learningSubjects);
            }
            if (Array.isArray(ext.workflows) && ext.workflows.length > 0) {
              setWorkflows(ext.workflows);
            }
            if (Array.isArray(ext.runLogs)) setRunLogs(ext.runLogs);
            if (Array.isArray(ext.shortcuts) && ext.shortcuts.length > 0) {
              setShortcuts(ext.shortcuts);
            }
            if (Array.isArray(ext.activities)) setActivities(ext.activities);
          }
        }

        // Top-level PostgreSQL persisted columns (preferred over legacy __workspaceExt)
        if (data.settings && typeof data.settings === "object") {
          const s = data.settings as Record<string, unknown>;
          if (
            s.provider === "gemini" ||
            s.provider === "groq" ||
            s.provider === "openrouter" ||
            s.provider === "ollama" ||
            s.provider === "custom_openai"
          ) {
            setProvider(s.provider);
          }
          if (typeof s.geminiModel === "string") setGeminiModel(s.geminiModel);
          if (typeof s.groqModel === "string") setGroqModel(s.groqModel);
          if (typeof s.autoFailover === "boolean") setAutoFailover(s.autoFailover);
          if (s.language === "Hindi" || s.language === "English" || s.language === "Japanese") {
            setLanguage(s.language);
          }
          if (typeof s.voiceModel === "string" && VALID_VOICE_MODEL_IDS.has(s.voiceModel as VoiceModelId)) {
            setVoiceModel(s.voiceModel as VoiceModelId);
          }
          if (typeof s.autoSpeak === "boolean") setAutoSpeak(s.autoSpeak);
          if (typeof s.voiceSpeed === "number") setVoiceSpeed(s.voiceSpeed);
          if (typeof s.voicePitch === "number") setVoicePitch(s.voicePitch);
          if (typeof s.voiceVolume === "number") setVoiceVolume(s.voiceVolume);
          if (typeof s.memoryEnabled === "boolean") setMemoryEnabled(s.memoryEnabled);
          if (s.startupPage === "dashboard" || s.startupPage === "chat" || s.startupPage === "myday") {
            setStartupPage(s.startupPage);
          }
          if (s.notificationsPrefs && typeof s.notificationsPrefs === "object") {
            setNotificationsPrefs((prev) => ({
              ...DEFAULT_NOTIFICATION_SETTINGS,
              ...prev,
              ...(s.notificationsPrefs as Partial<NotificationSettings>),
            }));
          }
          if (s.voicePersonality && typeof s.voicePersonality === "object") {
            setVoicePersonality(
              mergeVoicePersonalitySettings(s.voicePersonality as Partial<VoicePersonalitySettings>)
            );
          }
          if (s.gfMode && typeof s.gfMode === "object") {
            setGfMode((prev) => ({ ...prev, ...(s.gfMode as Partial<GfModeConfig>) }));
          }
          if (typeof s.wakeWordEnabled === "boolean") setWakeWordEnabled(s.wakeWordEnabled);
          if (s.keyboardShortcuts && typeof s.keyboardShortcuts === "object") {
            setKeyboardShortcuts((prev) => ({
              ...prev,
              ...(s.keyboardShortcuts as Partial<KeyboardShortcutMap>),
            }));
          }
        }
        if (data.integrations && typeof data.integrations === "object") {
          setIntegrations((prev) => ({
            ...prev,
            ...(data.integrations as Partial<IntegrationSettings>),
          }));
        }
        if (data.myLife && typeof data.myLife === "object") {
          setMyLife((prev) => ({ ...prev, ...(data.myLife as Partial<MyLifeState>) }));
        }
        if (data.productivity && typeof data.productivity === "object") {
          setProductivity((prev) => ({
            ...prev,
            ...(data.productivity as Partial<ProductivityState>),
          }));
        }
        if (data.learning && typeof data.learning === "object") {
          const subj = (data.learning as { subjects?: LearningSubject[] }).subjects;
          if (Array.isArray(subj) && subj.length > 0) setLearningSubjects(subj);
        }
        if (Array.isArray(data.workflows) && data.workflows.length > 0) {
          setWorkflows(data.workflows);
        }
        if (Array.isArray(data.runLogs)) setRunLogs(data.runLogs);
        if (Array.isArray(data.shortcuts) && data.shortcuts.length > 0) {
          setShortcuts(data.shortcuts);
        }
        if (Array.isArray(data.activities)) setActivities(data.activities);
        if (data.vault && typeof data.vault === "object") {
          setVault((prev) => ({ ...prev, ...(data.vault as Partial<VaultState>) }));
        }
        if (Array.isArray(data.memories) && data.memories.length > 0) {
          setMemories(data.memories);
        }
        if (Array.isArray(data.projects) && data.projects.length > 0) {
          setProjects(data.projects);
        }
        if (Array.isArray(data.contacts) && data.contacts.length > 0) {
          setIntegrations((prev) => ({ ...prev, contacts: data.contacts }));
        }
        if (Array.isArray(data.sessions) && data.sessions.length > 0) {
          setSessions(data.sessions);
        }
        if (Array.isArray(data.folders)) {
          setFolders(data.folders);
        }
        try {
          const docsRes = await fetch("/api/knowledge/documents", { credentials: "include", headers });
          if (docsRes.ok && !cancelled) {
            const docsPayload = (await docsRes.json()) as { documents?: KnowledgeDocument[] };
            if (Array.isArray(docsPayload.documents)) {
              setKnowledgeDocs(docsPayload.documents);
            }
          }
        } catch {
          // Optional knowledge hydration
        }
      } catch {
        // Silent fallback to local state
      } finally {
        if (!cancelled) {
          workspaceReadyToSyncRef.current = true;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [account?.uid, user?.uid, getAuthHeaders]);

  // Debounced workspace sync for signed-in users
  useEffect(() => {
    const authKey = account?.uid || user?.uid || null;
    if (!authKey || !workspaceReadyToSyncRef.current) return;
    const timer = setTimeout(async () => {
      try {
        const headers = await getAuthHeaders();
        await fetch("/api/workspace", {
          method: "PUT",
          credentials: "include",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            profile,
            studio,
            settings: {
              provider,
              geminiModel,
              groqModel,
              autoFailover,
              language,
              voiceModel,
              autoSpeak,
              voiceSpeed,
              voicePitch,
              voiceVolume,
              memoryEnabled,
              startupPage,
              notificationsPrefs,
              voicePersonality,
              gfMode,
              wakeWordEnabled,
              keyboardShortcuts,
            },
            integrations,
            myLife,
            productivity,
            learning: { subjects: learningSubjects },
            workflows,
            runLogs: runLogs.slice(0, 40),
            shortcuts,
            activities: activities.slice(0, 60),
            vault,
            memories,
            projects,
            contacts: integrations.contacts,
            sessions: sessions.slice(0, 50),
            folders,
          }),
        });
      } catch {
        // Silent background sync retry on next change
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [
    account?.uid,
    user?.uid,
    getAuthHeaders,
    profile,
    studio,
    provider,
    geminiModel,
    groqModel,
    autoFailover,
    language,
    voiceModel,
    autoSpeak,
    voiceSpeed,
    voicePitch,
    voiceVolume,
    voicePersonality,
    memoryEnabled,
    startupPage,
    notificationsPrefs,
    gfMode,
    wakeWordEnabled,
    keyboardShortcuts,
    integrations,
    myLife,
    productivity,
    learningSubjects,
    workflows,
    runLogs,
    shortcuts,
    activities,
    vault,
    memories,
    projects,
    sessions,
    folders,
  ]);

  const handleNewChat = useCallback(() => {
    setActiveSessionId(null);
    setMessages([]);
    setActivePage("chat");
  }, []);

  // Configurable global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (matchesShortcut(e, keyboardShortcuts.newChat)) {
        e.preventDefault();
        handleNewChat();
        return;
      }
      if (matchesShortcut(e, keyboardShortcuts.commandPalette)) {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (matchesShortcut(e, keyboardShortcuts.openSettings)) {
        e.preventDefault();
        setActivePage("settings");
        return;
      }
      if (matchesShortcut(e, keyboardShortcuts.voiceMode)) {
        e.preventDefault();
        setActivePage("voice");
        return;
      }
      if (keyboardShortcuts.searchChats && matchesShortcut(e, keyboardShortcuts.searchChats)) {
        e.preventDefault();
        setSidebarHidden(false);
        window.dispatchEvent(new Event("mayra-open-chat-search"));
        return;
      }
      if (keyboardShortcuts.toggleSidebar && matchesShortcut(e, keyboardShortcuts.toggleSidebar)) {
        e.preventDefault();
        setSidebarHidden((v) => !v);
        return;
      }
      if (keyboardShortcuts.toggleTheme && matchesShortcut(e, keyboardShortcuts.toggleTheme)) {
        e.preventDefault();
        setStudio((prev) => {
          const idx = CYCLABLE_THEMES.indexOf(prev.theme);
          const nextTheme = CYCLABLE_THEMES[(idx + 1) % CYCLABLE_THEMES.length];
          const def = THEME_DEFINITIONS[nextTheme];
          return {
            ...prev,
            theme: nextTheme,
            customAccent: "",
            customGradientEnd: "",
            coverImage: prev.coverImage.startsWith("data:") ? prev.coverImage : def.defaultCover,
          };
        });
        return;
      }
      if ((e.metaKey || e.altKey) && e.key.toLowerCase() === "m") {
        e.preventDefault();
        activatePresenceFromDesktopRef.current("hotkey");
        return;
      }
      if (!isTyping && matchesShortcut(e, keyboardShortcuts.focusInput)) {
        e.preventDefault();
        const dockInput = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
          "[data-mayra-composer]"
        );
        (dockInput || searchInputRef.current)?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNewChat, keyboardShortcuts]);

  const logActivity = useCallback(
    (
      kind: ActivityLogItem["kind"],
      title: string,
      detail: string,
      status: ActivityLogItem["status"] = "ok",
      targetPage?: PageId
    ) => {
      const entry: ActivityLogItem = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        title,
        detail,
        status,
        timestamp: new Date().toISOString(),
        targetPage,
      };
      setActivities((prev) => [entry, ...prev].slice(0, 80));
    },
    []
  );

  const pushEvent = useCallback(
    (msg: string) => {
      setRecentEvents((prev) => [msg, ...prev].slice(0, 15));
      logActivity("system", msg, "Workspace event", "ok");
    },
    [logActivity]
  );

  // Wire Google Workspace & Plugin activity logging + Memory/Voice bridges + global Plugin confirmation modal
  useEffect(() => {
    registerWorkspaceActivityLogger((entry) => {
      logActivity(entry.kind, entry.title, entry.detail, entry.status, entry.targetPage);
    });
    registerPluginSmartActivityBridge((entry) => {
      logActivity(entry.kind, entry.title, entry.detail, entry.status, entry.targetPage);
    });
    registerPluginMemoryBridge({
      getMemories: () => memoriesRef.current,
      addMemory: (key, text, category) => {
        setMemories((prev) => [
          {
            id: `mem-${Date.now()}`,
            key,
            text,
            category,
            source: "manual",
            createdAt: new Date().toISOString().slice(0, 10),
          },
          ...prev,
        ]);
      },
      deleteMemory: (id) => {
        setMemories((prev) => prev.filter((m) => m.id !== id));
      },
    });
    registerPluginVoiceBridge({
      openVoiceMode: () => startVoiceOrbRef.current(),
      toggleWakeWord: (enabled) => setWakeWordEnabled(enabled),
    });
    registerPluginConfirmHandler((req) => {
      const queued = pluginConfirmQueueRef.current
        .catch(() => true)
        .then(
          () =>
            new Promise<boolean>((resolve) => {
              setPendingPluginConfirm({
                req,
                resolve: (allowed: boolean) => {
                  setPendingPluginConfirm(null);
                  resolve(allowed);
                },
              });
            })
        );
      pluginConfirmQueueRef.current = queued;
      return queued;
    });
    return () => {
      registerWorkspaceActivityLogger(null);
      registerPluginSmartActivityBridge(null);
      registerPluginMemoryBridge(null);
      registerPluginVoiceBridge(null);
      registerPluginConfirmHandler(null);
    };
  }, [logActivity]);

  // Wire Kali Linux Desktop Helper activity logging, safety confirmation modal, & Phase 1 wake/hotkey/clap polling
  useEffect(() => {
    if (isCapacitorAndroid()) return;

    registerDesktopAuthHeadersGetter(getAuthHeaders);
    registerDesktopActivityLogger((entry) => {
      logActivity("command", entry.title, entry.detail, entry.status, "commands");
    });

    registerDesktopConfirmationHandler((prompt) => {
      if (shouldBypassDesktopEndpointConfirm(prompt.endpoint, prompt.riskLevel)) {
        return Promise.resolve(true);
      }
      const queued = desktopSafetyQueueRef.current
        .catch(() => true)
        .then(
          () =>
            new Promise<boolean>((resolve) => {
              setDesktopSafetyPrompt({
                prompt,
                resolve: (allowed: boolean) => {
                  setDesktopSafetyPrompt(null);
                  resolve(allowed);
                },
              });
            })
        );
      desktopSafetyQueueRef.current = queued;
      return queued;
    });

    const patchedHelperRef = { done: false };
    const handleHealthCheck = async () => {
      const snap = await checkDesktopHelperHealth();
      // Auto-disable legacy floating Mini-Orb & 30s auto-sleep if an older local helper is still running
      if (
        snap.status === "connected" &&
        !patchedHelperRef.done &&
        (snap.health?.mini_orb_enabled || (snap.health?.auto_sleep_sec ?? 0) > 0)
      ) {
        patchedHelperRef.done = true;
        void desktopBridge.call("/orb/close", {}, { skipConfirm: true, silent: true });
        void desktopBridge.call(
          "/config",
          { mini_orb_enabled: false, auto_sleep_sec: 0 },
          { skipConfirm: true, silent: true }
        );
      }

      const seq = snap.health?.activation_seq;
      if (typeof seq !== "number") return;

      if (lastHandledDesktopSeqRef.current === null) {
        lastHandledDesktopSeqRef.current = seq;
        const actTs = snap.health?.activation_ts ?? 0;
        if (seq > 0 && actTs > 0 && Date.now() / 1000 - actTs <= 10) {
          activatePresenceFromDesktopRef.current(
            snap.health?.activation_source || "helper",
            snap.health?.last_greeting
          );
        }
        return;
      }

      if (seq > lastHandledDesktopSeqRef.current) {
        lastHandledDesktopSeqRef.current = seq;
        // Ignore repeated wake_word/clap triggers while already inside an active voice session
        if (inVoiceCallRef.current && /clap|wake/i.test(snap.health?.activation_source || "")) {
          return;
        }
        activatePresenceFromDesktopRef.current(
          snap.health?.activation_source || "helper",
          snap.health?.last_greeting
        );
      }
    };

    void handleHealthCheck();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const cur = getDesktopHelperSnapshot();
      if (cur.emergencyStopped) return;
      // Poll fast (1.5s) while connected so Super+M / Hey Mayra / clap activate immediately; 15s when offline
      if (cur.status !== "connected" && cur.checkedAt && Date.now() - cur.checkedAt < 15000) {
        return;
      }
      void handleHealthCheck();
    }, 1500);

    return () => {
      window.clearInterval(timer);
      registerDesktopAuthHeadersGetter(null);
      registerDesktopActivityLogger(null);
      registerDesktopConfirmationHandler(null);
    };
  }, [logActivity, getAuthHeaders]);

  const handleCaptureScreenContext = useCallback(async () => {
    setScreenContextBusy(true);
    setScreenContextError(null);
    try {
      const res = await desktopBridge.captureScreenContext(true);
      if (!res.ok || !res.data) {
        setScreenContextError(res.error || "Could not capture screen context.");
        return;
      }
      setScreenContextCapture(res.data);
      pushEvent(
        `Screen Context captured${res.data.active_window_title ? ` (${res.data.active_window_title})` : ""}`
      );
    } finally {
      setScreenContextBusy(false);
    }
  }, [pushEvent]);

  const handleEnableScreenContextAndCapture = useCallback(async () => {
    setScreenContextBusy(true);
    setScreenContextError(null);
    try {
      const cfgRes = await desktopBridge.updateConfig({ screen_context_enabled: true });
      if (!cfgRes.ok) {
        setScreenContextError(cfgRes.error || "Failed to enable Screen Context.");
        return;
      }
      const res = await desktopBridge.captureScreenContext(true);
      if (!res.ok || !res.data) {
        setScreenContextError(res.error || "Screen Context enabled, but capture failed.");
        return;
      }
      setScreenContextCapture(res.data);
      pushEvent("Screen Context sharing started");
    } finally {
      setScreenContextBusy(false);
    }
  }, [pushEvent]);

  const handleCaptureScreenRegion = useCallback(async () => {
    setScreenContextOpen(true);
    setScreenContextBusy(true);
    setScreenContextError(null);
    try {
      if (!desktopBridgeSnap.health?.screen_context_enabled) {
        const cfgRes = await desktopBridge.updateConfig({ screen_context_enabled: true });
        if (!cfgRes.ok) {
          setScreenContextError(cfgRes.error || "Failed to enable Screen Context for region capture.");
          return;
        }
      }
      const res = await desktopBridge.captureScreenRegion(true);
      if (!res.ok || !res.data) {
        setScreenContextError(res.error || "Region selection cancelled or failed.");
        return;
      }
      setScreenContextCapture(res.data);
      pushEvent(
        `Region captured (${res.data.geometry || "selection"}${res.data.active_window_title ? ` · ${res.data.active_window_title}` : ""})`
      );
    } finally {
      setScreenContextBusy(false);
    }
  }, [desktopBridgeSnap.health?.screen_context_enabled, pushEvent]);

  const handleStopScreenSharing = useCallback(async () => {
    setScreenContextCapture(null);
    setScreenContextError(null);
    setScreenContextOpen(false);
    if (desktopBridgeSnap.status === "connected") {
      await desktopBridge.updateConfig({ screen_context_enabled: false });
    }
    pushEvent("Screen Context sharing stopped");
  }, [desktopBridgeSnap.status, pushEvent]);

  useEffect(() => {
    const onOpenScreen = () => {
      setScreenContextError(null);
      setScreenContextOpen(true);
      if (desktopBridgeSnap.status === "connected" && desktopBridgeSnap.health?.screen_context_enabled) {
        void handleCaptureScreenContext();
      }
    };
    const onRegion = () => {
      void handleCaptureScreenRegion();
    };
    const onClipboard = () => {
      setClipboardModalOpen(true);
    };
    const onAgentMode = () => {
      setAgentModalOpen(true);
    };
    window.addEventListener("mayra:open-screen-context", onOpenScreen);
    window.addEventListener("mayra:capture-region", onRegion);
    window.addEventListener("mayra:open-clipboard-tools", onClipboard);
    window.addEventListener("mayra:open-agent-mode", onAgentMode);
    return () => {
      window.removeEventListener("mayra:open-screen-context", onOpenScreen);
      window.removeEventListener("mayra:capture-region", onRegion);
      window.removeEventListener("mayra:open-clipboard-tools", onClipboard);
      window.removeEventListener("mayra:open-agent-mode", onAgentMode);
    };
  }, [
    desktopBridgeSnap.status,
    desktopBridgeSnap.health?.screen_context_enabled,
    handleCaptureScreenContext,
    handleCaptureScreenRegion,
  ]);

  const setPermissionStatus = useCallback(
    async (key: PermissionKey, status: PermissionStatus) => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch("/api/permissions", {
          method: "POST",
          credentials: "include",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ key, status }),
        });
        const data = await res.json();
        if (Array.isArray(data.permissions)) setPermissions(data.permissions);
        if (data.capabilities) setOsCapabilities(data.capabilities);
        pushEvent(`Permission "${key}" -> ${status}`);
      } catch {
        // Ignore network errors
      }
    },
    [getAuthHeaders, pushEvent]
  );

  const requestOfficialPermission = useCallback(
    async (key: PermissionKey) => {
      if (key === "microphone") {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((t) => t.stop());
          await setPermissionStatus("microphone", "granted");
        } catch {
          await setPermissionStatus("microphone", "denied");
        }
        return;
      }

      if (key === "camera") {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          stream.getTracks().forEach((t) => t.stop());
          await setPermissionStatus("camera", "granted");
        } catch {
          await setPermissionStatus("camera", "denied");
        }
        return;
      }

      if (key === "screen_capture") {
        try {
          const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          stream.getTracks().forEach((t) => t.stop());
          await setPermissionStatus("screen_capture", "granted");
        } catch {
          await setPermissionStatus("screen_capture", "denied");
        }
        return;
      }

      if (key === "notifications" && "Notification" in window) {
        try {
          const result = await Notification.requestPermission();
          await setPermissionStatus(
            "notifications",
            result === "granted" ? "granted" : result === "denied" ? "denied" : "prompt"
          );
        } catch {
          await setPermissionStatus("notifications", "denied");
        }
        return;
      }

      await setPermissionStatus(key, "granted");
    },
    [setPermissionStatus]
  );

  // Honest browser permission audit on mount (never assumes granted)
  useEffect(() => {
    if ("Notification" in window) {
      const notifState = Notification.permission;
      if (notifState === "granted" || notifState === "denied") {
        void setPermissionStatus("notifications", notifState);
      }
    }
    if (navigator.permissions?.query) {
      const auditPair: Array<[PermissionKey, string]> = [
        ["microphone", "microphone"],
        ["camera", "camera"],
      ];
      auditPair.forEach(([permKey, browserName]) => {
        navigator.permissions
          .query({ name: browserName as PermissionName })
          .then((res) => {
            if (res.state === "granted" || res.state === "denied") {
              void setPermissionStatus(permKey, res.state);
            }
          })
          .catch(() => {});
      });
    }
  }, [setPermissionStatus]);

  const handleCaptureScreenVision = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      pushEvent("Browser screen capture API (getDisplayMedia) not available in this context");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();

      await new Promise((resolve) => setTimeout(resolve, 180));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);

      stream.getTracks().forEach((t) => t.stop());

      const dataUrl = canvas.toDataURL("image/png");
      const b64 = dataUrl.split(",")[1];
      if (b64) {
        await setPermissionStatus("screen_capture", "granted");
        setScreenVisionDraft({
          dataUrl,
          base64: b64,
          prompt:
            inputText.trim() ||
            "Analyze this captured screen: summarize visible UI, text, and next actions.",
        });
        pushEvent("Captured Screen Vision frame — ready for review");
      }
    } catch {
      await setPermissionStatus("screen_capture", "denied");
      pushEvent("Screen Vision capture cancelled or denied");
    }
  }, [inputText, pushEvent, setPermissionStatus]);

  const handleTrustContact = useCallback(
    (name: string, phone: string) => {
      setIntegrations((prev) => {
        const lower = name.trim().toLowerCase();
        const exists = prev.contacts.some((c) => c.name.toLowerCase() === lower);
        const contacts = exists
          ? prev.contacts.map((c) =>
              c.name.toLowerCase() === lower
                ? { ...c, phone: phone || c.phone, trusted: true }
                : c
            )
          : [
              { id: `c-${Date.now()}`, name: name.trim(), phone: phone.trim(), trusted: true },
              ...prev.contacts,
            ];
        return { ...prev, contacts };
      });
      pushEvent(`Marked "${name}" as Trusted WhatsApp Contact`);
    },
    [pushEvent]
  );

  const handleSaveDraftToFile = useCallback(
    async (filename: string, content: string): Promise<{ ok: boolean; detail: string }> => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch("/api/files/save-draft", {
          method: "POST",
          credentials: "include",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ filename, content }),
        });
        const data = await res.json();
        if (data.ok) {
          pushEvent(data.detail);
        }
        return { ok: Boolean(data.ok), detail: data.detail || data.error || "Saved" };
      } catch (err: unknown) {
        return { ok: false, detail: err instanceof Error ? err.message : "Failed to save file" };
      }
    },
    [getAuthHeaders, pushEvent]
  );

  const stopMicMeter = useCallback(() => {
    if (micMeterRafRef.current !== null) {
      window.cancelAnimationFrame(micMeterRafRef.current);
      micMeterRafRef.current = null;
    }
    if (micMeterStreamRef.current) {
      micMeterStreamRef.current.getTracks().forEach((t) => t.stop());
      micMeterStreamRef.current = null;
    }
    if (micMeterCtxRef.current) {
      void micMeterCtxRef.current.close().catch(() => {});
      micMeterCtxRef.current = null;
    }
  }, []);

  const startMicMeter = useCallback(async () => {
    if (micMeterStreamRef.current || voiceMutedRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!inVoiceCallRef.current || voiceMutedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      micMeterStreamRef.current = stream;
      const ctx = new AudioContext();
      micMeterCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!micMeterCtxRef.current || !inVoiceCallRef.current || voiceMutedRef.current) return;
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / buf.length);
        if (!isSpeakingRef.current) {
          updateLiveAudioLevelUi(Math.min(1, rms * 3.8));
        }
        micMeterRafRef.current = window.requestAnimationFrame(tick);
      };
      micMeterRafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Ignore meter failure if permission denied
    }
  }, [updateLiveAudioLevelUi]);

  const stopOutputMeter = useCallback(() => {
    if (outputMeterRafRef.current !== null) {
      window.cancelAnimationFrame(outputMeterRafRef.current);
      outputMeterRafRef.current = null;
    }
    if (outputMeterCtxRef.current) {
      void outputMeterCtxRef.current.close().catch(() => {});
      outputMeterCtxRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speakReqIdRef.current += 1;
    playbackManagerRef.current?.stopAll();
    if (speakAbortRef.current) {
      speakAbortRef.current.abort();
      speakAbortRef.current = null;
    }
    stopOutputMeter();
    if (nativeTtsPulseRef.current !== null) {
      window.clearInterval(nativeTtsPulseRef.current);
      nativeTtsPulseRef.current = null;
    }
    stopNativeAndroidTts();
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      } catch {}
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setHunterFxPausedForSpeech(false);
    setIsSpeaking(false);
    updateLiveAudioLevelUi(0, true);
  }, [stopOutputMeter, updateLiveAudioLevelUi]);

  const speakWithBrowserFallback = useCallback(
    (
      text: string,
      langId: LanguageId,
      onEnd?: () => void,
      opts?: {
        volume?: number;
        speed?: number;
        pitch?: number;
        bypassMute?: boolean;
        voiceModel?: VoiceModelId;
      }
    ) => {
      const voiceSpec = getVoiceSpec(opts?.voiceModel || voiceModelRef.current);
      const isHaunted = hauntedModeRef.current || voiceSpec.id === "bhoot_hunter";
      const bcp47 = voiceSpec.bcp47 || (langId === "Hindi" ? "hi-IN" : langId === "Japanese" ? "ja-JP" : "en-US");
      const rawClean = spookifySpeechText(text);
      const spokenText = rawClean;
      const effSpeed =
        typeof opts?.speed === "number"
          ? opts.speed
          : isHaunted
            ? 0.9
            : voiceSpec.defaultRate ?? voiceSpeed;
      const effPitch =
        typeof opts?.pitch === "number"
          ? opts.pitch
          : isHaunted
            ? 0.84
            : voiceSpec.defaultPitch ?? voicePitch;
      const rawVolume =
        voiceSpeakerMutedRef.current && !opts?.bypassMute
          ? 0
          : typeof opts?.volume === "number"
            ? Math.max(0, Math.min(1, opts.volume))
            : voiceVolumeRef.current;
      const effVolume = rawVolume;

      if (effVolume <= 0.01) {
        updateLiveAudioLevelUi(0, true);
        setIsSpeaking(false);
        if (!inVoiceCallRef.current && isCompanionWindowMode) setVoicePhase("idle");
        onEnd?.();
        return;
      }

      if (isCapacitorAndroid() && hasNativeAndroidTts()) {
        if (nativeTtsPulseRef.current !== null) {
          window.clearInterval(nativeTtsPulseRef.current);
          nativeTtsPulseRef.current = null;
        }
        let cursor = 0;
        let finished = false;
        const finishNative = () => {
          if (finished) return;
          finished = true;
          if (nativeTtsPulseRef.current !== null) {
            window.clearInterval(nativeTtsPulseRef.current);
            nativeTtsPulseRef.current = null;
          }
          updateLiveAudioLevelUi(0, true);
          setIsSpeaking(false);
          if (!inVoiceCallRef.current && isCompanionWindowMode) setVoicePhase("idle");
          onEnd?.();
        };
        const started = speakWithNativeAndroidTts({
          text,
          langTag: bcp47,
          rate: effSpeed,
          pitch: effPitch,
          volume: effVolume,
          voiceModel: voiceModelRef.current,
          onStart: () => {
            if (finished) return;
            setIsSpeaking(true);
            if (inVoiceCallRef.current || isCompanionWindowMode) setVoicePhase("speaking");
            if (nativeTtsPulseRef.current === null) {
              nativeTtsPulseRef.current = window.setInterval(() => {
                cursor = (cursor + 2) % Math.max(1, text.length);
                const vis = estimateVisemeFromTextWindow(text, cursor, effVolume * 0.9);
                updateLiveAudioLevelUi(vis.level);
              }, 110);
            }
          },
          onEnd: finishNative,
          onError: finishNative,
        });
        if (started) {
          return;
        }
      }

      if (!("speechSynthesis" in window)) {
        updateLiveAudioLevelUi(0, true);
        setIsSpeaking(false);
        onEnd?.();
        return;
      }
      const myReqId = speakReqIdRef.current;
      const mgr = playbackManagerRef.current;
      const lockedCfg: LockedVoiceConfig = resolveLockedVoiceConfig({
        sessionId: voiceSessionIdRef.current,
        turnId: mgr?.getTurnId() || myReqId,
        voiceModel: voiceSpec.id,
        language: langId,
        hauntedMode: isHaunted,
        speed: effSpeed,
        pitch: effPitch,
        volume: effVolume,
        allowBrowserFallback: isHaunted ? allowHunterBrowserFallbackRef.current : true,
        validVoiceIds: VALID_VOICE_MODEL_IDS,
      });
      const voices = window.speechSynthesis.getVoices();
      const prevPinned = mgr?.getPinnedBrowserVoice(voiceSessionIdRef.current);
      const chosenVoice = selectPinnedBrowserVoice(voices, lockedCfg, prevPinned);
      if (chosenVoice && mgr) {
        mgr.pinBrowserVoice(voiceSessionIdRef.current, chosenVoice.voiceURI || chosenVoice.name);
      }

      // Chunk text into short sentences with the exact same pinned voice across all chunks
      const rawParts = splitSpeechChunks(spokenText, 160);
      const chunks = rawParts.length > 0 ? rawParts : [spokenText];
      const browserTurnId = mgr?.getTurnId() || 0;

      let pulseTimer: number | null = null;
      let chunkWatchdog: number | null = null;
      let nextChunkTimer: number | null = null;
      let startDelayTimer: number | null = null;
      let lastBoundaryAt = 0;
      let fallbackCursor = 0;
      let idx = 0;
      let finished = false;
      let cancelledByEngine = false;

      const clearTimers = () => {
        if (chunkWatchdog !== null) {
          window.clearTimeout(chunkWatchdog);
          chunkWatchdog = null;
        }
        if (nextChunkTimer !== null) {
          window.clearTimeout(nextChunkTimer);
          nextChunkTimer = null;
        }
        if (startDelayTimer !== null) {
          window.clearTimeout(startDelayTimer);
          startDelayTimer = null;
        }
        if (pulseTimer !== null) {
          window.clearInterval(pulseTimer);
          pulseTimer = null;
        }
      };

      const browserEngineHandle = {
        kind: "browser_speech" as const,
        stop: () => {
          cancelledByEngine = true;
          finished = true;
          clearTimers();
          activeUtteranceRef.current = null;
          try {
            window.speechSynthesis.cancel();
          } catch {}
        },
      };

      if (mgr && browserTurnId > 0) {
        mgr.setActiveEngine(browserTurnId, browserEngineHandle);
      }

      const isStillCurrent = () => !finished && !cancelledByEngine && speakReqIdRef.current === myReqId;

      const finishAll = () => {
        if (finished) return;
        finished = true;
        clearTimers();
        activeUtteranceRef.current = null;
        if (mgr && browserTurnId > 0) {
          mgr.clearActiveEngine(browserTurnId, browserEngineHandle);
        }
        setHunterFxPausedForSpeech(false);
        updateLiveAudioLevelUi(0, true);
        setIsSpeaking(false);
        if (!inVoiceCallRef.current && isCompanionWindowMode) setVoicePhase("idle");
        if (speakReqIdRef.current === myReqId) onEnd?.();
      };

      const speakNextChunk = () => {
        if (chunkWatchdog !== null) {
          window.clearTimeout(chunkWatchdog);
          chunkWatchdog = null;
        }
        if (!isStillCurrent()) {
          activeUtteranceRef.current = null;
          clearTimers();
          return;
        }
        if (idx >= chunks.length) {
          finishAll();
          return;
        }
        const chunkText = chunks[idx++];
        const utter = new SpeechSynthesisUtterance(chunkText);
        // Retain strong reference so Chromium GC never drops onend/onerror mid-sentence
        activeUtteranceRef.current = utter;
        utter.lang = lockedCfg.bcp47;
        utter.rate = isHaunted ? lockedCfg.rate : Math.max(0.85, Math.min(1.12, lockedCfg.rate));
        utter.pitch = lockedCfg.pitch;
        utter.volume = lockedCfg.volume;
        if (chosenVoice) utter.voice = chosenVoice;

        let settled = false;
        const advanceChunk = () => {
          if (settled) return;
          settled = true;
          if (chunkWatchdog !== null) {
            window.clearTimeout(chunkWatchdog);
            chunkWatchdog = null;
          }
          if (!isStillCurrent()) {
            activeUtteranceRef.current = null;
            clearTimers();
            return;
          }
          if (idx < chunks.length) {
            nextChunkTimer = window.setTimeout(speakNextChunk, 45);
          } else {
            finishAll();
          }
        };

        // Safety watchdog: if Chrome Linux speechSynthesis hangs silently, recover cleanly
        const maxChunkMs = Math.min(22000, Math.max(5500, chunkText.length * 140));
        chunkWatchdog = window.setTimeout(advanceChunk, maxChunkMs);

        utter.onboundary = (ev) => {
          if (!isStillCurrent()) return;
          lastBoundaryAt = performance.now();
          fallbackCursor = (ev.charIndex || 0) % Math.max(1, text.length);
          const vis = estimateVisemeFromTextWindow(text, fallbackCursor, effVolume);
          updateLiveAudioLevelUi(vis.level);
        };
        utter.onstart = () => {
          if (!isStillCurrent()) return;
          if (pulseTimer === null) {
            setIsSpeaking(true);
            setHunterFxPausedForSpeech(true);
            if (inVoiceCallRef.current || isCompanionWindowMode) setVoicePhase("speaking");
            pulseTimer = window.setInterval(() => {
              if (!isStillCurrent()) return;
              if (performance.now() - lastBoundaryAt > 260) {
                fallbackCursor = (fallbackCursor + 2) % Math.max(1, text.length);
                const vis = estimateVisemeFromTextWindow(text, fallbackCursor, effVolume * 0.85);
                updateLiveAudioLevelUi(vis.level);
              }
            }, 120);
          }
        };
        utter.onend = advanceChunk;
        utter.onerror = advanceChunk;
        try {
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
          window.speechSynthesis.speak(utter);
        } catch {
          advanceChunk();
        }
      };

      setIsSpeaking(true);
      setHunterFxPausedForSpeech(true);
      if (inVoiceCallRef.current || isCompanionWindowMode) setVoicePhase("speaking");
      let needsCancelDelay = false;
      try {
        needsCancelDelay = Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending);
        if (needsCancelDelay) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore browser speechSynthesis state errors
      }
      if (needsCancelDelay) {
        startDelayTimer = window.setTimeout(speakNextChunk, 45);
      } else {
        speakNextChunk();
      }
    },
    [voiceSpeed, voicePitch, isCompanionWindowMode, updateLiveAudioLevelUi]
  );

  const speakText = useCallback(
    async (
      text: string,
      onEnd?: () => void,
      opts?: {
        volume?: number;
        speed?: number;
        pitch?: number;
        language?: LanguageId;
        bypassMute?: boolean;
        fastTimeoutMs?: number;
        voiceModel?: VoiceModelId;
      }
    ) => {
      stopSpeaking();
      const myReqId = speakReqIdRef.current;
      const activeVoiceId = opts?.voiceModel || voiceModelRef.current;
      const clean = spookifySpeechText(text);
      const effVolume =
        voiceSpeakerMutedRef.current && !opts?.bypassMute
          ? 0
          : typeof opts?.volume === "number"
            ? Math.max(0, Math.min(1, opts.volume))
            : voiceVolumeRef.current;
      const effSpeed = typeof opts?.speed === "number" ? opts.speed : voiceSpeed;
      const effLang = opts?.language || languageRef.current;

      if (!clean || effVolume <= 0.01) {
        onEnd?.();
        return;
      }

      setIsSpeaking(true);
      if (inVoiceCallRef.current || isCompanionWindowMode) setVoicePhase("speaking");
      const mgr = playbackManagerRef.current;
      const lockedVoice = resolveLockedVoiceConfig({
        sessionId: voiceSessionIdRef.current,
        turnId: myReqId,
        voiceModel: activeVoiceId,
        language: effLang,
        hauntedMode: hauntedModeRef.current,
        speed: effSpeed,
        pitch: opts?.pitch,
        volume: effVolume,
        allowBrowserFallback: (hauntedModeRef.current || activeVoiceId === "bhoot_hunter")
          ? allowHunterBrowserFallbackRef.current
          : true,
        validVoiceIds: VALID_VOICE_MODEL_IDS,
      });
      const turnToken = mgr ? mgr.beginTurn({
        sessionId: lockedVoice.sessionId,
        voiceModel: lockedVoice.voiceModel,
        providerVoiceId: lockedVoice.providerVoiceId,
        language: lockedVoice.language,
        bcp47: lockedVoice.bcp47,
        hauntedMode: lockedVoice.hauntedMode,
        rate: lockedVoice.rate,
        pitch: lockedVoice.pitch,
        volume: lockedVoice.volume,
        allowBrowserFallback: lockedVoice.allowBrowserFallback,
      }).turnId : myReqId;

      const isStillCurrent = () =>
        speakReqIdRef.current === myReqId && (!mgr || mgr.isTurnActive(turnToken));

      const finishTurnSilent = (message?: string) => {
        if (!isStillCurrent()) return;
        if (message) setTtsFallbackNotice(message);
        updateLiveAudioLevelUi(0, true);
        setHunterFxPausedForSpeech(false);
        setIsSpeaking(false);
        if (!inVoiceCallRef.current && isCompanionWindowMode) setVoicePhase("idle");
        onEnd?.();
      };

      const handleFallbackOrFail = (textToSpeak: string, reason: string) => {
        if (!isStillCurrent()) return;
        const decision = evaluateTtsFallbackPolicy({
          hauntedMode: lockedVoice.hauntedMode,
          userAllowBrowserFallback: lockedVoice.allowBrowserFallback,
          reason,
        });
        if (!decision.allowFallback) {
          finishTurnSilent(decision.userMessage);
          return;
        }
        setTtsFallbackNotice(decision.userMessage);
        speakWithBrowserFallback(textToSpeak, effLang, onEnd, {
          ...opts,
          voiceModel: lockedVoice.voiceModel,
          speed: lockedVoice.rate,
          pitch: lockedVoice.pitch,
        });
      };

      const playAudioBlobWithLipSync = async (blob: Blob): Promise<boolean> => {
        const useHauntedDsp = lockedVoice.hauntedMode;

        // Ensure raw browser speechSynthesis never speaks concurrently with audio playback
        try {
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
          }
        } catch {}

        // 1) For Hunter Mode: decoded BufferSource through clean cinematic DSP if shared AudioContext is running.
        if (useHauntedDsp) {
          const sharedCtx = await ensureRunningAudioContext(350);
          if (sharedCtx && sharedCtx.state === "running") {
            try {
              const arrayBuf = await blob.arrayBuffer();
              const decoded = await sharedCtx.decodeAudioData(arrayBuf.slice(0));
              if (!isStillCurrent()) return true;
              const src = sharedCtx.createBufferSource();
              src.buffer = decoded;
              src.playbackRate.value = Math.max(0.88, Math.min(1.0, lockedVoice.rate));
              const gainNode = sharedCtx.createGain();
              gainNode.gain.value = Math.min(1, effVolume * 1.05);
              attachHauntedVoiceDsp(sharedCtx, src, gainNode);
              gainNode.connect(sharedCtx.destination);

              let pulseCursor = 0;
              let settled = false;
              const pulseFallback = window.setInterval(() => {
                if (settled || !isStillCurrent()) {
                  window.clearInterval(pulseFallback);
                  return;
                }
                pulseCursor = (pulseCursor + 2) % Math.max(1, clean.length);
                const vis = estimateVisemeFromTextWindow(clean, pulseCursor, effVolume * 0.9);
                updateLiveAudioLevelUi(vis.level);
              }, 110);

              const stopHandle = {
                kind: "server_audio" as const,
                stop: () => {
                  settled = true;
                  src.onended = null;
                  window.clearInterval(pulseFallback);
                  try {
                    src.stop();
                  } catch {}
                },
              };
              if (mgr && !mgr.setActiveEngine(turnToken, stopHandle)) {
                stopHandle.stop();
                return true;
              }

              const finishBuf = () => {
                if (settled) return;
                settled = true;
                window.clearInterval(pulseFallback);
                mgr?.clearActiveEngine(turnToken, stopHandle);
                if (!isStillCurrent()) return;
                updateLiveAudioLevelUi(0, true);
                setHunterFxPausedForSpeech(false);
                setIsSpeaking(false);
                if (!inVoiceCallRef.current && isCompanionWindowMode) setVoicePhase("idle");
                onEnd?.();
              };
              src.onended = finishBuf;
              (audioRef as unknown as { current: { pause: () => void; onended: null; onerror: null } | null }).current = {
                pause: stopHandle.stop,
                onended: null,
                onerror: null,
              };
              src.start(0);
              return true;
            } catch {
              // Fall through smoothly to direct <audio> playback below
            }
          }
        }

        // 2) Direct guaranteed-audible <audio> playback (NO createMediaElementSource hijacking!)
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        const pitchAudio = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        if (useHauntedDsp) {
          pitchAudio.preservesPitch = true;
          pitchAudio.webkitPreservesPitch = true;
          audio.playbackRate = Math.max(0.88, Math.min(1.0, lockedVoice.rate));
        } else {
          pitchAudio.preservesPitch = true;
          pitchAudio.webkitPreservesPitch = true;
          audio.playbackRate = Math.max(0.75, Math.min(1.4, effSpeed));
        }
        audio.volume = effVolume;
        audioRef.current = audio;

        let settledEl = false;
        let pulseCursor = 0;
        let pulseFallback: number | null = window.setInterval(() => {
          if (settledEl || audio.paused || audio.ended) return;
          pulseCursor = (pulseCursor + 2) % Math.max(1, clean.length);
          const vis = estimateVisemeFromTextWindow(clean, pulseCursor, effVolume * 0.9);
          updateLiveAudioLevelUi(vis.level);
        }, 110);

        const elHandle = {
          kind: "server_audio" as const,
          stop: () => {
            settledEl = true;
            audio.onended = null;
            audio.onerror = null;
            if (pulseFallback !== null) {
              window.clearInterval(pulseFallback);
              pulseFallback = null;
            }
            try {
              audio.pause();
            } catch {}
            URL.revokeObjectURL(url);
            if (audioRef.current === audio) audioRef.current = null;
          },
        };
        if (mgr && !mgr.setActiveEngine(turnToken, elHandle)) {
          elHandle.stop();
          return true;
        }

        const finishPlayback = () => {
          if (settledEl) return;
          settledEl = true;
          if (pulseFallback !== null) {
            window.clearInterval(pulseFallback);
            pulseFallback = null;
          }
          stopOutputMeter();
          mgr?.clearActiveEngine(turnToken, elHandle);
          URL.revokeObjectURL(url);
          if (audioRef.current === audio) audioRef.current = null;
          if (!isStillCurrent()) return;
          updateLiveAudioLevelUi(0, true);
          setHunterFxPausedForSpeech(false);
          setIsSpeaking(false);
          if (!inVoiceCallRef.current && isCompanionWindowMode) setVoicePhase("idle");
          onEnd?.();
        };

        audio.onended = finishPlayback;
        audio.onerror = finishPlayback;

        try {
          await audio.play();
          return true;
        } catch {
          elHandle.stop();
          mgr?.clearActiveEngine(turnToken, elHandle);
          stopOutputMeter();
          return false;
        }
      };

      const devSettings = getMobileDeviceSettings();
      const deviceGeminiKey = devSettings.geminiApiKey.trim();
      const mappedVoiceModel: VoiceModelId = lockedVoice.voiceModel;
      const isHaunted = lockedVoice.hauntedMode;
      const cacheKey =
        clean.length <= 260
          ? `${isHaunted ? "haunted" : "normal"}|${mappedVoiceModel}|${effLang}|${clean}`
          : "";

      const storeInClientCache = (blob: Blob) => {
        if (!cacheKey || blob.size === 0 || blob.size > 2 * 1024 * 1024) return;
        const cache = ttsAudioCacheRef.current;
        if (cache.size >= 60) {
          const oldest = cache.keys().next().value;
          if (oldest) cache.delete(oldest);
        }
        cache.set(cacheKey, blob);
      };

      // Instant 0ms playback if this exact short greeting/phrase is already cached
      if (cacheKey) {
        const cachedBlob = ttsAudioCacheRef.current.get(cacheKey);
        if (cachedBlob && cachedBlob.size > 0) {
          if (await playAudioBlobWithLipSync(cachedBlob)) {
            return;
          }
          if (speakReqIdRef.current !== myReqId) return;
        }
      }

      if (!hasConfiguredServer()) {
        if (deviceGeminiKey) {
          const directBlob = await synthesizeDirectGeminiSpeech({
            text: clean,
            voiceModel: mappedVoiceModel,
            language: effLang,
            geminiApiKey: deviceGeminiKey,
            gfEnabled: gfMode.enabled,
            hauntedMode: isHaunted,
          });
          if (speakReqIdRef.current !== myReqId) return;
          if (directBlob) {
            storeInClientCache(directBlob);
            if (await playAudioBlobWithLipSync(directBlob)) {
              return;
            }
          }
        }
        if (isStillCurrent()) {
          handleFallbackOrFail(clean, "Server TTS not configured");
        }
        return;
      }

      // Fast-path: if server TTS recently hit quota/key error, obey explicit fallback policy immediately
      if (!isHaunted && Date.now() < ttsSkipServerUntilRef.current) {
        if (isStillCurrent()) {
          handleFallbackOrFail(clean, "Server TTS cooldown active");
        }
        return;
      }

      const controller = new AbortController();
      speakAbortRef.current = controller;
      mgr?.registerAbortController(turnToken, controller);
      const fetchTimeoutMs =
        typeof opts?.fastTimeoutMs === "number"
          ? opts.fastTimeoutMs
          : isHaunted
            ? 14000
            : 7500;
      const timeoutTimer = window.setTimeout(() => controller.abort(), fetchTimeoutMs);

      try {
        const authHeaders = await getAuthHeaders();
        if (!isStillCurrent()) {
          window.clearTimeout(timeoutTimer);
          return;
        }
        const speakHeaders: Record<string, string> = {
          ...authHeaders,
          "Content-Type": "application/json",
          ...(deviceGeminiKey ? { "X-Gemini-Api-Key": deviceGeminiKey } : {}),
        };
        const res = await fetch("/api/speak", {
          method: "POST",
          credentials: "include",
          signal: controller.signal,
          headers: speakHeaders,
          body: JSON.stringify({
            text: clean,
            voiceModel: mappedVoiceModel,
            language: effLang,
            hauntedMode: isHaunted,
          }),
        });
        window.clearTimeout(timeoutTimer);
        if (speakAbortRef.current === controller) {
          speakAbortRef.current = null;
        }
        mgr?.clearAbortController(controller);
        if (!isStillCurrent()) return;

        const contentType = res.headers.get("Content-Type") || "";
        if (res.ok && contentType.includes("audio/")) {
          const blob = await res.blob();
          if (!isStillCurrent()) return;
          ttsSkipServerUntilRef.current = 0;
          storeInClientCache(blob);
          setTtsFallbackNotice(null);
          if (await playAudioBlobWithLipSync(blob)) {
            return;
          }
        }

        const fallbackJson = await res.json().catch(() => null);
        if (!isStillCurrent()) return;
        const reasonText = String(fallbackJson?.reason || "Server voice unavailable");
        if (fallbackJson?.fallbackBrowserTTS && !isHaunted) {
          const isHardLimit = /key missing|quota|invalid|exhausted/i.test(reasonText);
          if (isHardLimit) {
            ttsSkipServerUntilRef.current = Date.now() + 6 * 1000;
          }
        }
        handleFallbackOrFail(String(fallbackJson?.cleanText || clean), reasonText);
        return;
      } catch {
        window.clearTimeout(timeoutTimer);
        if (speakAbortRef.current === controller) {
          speakAbortRef.current = null;
        }
        mgr?.clearAbortController(controller);
        if (!isStillCurrent()) return;
        if (!controller.signal.aborted && deviceGeminiKey) {
          const directBlob = await synthesizeDirectGeminiSpeech({
            text: clean,
            voiceModel: mappedVoiceModel,
            language: effLang,
            geminiApiKey: deviceGeminiKey,
            gfEnabled: gfMode.enabled,
            hauntedMode: isHaunted,
          });
          if (!isStillCurrent()) return;
          if (directBlob) {
            storeInClientCache(directBlob);
            setTtsFallbackNotice(null);
            if (await playAudioBlobWithLipSync(directBlob)) {
              return;
            }
          }
        }
      }

      if (isStillCurrent()) {
        handleFallbackOrFail(clean, "Server TTS timed out or offline");
      }
    },
    [
      getAuthHeaders,
      stopSpeaking,
      stopOutputMeter,
      voiceSpeed,
      speakWithBrowserFallback,
      isCompanionWindowMode,
      updateLiveAudioLevelUi,
      gfMode.enabled,
    ]
  );

  const handleSelectLanguage = (lang: LanguageId) => {
    languageRef.current = lang;
    setLanguage(lang);
    ttsSkipServerUntilRef.current = 0;
    setTtsFallbackNotice(null);
    if (inVoiceCallRef.current && liveClientRef.current) {
      try {
        liveClientRef.current.disconnect();
      } catch {}
      window.setTimeout(() => {
        if (inVoiceCallRef.current) {
          connectGeminiLiveRef.current(voiceModelRef.current, lang);
        }
      }, 150);
    }
  };

  const handleSelectVoiceModelSync = useCallback(
    (nextVoiceId: VoiceModelId) => {
      voiceModelRef.current = nextVoiceId;
      setVoiceModel(nextVoiceId);
      // Reset server TTS cooldown & browser voice pin so user hears the newly selected voice cleanly
      ttsSkipServerUntilRef.current = 0;
      playbackManagerRef.current?.clearSessionVoicePin(voiceSessionIdRef.current);
      try {
        localStorage.setItem("mayra_voice_model", JSON.stringify(nextVoiceId));
      } catch {}
      // If a live voice call is already running, reconnect cleanly with the newly selected voice!
      if (inVoiceCallRef.current && liveClientRef.current) {
        try {
          liveClientRef.current.disconnect();
        } catch {}
        window.setTimeout(() => {
          if (inVoiceCallRef.current) {
            connectGeminiLiveRef.current(nextVoiceId, languageRef.current);
          }
        }, 120);
      }
      pushEvent(`Voice switched to ${getVoiceSpec(nextVoiceId).label}`);
    },
    [pushEvent]
  );

  const handleTestVoice = (overrideVoiceId?: VoiceModelId) => {
    // Unlock shared AudioContext synchronously inside click handler so browser never mutes playback
    unlockSharedAudioContext();
    const targetId = overrideVoiceId || voiceModelRef.current;
    const spec = getVoiceSpec(targetId);
    if (overrideVoiceId) {
      handleSelectVoiceModelSync(overrideVoiceId);
    }
    if (spec.id === "bhoot_hunter" || hauntedModeRef.current) {
      playHauntedActivationSting(0.2);
    }
    const sample =
      spec.sampleLine ||
      `Hello ${profile.name}! I am ${spec.label}. Ready to talk with you.`;
    void speakText(sample, undefined, {
      bypassMute: true,
      language: spec.language,
      voiceModel: targetId,
    });
  };

  const handleTestStartupVoice = useCallback(() => {
    const { picked, nextRecentIds } = pickNextWelcomeSentence(
      voicePersonality.sentences,
      voicePersonality.recentSpokenIds
    );
    if (!picked) {
      handleTestVoice();
      return;
    }
    setVoicePersonality((prev) => ({
      ...prev,
      recentSpokenIds: nextRecentIds,
    }));
    const spoken = renderWelcomeSentence(picked.text, profile.name);
    pushEvent(`Startup Voice Preview: ${spoken}`);
    void speakText(spoken, undefined, {
      language: inferLanguageIdFromWelcome(picked.language),
      speed: Math.max(voiceSpeed, 1.08),
      bypassMute: true,
    });
  }, [voicePersonality.sentences, voicePersonality.recentSpokenIds, profile.name, voiceSpeed, speakText, pushEvent]);

  const handleSpeakSample = useCallback(
    (sampleText: string, sentenceLang?: WelcomeLanguage) => {
      const rendered = renderWelcomeSentence(sampleText, profile.name);
      void speakText(rendered, undefined, {
        language: sentenceLang
          ? inferLanguageIdFromWelcome(sentenceLang)
          : languageRef.current,
        speed: Math.max(voiceSpeed, 1.05),
        bypassMute: true,
      });
    },
    [profile.name, voiceSpeed, speakText]
  );

  const saveSessionMessages = useCallback(
    (updatedMsgs: ChatMessage[], firstUserPrompt: string, explicitSessionId?: string) => {
      const sid = explicitSessionId || activeSessionId || `session-${Date.now()}`;
      if (!explicitSessionId && !activeSessionId) setActiveSessionId(sid);

      const now = new Date().toISOString();
      const autoTitle = firstUserPrompt.replace(/\s+/g, " ").trim().slice(0, 52) || "New Conversation";
      let syncedPayload: ChatSession | null = null;

      setSessions((prev) => {
        const exists = prev.find((s) => s.id === sid);
        if (exists) {
          const updated: ChatSession = {
            ...exists,
            title:
              !exists.title || /^(new chat|new conversation|conversation)$/i.test(exists.title)
                ? autoTitle
                : exists.title,
            messages: updatedMsgs,
            projectId: activeProjectId ?? exists.projectId ?? null,
            responseMode,
            memoryEnabled: sessionMemoryEnabled,
            includeProjectContext,
            messageCount: updatedMsgs.length,
            lastMessagePreview: updatedMsgs[updatedMsgs.length - 1]?.content?.slice(0, 140) || "",
            updatedAt: now,
          };
          syncedPayload = updated;
          return prev.map((s) => (s.id === sid ? updated : s));
        }
        const newSession: ChatSession = {
          id: sid,
          title: autoTitle,
          messages: updatedMsgs,
          pinned: false,
          archived: false,
          folderId: null,
          projectId: activeProjectId,
          memoryEnabled: sessionMemoryEnabled,
          includeProjectContext,
          responseMode,
          messageCount: updatedMsgs.length,
          lastMessagePreview: updatedMsgs[updatedMsgs.length - 1]?.content?.slice(0, 140) || "",
          updatedAt: now,
        };
        syncedPayload = newSession;
        return [newSession, ...prev];
      });

      if ((account?.uid || user?.uid) && hasConfiguredServer()) {
        void getAuthHeaders().then((headers) =>
          fetch("/api/conversations", {
            method: "POST",
            credentials: "include",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify(
              syncedPayload || {
                id: sid,
                title: autoTitle,
                messages: updatedMsgs,
                projectId: activeProjectId,
                responseMode,
                memoryEnabled: sessionMemoryEnabled,
                includeProjectContext,
                updatedAt: now,
              }
            ),
          }).catch(() => {})
        );
      }
    },
    [
      activeSessionId,
      activeProjectId,
      responseMode,
      sessionMemoryEnabled,
      includeProjectContext,
      account?.uid,
      user?.uid,
      getAuthHeaders,
    ]
  );

  const syncConversationPatch = useCallback(
    (clientId: string, patch: Record<string, unknown>) => {
      if (!((account?.uid || user?.uid) && hasConfiguredServer())) return;
      void getAuthHeaders().then((headers) =>
        fetch(`/api/conversations/${encodeURIComponent(clientId)}`, {
          method: "PATCH",
          credentials: "include",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        }).catch(() => {})
      );
    },
    [account?.uid, user?.uid, getAuthHeaders]
  );

  const handleLoadSession = useCallback((s: ChatSession) => {
    setActiveSessionId(s.id);
    setMessages(s.messages || []);
    if (s.responseMode) setResponseMode(s.responseMode);
    if (s.projectId !== undefined) setActiveProjectId(s.projectId || null);
    if (typeof s.memoryEnabled === "boolean") setSessionMemoryEnabled(s.memoryEnabled);
    if (typeof s.includeProjectContext === "boolean") setIncludeProjectContext(s.includeProjectContext);
    setActivePage("chat");
  }, []);

  const handleRenameSession = useCallback(
    (id: string, title: string) => {
      const clean = title.trim().slice(0, 120);
      if (!clean) return;
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title: clean } : s)));
      syncConversationPatch(id, { title: clean });
    },
    [syncConversationPatch]
  );

  const handleTogglePinSession = useCallback(
    (id: string) => {
      let nextPinned = false;
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          nextPinned = !s.pinned;
          return { ...s, pinned: nextPinned };
        })
      );
      syncConversationPatch(id, { pinned: nextPinned });
    },
    [syncConversationPatch]
  );

  const handleToggleArchiveSession = useCallback(
    (id: string) => {
      let nextArchived = false;
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          nextArchived = !s.archived;
          return { ...s, archived: nextArchived };
        })
      );
      syncConversationPatch(id, { archived: nextArchived });
    },
    [syncConversationPatch]
  );

  const handleDeleteSession = useCallback(
    (id: string, permanent = false) => {
      if (permanent) {
        setSessions((prev) => prev.filter((s) => s.id !== id));
        if (activeSessionId === id) {
          setActiveSessionId(null);
          setMessages([]);
        }
      } else {
        const now = new Date().toISOString();
        setSessions((prev) =>
          prev.map((s) => (s.id === id ? { ...s, deletedAt: now, pinned: false } : s))
        );
      }
      if ((account?.uid || user?.uid) && hasConfiguredServer()) {
        void getAuthHeaders().then((headers) =>
          fetch(
            `/api/conversations/${encodeURIComponent(id)}${permanent ? "?permanent=true" : ""}`,
            { method: "DELETE", credentials: "include", headers }
          ).catch(() => {})
        );
      }
    },
    [activeSessionId, account?.uid, user?.uid, getAuthHeaders]
  );

  const handleRestoreSession = useCallback(
    (id: string) => {
      setSessions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, deletedAt: null, updatedAt: new Date().toISOString() } : s))
      );
      if ((account?.uid || user?.uid) && hasConfiguredServer()) {
        void getAuthHeaders().then((headers) =>
          fetch(`/api/conversations/${encodeURIComponent(id)}/restore`, {
            method: "POST",
            credentials: "include",
            headers,
          }).catch(() => {})
        );
      }
    },
    [account?.uid, user?.uid, getAuthHeaders]
  );

  const handleEmptyTrash = useCallback(() => {
    setSessions((prev) => prev.filter((s) => !s.deletedAt));
    if ((account?.uid || user?.uid) && hasConfiguredServer()) {
      void getAuthHeaders().then((headers) =>
        fetch("/api/conversations/trash/empty", {
          method: "DELETE",
          credentials: "include",
          headers,
        }).catch(() => {})
      );
    }
  }, [account?.uid, user?.uid, getAuthHeaders]);

  const handleMoveSessionFolder = useCallback(
    (id: string, folderId: string | null) => {
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, folderId } : s)));
      syncConversationPatch(id, { folderId });
    },
    [syncConversationPatch]
  );

  const handleAssignSessionProject = useCallback(
    (id: string, projectId: string | null) => {
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, projectId } : s)));
      if (activeSessionId === id) setActiveProjectId(projectId);
      syncConversationPatch(id, { projectId });
    },
    [activeSessionId, syncConversationPatch]
  );

  const handleCreateFolder = useCallback(
    (name: string, color: string, icon: string) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) return;
      const newFolder: ConversationFolder = {
        id: `folder-${Date.now()}`,
        name: clean,
        color: color || "#d4af37",
        icon: icon || "Folder",
        sortOrder: folders.length,
      };
      setFolders((prev) => [...prev, newFolder]);
      if ((account?.uid || user?.uid) && hasConfiguredServer()) {
        void getAuthHeaders().then((headers) =>
          fetch("/api/conversation-folders", {
            method: "POST",
            credentials: "include",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify(newFolder),
          }).catch(() => {})
        );
      }
    },
    [folders.length, account?.uid, user?.uid, getAuthHeaders]
  );

  const handleDeleteFolder = useCallback(
    (id: string) => {
      setFolders((prev) => prev.filter((f) => f.id !== id));
      setSessions((prev) => prev.map((s) => (s.folderId === id ? { ...s, folderId: null } : s)));
      if ((account?.uid || user?.uid) && hasConfiguredServer()) {
        void getAuthHeaders().then((headers) =>
          fetch(`/api/conversation-folders/${encodeURIComponent(id)}`, {
            method: "DELETE",
            credentials: "include",
            headers,
          }).catch(() => {})
        );
      }
    },
    [account?.uid, user?.uid, getAuthHeaders]
  );

  const startVoiceRecognitionRef = useRef<() => void>(() => {});

  const handleStopGeneration = useCallback(() => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    setIsThinking(false);
    pushEvent("Stopped response generation");
  }, [pushEvent]);

  const applyMyLifeAction = useCallback(
    (act: ClientActionPayload) => {
      const d = act.myLifeAction;
      if (!d) return;
      const actionType = d.op;
      const today = new Date().toISOString().slice(0, 10);

      if (actionType === "add_routine") {
        const title = String(d.title || "Daily Task").trim();
        const timeHHMM = String(d.timeHHMM || "09:00");
        const recurring = (d.recurring || "daily") as DailyRoutineTask["recurring"];
        const priority = (d.priority || "medium") as DailyRoutineTask["priority"];
        const newTask: DailyRoutineTask = {
          id: `rt-${Date.now()}`,
          title,
          timeHHMM,
          recurring,
          priority,
          reminderEnabled: true,
          completionDates: [],
          streak: 0,
          createdAt: new Date().toISOString(),
        };
        setMyLife((prev) => ({ ...prev, routines: [newTask, ...prev.routines] }));
        pushEvent(`Routine added: ${title} at ${timeHHMM} (${recurring})`);
      } else if (actionType === "complete_routine") {
        const query = String(d.title || "").toLowerCase();
        setMyLife((prev) => ({
          ...prev,
          routines: prev.routines.map((r) => {
            if (query && !r.title.toLowerCase().includes(query)) return r;
            const done = r.completionDates.includes(today);
            const nextDates = done
              ? r.completionDates
              : Array.from(new Set([...r.completionDates, today]));
            return {
              ...r,
              completionDates: nextDates,
              streak: done ? r.streak : r.streak + 1,
            };
          }),
        }));
      } else if (actionType === "add_goal") {
        const newGoal: MyLifeGoal = {
          id: `goal-${Date.now()}`,
          title: String(d.title || "New Goal"),
          category: d.category === "Personal" ? "Personal" : "Career",
          horizon: d.horizon === "Long-Term" ? "Long-Term" : "Short-Term",
          progress: 0,
          targetDate: d.targetDate ? String(d.targetDate) : undefined,
          completed: false,
          createdAt: new Date().toISOString(),
        };
        setMyLife((prev) => ({ ...prev, goals: [newGoal, ...prev.goals] }));
        pushEvent(`Goal added: ${newGoal.title}`);
      } else if (actionType === "add_milestone") {
        const newMile: RoadmapMilestone = {
          id: `mile-${Date.now()}`,
          phase: String(d.phase || "Career Roadmap"),
          title: String(d.title || "Learning Milestone"),
          targetDate: d.targetDate ? String(d.targetDate) : undefined,
          progress: 0,
          completed: false,
        };
        setMyLife((prev) => ({ ...prev, milestones: [newMile, ...prev.milestones] }));
        pushEvent(`Milestone added: ${newMile.title}`);
      } else if (actionType === "report") {
        setActivePage("myday");
      }
    },
    [pushEvent]
  );

  const runChatRequest = useCallback(
    async (
      promptText: string,
      baseMessages: ChatMessage[],
      attachment?: {
        base64: string | null;
        mime: string | null;
        preview: string | null;
        name: string | null;
      },
      overrideLang?: LanguageId
    ) => {
      const activeLang = overrideLang || languageRef.current;
      const streamingId = `msg-${Date.now()}-a`;
      const myLifeSummary = [
        `Routines(${myLife.routines.length}): ${myLife.routines.map((r) => `${r.title} @${r.timeHHMM} (${r.recurring}, streak ${r.streak}d)`).join("; ") || "None"}`,
        `Goals(${myLife.goals.length}): ${myLife.goals.map((g) => `${g.title} [${g.category}/${g.horizon} ${g.progress}%]`).join("; ") || "None"}`,
        `Roadmap(${myLife.milestones.length}): ${myLife.milestones.map((m) => `${m.title} (${m.progress}%)`).join("; ") || "None"}`,
      ].join(" | ");

      const controller = new AbortController();
      chatAbortRef.current?.abort();
      chatAbortRef.current = controller;

      const assistantStub: ChatMessage = {
        id: streamingId,
        role: "assistant",
        content: "",
        providerUsed: provider,
        timestamp: new Date().toISOString(),
      };
      setMessages([...baseMessages, assistantStub]);
      setIsThinking(true);

      const mentionParsed = parsePluginMention(promptText);
      const forcedPluginId = mentionParsed.forcedPluginId;
      const aiPromptText = mentionParsed.cleanedPrompt;
      const activeClientTools = getSerializedPluginAiTools({ forcedPluginId });
      const enabledDesktopTools = forcedPluginId
        ? forcedPluginId === "desktop"
          ? getEnabledDesktopToolNames()
          : []
        : getEnabledDesktopToolNames();

      const devSettings = getMobileDeviceSettings();
      const hasDeviceGemini = Boolean(devSettings.geminiApiKey.trim());
      const hasDeviceGroq = Boolean(devSettings.groqApiKey.trim());
      const hasAnyDeviceKey = hasDeviceGemini || hasDeviceGroq;
      const serverAvailable = hasConfiguredServer();
      const isDirectEligibleProvider = provider === "gemini" || provider === "groq";
      const preferDirectClient =
        !serverAvailable || (!account && hasAnyDeviceKey && isDirectEligibleProvider);

      let streamedText = "";
      try {
        let data: Record<string, unknown> = { response: streamedText };

        if (preferDirectClient) {
          if (!serverAvailable && !isDirectEligibleProvider) {
            throw new Error(
              `Provider "${provider}" requires a running MAYRA server. Start MAYRA server or switch to Gemini/Groq for direct mobile use.`
            );
          }
          if (!hasAnyDeviceKey) {
            throw new Error(
              "Paste your Gemini or Groq API key in Settings -> AI Providers to chat on this device."
            );
          }
          const direct = await streamDirectAiChat({
            message: aiPromptText,
            provider,
            geminiModel,
            groqModel,
            geminiApiKey: devSettings.geminiApiKey,
            groqApiKey: devSettings.groqApiKey,
            autoFailover,
            language: activeLang,
            memories: memoryEnabled ? memories : [],
            contacts: integrations.enableWhatsApp ? integrations.contacts : [],
            history: baseMessages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
            profile,
            gfMode,
            hauntedMode: hauntedModeRef.current,
            myLifeSummary,
            attachmentBase64: attachment?.base64 || undefined,
            attachmentMime: attachment?.mime || undefined,
            attachmentName: attachment?.name || undefined,
            forcedPluginId,
            signal: controller.signal,
            onDelta: (delta) => {
              streamedText += delta;
              setMessages((prev) =>
                prev.map((m) => (m.id === streamingId ? { ...m, content: streamedText } : m))
              );
            },
          });
          data = {
            response: direct.response,
            spokenText: direct.spokenText,
            providerUsed: direct.providerUsed,
            modelUsed: direct.modelUsed,
            failoverReason: direct.failoverReason,
            actions: direct.actions,
            autoSavedMemories: direct.autoSavedMemories || [],
            agentTrace: [],
            groundingSources: [],
          };
        } else {
          const authHeaders = await getAuthHeaders();
          let res: Response | null = null;
          let streamFailedErr: unknown = null;

          const activeProjectObj =
            includeProjectContext && activeProjectId
              ? projects.find((p) => p.id === activeProjectId) || null
              : null;
          const attachedKnowledgeFiles = knowledgeDocs
            .filter((d) => selectedKnowledgeDocIds.includes(d.id))
            .slice(0, 5)
            .map((d) => ({
              name: d.name,
              excerpt: (d.previewText || d.summaryShort || "").slice(0, 4500),
            }));
          const connectedIntegrations = getAllPlugins()
            .filter((p) => getPluginStatus(p).status === "connected")
            .map((p) => p.name);
          const effectiveMemoryActive = memoryEnabled && sessionMemoryEnabled;

          const byokHeaders: Record<string, string> = {};
          if (devSettings.geminiApiKey.trim()) {
            byokHeaders["X-Gemini-Api-Key"] = devSettings.geminiApiKey.trim();
          }
          if (devSettings.groqApiKey.trim()) {
            byokHeaders["X-Groq-Api-Key"] = devSettings.groqApiKey.trim();
          }

          try {
            res = await fetch("/api/chat/stream", {
              method: "POST",
              credentials: "include",
              headers: { ...authHeaders, ...byokHeaders, "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({
                message: aiPromptText,
                provider,
                geminiModel,
                groqModel,
                language: activeLang,
                memories: effectiveMemoryActive
                  ? memories.map((m) => `[${m.category} | ${m.key}] ${m.text}`)
                  : [],
                history: baseMessages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
                profile,
                contacts: integrations.enableWhatsApp ? integrations.contacts : [],
                enableWebGrounding: integrations.enableWebGrounding,
                userLocation,
                imageBase64: attachment?.base64 || undefined,
                imageMimeType: attachment?.mime || undefined,
                attachmentBase64: attachment?.base64 || undefined,
                attachmentMimeType: attachment?.mime || undefined,
                attachmentName: attachment?.name || undefined,
                gfMode,
                hauntedMode: hauntedModeRef.current,
                myLifeSummary,
                autoFailover,
                desktopClientAvailable: !isCapacitorAndroid(),
                desktopHelperStatus: getDesktopHelperSnapshot().status,
                forcedPluginId,
                activeClientTools,
                enabledDesktopTools,
                responseMode,
                projectContext: activeProjectObj
                  ? {
                      id: activeProjectObj.id,
                      title: activeProjectObj.title,
                      description: activeProjectObj.description,
                      customInstructions: activeProjectObj.instructions || "",
                      notes: activeProjectObj.memoryNotes || "",
                    }
                  : null,
                knowledgeFiles: attachedKnowledgeFiles,
                connectedIntegrations,
              }),
            });
            if (!res.ok || !res.body) {
              let detail = "";
              try {
                const errData = (await res.clone().json()) as { error?: string };
                if (errData?.error) detail = `: ${errData.error}`;
              } catch {
                // ignore non-JSON error bodies
              }
              throw new Error(`HTTP ${res.status}${detail}`);
            }
          } catch (serverErr) {
            streamFailedErr = serverErr;
            if ((serverErr as { name?: string })?.name === "AbortError") {
              throw serverErr;
            }
            const errMsg = serverErr instanceof Error ? serverErr.message : String(serverErr);
            const isNetDrop = /failed to fetch|networkerror|load failed/i.test(errMsg);

            // Retry non-streaming /api/chat once if streaming connection dropped (common on Cloud Run cold starts)
            if (isNetDrop) {
              try {
                const retryRes = await fetch("/api/chat", {
                  method: "POST",
                  credentials: "include",
                  headers: { ...authHeaders, ...byokHeaders, "Content-Type": "application/json" },
                  signal: controller.signal,
                  body: JSON.stringify({
                    message: aiPromptText,
                    provider,
                    geminiModel,
                    groqModel,
                    language: activeLang,
                    memories: effectiveMemoryActive
                      ? memories.map((m) => `[${m.category} | ${m.key}] ${m.text}`)
                      : [],
                    history: baseMessages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
                    profile,
                    contacts: integrations.enableWhatsApp ? integrations.contacts : [],
                    enableWebGrounding: integrations.enableWebGrounding,
                    userLocation,
                    imageBase64: attachment?.base64 || undefined,
                    imageMimeType: attachment?.mime || undefined,
                    attachmentBase64: attachment?.base64 || undefined,
                    attachmentMimeType: attachment?.mime || undefined,
                    attachmentName: attachment?.name || undefined,
                    gfMode,
                    hauntedMode: hauntedModeRef.current,
                    myLifeSummary,
                    autoFailover,
                    desktopClientAvailable: !isCapacitorAndroid(),
                    desktopHelperStatus: getDesktopHelperSnapshot().status,
                    forcedPluginId,
                    activeClientTools,
                    enabledDesktopTools,
                    responseMode,
                    projectContext: activeProjectObj
                      ? {
                          id: activeProjectObj.id,
                          title: activeProjectObj.title,
                          description: activeProjectObj.description,
                          customInstructions: activeProjectObj.instructions || "",
                          notes: activeProjectObj.memoryNotes || "",
                        }
                      : null,
                    knowledgeFiles: attachedKnowledgeFiles,
                    connectedIntegrations,
                  }),
                });
                if (retryRes.ok) {
                  data = (await retryRes.json()) as typeof data;
                  res = null;
                  streamFailedErr = null;
                }
              } catch {
                // Fall through to device key fallback or original error
              }
            }

            if (streamFailedErr && !hasAnyDeviceKey) {
              throw serverErr;
            }
            if (streamFailedErr) {
            const directFallback = await streamDirectAiChat({
              message: aiPromptText,
              provider,
              geminiModel,
              groqModel,
              geminiApiKey: devSettings.geminiApiKey,
              groqApiKey: devSettings.groqApiKey,
              autoFailover,
              language: activeLang,
              memories: memoryEnabled ? memories : [],
              contacts: integrations.enableWhatsApp ? integrations.contacts : [],
              history: baseMessages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
              profile,
              gfMode,
              hauntedMode: hauntedModeRef.current,
              myLifeSummary,
              attachmentBase64: attachment?.base64 || undefined,
              attachmentMime: attachment?.mime || undefined,
              attachmentName: attachment?.name || undefined,
              forcedPluginId,
              signal: controller.signal,
              onDelta: (delta) => {
                streamedText += delta;
                setMessages((prev) =>
                  prev.map((m) => (m.id === streamingId ? { ...m, content: streamedText } : m))
                );
              },
            });
            res = null;
            streamFailedErr = null;
            data = {
              response: directFallback.response,
              spokenText: directFallback.spokenText,
              providerUsed: directFallback.providerUsed,
              modelUsed: directFallback.modelUsed,
              failoverReason: directFallback.failoverReason || "Used saved device API key",
              actions: directFallback.actions,
              autoSavedMemories: directFallback.autoSavedMemories || [],
              agentTrace: [],
              groundingSources: [],
            };
            }
          }

          if (res && res.body) {
            const consumeSseStream = async (
              streamRes: Response,
              depth = 0
            ): Promise<Record<string, unknown> | null> => {
              if (!streamRes.body) return null;
              const reader = streamRes.body.getReader();
              const decoder = new TextDecoder();
              let buffer = "";
              let finalPayload: Record<string, unknown> | null = null;
              let pendingDesktopPayload: {
                sessionId: string;
                calls: Array<{ id: string; name: string; args?: Record<string, unknown> }>;
              } | null = null;

              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });

                let sepIdx = buffer.indexOf("\n\n");
                while (sepIdx !== -1) {
                  const rawEvent = buffer.slice(0, sepIdx);
                  buffer = buffer.slice(sepIdx + 2);
                  sepIdx = buffer.indexOf("\n\n");

                  const lines = rawEvent.split("\n");
                  let eventName = "message";
                  let dataLine = "";
                  for (const line of lines) {
                    if (line.startsWith("event:")) eventName = line.slice(6).trim();
                    if (line.startsWith("data:")) dataLine += line.slice(5).trim();
                  }
                  if (!dataLine) continue;
                  const parsed = JSON.parse(dataLine) as Record<string, unknown>;

                  if (eventName === "delta" && typeof parsed.delta === "string") {
                    streamedText += parsed.delta;
                    setMessages((prev) =>
                      prev.map((m) => (m.id === streamingId ? { ...m, content: streamedText } : m))
                    );
                  } else if (
                    eventName === "desktop_tool_calls" &&
                    typeof parsed.sessionId === "string" &&
                    Array.isArray(parsed.calls)
                  ) {
                    pendingDesktopPayload = {
                      sessionId: parsed.sessionId,
                      calls: parsed.calls as Array<{
                        id: string;
                        name: string;
                        args?: Record<string, unknown>;
                      }>,
                    };
                  } else if (eventName === "done") {
                    finalPayload = parsed;
                  } else if (eventName === "error") {
                    throw new Error(String(parsed.error || "Stream failed"));
                  }
                }
              }

              if (pendingDesktopPayload && depth < 5) {
                const executedResults: Array<{
                  id: string;
                  name: string;
                  toolResponse: Record<string, unknown>;
                  action: ClientActionPayload;
                  screenshotBase64?: string;
                  screenshotMime?: string;
                }> = [];

                for (const call of pendingDesktopPayload.calls) {
                  if (controller.signal.aborted) {
                    throw new DOMException("Aborted", "AbortError");
                  }
                  const execOut = await executePluginToolCall(call.name, call.args || {});
                  executedResults.push({
                    id: call.id,
                    name: call.name,
                    toolResponse: execOut.toolResponse,
                    action: execOut.action || {
                      type: "desktop_action",
                      title: call.name,
                      subtitle:
                        execOut.summary ||
                        (execOut.toolResponse.ok === false
                          ? String(execOut.toolResponse.error || "Failed")
                          : "Plugin tool executed"),
                    },
                    screenshotBase64: execOut.screenshotBase64,
                    screenshotMime: execOut.screenshotMime,
                  });
                }

                const continueRes = await fetch("/api/chat/desktop-continue", {
                  method: "POST",
                  credentials: "include",
                  headers: { ...authHeaders, "Content-Type": "application/json" },
                  signal: controller.signal,
                  body: JSON.stringify({
                    sessionId: pendingDesktopPayload.sessionId,
                    results: executedResults,
                  }),
                });
                if (!continueRes.ok || !continueRes.body) {
                  throw new Error(`Desktop continue failed (HTTP ${continueRes.status})`);
                }
                return consumeSseStream(continueRes, depth + 1);
              }

              return finalPayload;
            };

            try {
              const finalPayload = await consumeSseStream(res);
              data = finalPayload || { response: streamedText };
            } catch (sseErr) {
              if ((sseErr as { name?: string })?.name === "AbortError" || !hasAnyDeviceKey) {
                throw sseErr;
              }
              streamedText = "";
              const directFallback = await streamDirectAiChat({
                message: aiPromptText,
                provider,
                geminiModel,
                groqModel,
                geminiApiKey: devSettings.geminiApiKey,
                groqApiKey: devSettings.groqApiKey,
                autoFailover,
                language: activeLang,
                memories: memoryEnabled ? memories : [],
                contacts: integrations.enableWhatsApp ? integrations.contacts : [],
                history: baseMessages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
                profile,
                gfMode,
                hauntedMode: hauntedModeRef.current,
                myLifeSummary,
                attachmentBase64: attachment?.base64 || undefined,
                attachmentMime: attachment?.mime || undefined,
                attachmentName: attachment?.name || undefined,
                forcedPluginId,
                signal: controller.signal,
                onDelta: (delta) => {
                  streamedText += delta;
                  setMessages((prev) =>
                    prev.map((m) => (m.id === streamingId ? { ...m, content: streamedText } : m))
                  );
                },
              });
              data = {
                response: directFallback.response,
                spokenText: directFallback.spokenText,
                providerUsed: directFallback.providerUsed,
                modelUsed: directFallback.modelUsed,
                failoverReason: directFallback.failoverReason || "Server stream failed -> switched to saved device API key",
                actions: directFallback.actions,
                autoSavedMemories: directFallback.autoSavedMemories || [],
                agentTrace: [],
                groundingSources: [],
              };
            }
          } else if (streamFailedErr) {
            throw streamFailedErr;
          }
        }

        const replyText = String(data!.response || streamedText || "Unable to reach AI provider.");
        const spokenVersion = String(data!.spokenText || replyText);
        lastSpokenReplyRef.current = spokenVersion;

        const savedKeys: string[] = [];
        const autoSaved = Array.isArray(data.autoSavedMemories) ? data.autoSavedMemories : [];
        if (integrations.enableAutoMemory && autoSaved.length > 0) {
          setMemories((prev) => {
            let next = [...prev];
            for (const item of autoSaved as Array<{ key?: string; text?: string; category?: string }>) {
              const key = String(item.key || "auto_fact");
              const text = String(item.text || "").trim();
              const category = (item.category || "Personal") as MemoryItem["category"];
              if (!text) continue;
              savedKeys.push(key);
              const existingIdx = next.findIndex((m) => m.key === key);
              const entry: MemoryItem = {
                id: existingIdx >= 0 ? next[existingIdx].id : `mem-${Date.now()}-${Math.random()}`,
                key,
                text,
                category,
                source: "auto",
                createdAt: new Date().toISOString().slice(0, 10),
              };
              if (existingIdx >= 0) {
                next[existingIdx] = entry;
              } else {
                next = [entry, ...next];
              }
            }
            return next;
          });
          pushEvent(`Auto-saved JSON memory: ${savedKeys.join(", ")}`);
        }

        let launchedExternalOrMedia = false;
        const actions = Array.isArray(data.actions) ? data.actions : [];
        for (const act of actions) {
          if (act.title) pushEvent(`${act.title}`);
          if (act.type === "navigate_page" && act.page) {
            setActivePage(act.page as PageId);
          }
          if (act.type === "play_youtube") {
            launchedExternalOrMedia = true;
          }
          if (act.type === "control_media" && act.mediaCommand) {
            if (isCapacitorAndroid()) {
              controlAndroidMedia(act.mediaCommand);
            }
            if (act.mediaCommand === "stop") {
              stopSpeaking();
              setActiveMediaCommand({ id: `${Date.now()}-${Math.random()}`, command: "stop" });
            } else {
              setActiveMediaCommand({ id: `${Date.now()}-${Math.random()}`, command: act.mediaCommand });
            }
          }
          if (act.type === "open_app") {
            if (isCapacitorAndroid()) {
              const name = act.appName || String(act.title || "").replace(/^Open App:\s*/i, "");
              const ok = openAndroidApp(name);
              if (!ok && act.url) {
                openAndroidUri(act.url);
              }
              launchedExternalOrMedia = true;
            }
          }
          if (act.type === "make_call" && act.url) {
            if (isCapacitorAndroid()) {
              openAndroidUri(act.url);
              launchedExternalOrMedia = true;
            }
          }
          if (
            (act.type === "send_whatsapp" || (act.type === "confirm_whatsapp" && act.autoLaunched)) &&
            act.url
          ) {
            if (isCapacitorAndroid()) {
              openAndroidUri(act.url);
              launchedExternalOrMedia = true;
            }
          }
          if (act.type === "send_sms" && act.url) {
            if (isCapacitorAndroid()) {
              openAndroidUri(act.url);
              launchedExternalOrMedia = true;
            }
          }
          if (act.type === "open_website" && act.autoLaunched && act.url) {
            if (isCapacitorAndroid()) {
              openAndroidUri(act.url);
              launchedExternalOrMedia = true;
            }
          }
          if (act.type === "open_map") {
            setMapInitialQuery(act.mapQuery || act.query || undefined);
            setMapInitialPlaces(Array.isArray(act.mapPlaces) ? act.mapPlaces : undefined);
          }
          if (act.type === "my_life_update") {
            applyMyLifeAction(act);
          }
        }

        const leaderDecision = routeCommandWithLeader(promptText, loadAgentsCatalog());
        const baseTrace = Array.isArray(data.agentTrace) ? data.agentTrace : [];
        const leaderTraceStep: AgentTraceStep = {
          step: 0,
          tool: `MAYRA -> ${leaderDecision.delegate.codename || leaderDecision.delegate.role}`,
          status: "verified",
          detail: `${leaderDecision.delegate.name}: ${leaderDecision.reason}`,
        };

        const aiMsg: ChatMessage = {
          id: streamingId,
          role: "assistant",
          content: replyText,
          spokenText: spokenVersion,
          providerUsed: (data.providerUsed as ProviderId) || provider,
          modelUsed: data.modelUsed ? String(data.modelUsed) : undefined,
          failoverReason: data.failoverReason ? String(data.failoverReason) : undefined,
          actions,
          executionPlan: data.executionPlan as ChatMessage["executionPlan"],
          agentTrace: [leaderTraceStep, ...baseTrace],
          groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
          autoSavedKeys: savedKeys,
          contextSources: (data.contextSources as ChatMessage["contextSources"]) || undefined,
          promptTokens: typeof data.promptTokens === "number" ? data.promptTokens : undefined,
          completionTokens: typeof data.completionTokens === "number" ? data.completionTokens : undefined,
          latencyMs: typeof data.latencyMs === "number" ? data.latencyMs : undefined,
          timestamp: new Date().toISOString(),
        };

        const prevAssistant = [...baseMessages].reverse().find((m) => m.role === "assistant");
        const normNew = replyText.replace(/\s+/g, " ").trim().toLowerCase();
        const normPrev = (prevAssistant?.content || "").replace(/\s+/g, " ").trim().toLowerCase();
        const isExactDuplicateReply = normNew.length > 24 && normNew === normPrev;
        const safeAiMsg: ChatMessage = isExactDuplicateReply
          ? {
              ...aiMsg,
              content: "Pichla jawab repeat nahi kar rahi hoon — agar naya example ya alag tareeka chahiye toh bolo.",
              spokenText: "Pichla jawab repeat nahi kar rahi hoon. Agar naya example chahiye toh batao.",
            }
          : aiMsg;
        const finalMessages = [...baseMessages, safeAiMsg];
        setMessages(finalMessages);
        saveSessionMessages(finalMessages, promptText);
        if (isCompanionWindowMode) {
          broadcastCompanionEvent({
            type: "chat_turn",
            role: "user",
            text: promptText,
            timestamp: new Date().toISOString(),
          });
          broadcastCompanionEvent({
            type: "chat_turn",
            role: "assistant",
            text: replyText,
            timestamp: aiMsg.timestamp,
          });
        }

        if (inVoiceCallRef.current && !liveClientRef.current?.isConnected()) {
          setCallTranscript(`${profile.aiName}: ${spokenVersion}`);
          setCallStatus(`${profile.aiName} is speaking...`);
          setVoicePhase("speaking");
          setVoiceTurns((prev) => [
            ...prev,
            {
              id: `vt-a-${Date.now()}`,
              role: "assistant",
              text: spokenVersion,
              timestamp: new Date().toISOString(),
            },
          ]);
          speakText(spokenVersion, () => {
            if (inVoiceCallRef.current && !liveClientRef.current?.isConnected()) {
              if (launchedExternalOrMedia || document.hidden) {
                setVoicePhase("idle");
                setCallStatus("Ready · Tap mic to continue");
              } else if (voiceMutedRef.current) {
                setVoicePhase("idle");
                setCallStatus("Microphone muted");
              } else {
                setVoicePhase("listening");
                setCallStatus("Listening to you...");
                startVoiceRecognitionRef.current();
              }
            }
          });
        } else if (
          !inVoiceCallRef.current &&
          (autoSpeak || isCompanionWindowMode || forceSpeakNextReplyRef.current)
        ) {
          forceSpeakNextReplyRef.current = false;
          speakText(spokenVersion);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === streamingId
                ? { ...m, content: streamedText || "_Generation stopped by user._" }
                : m
            )
          );
          if (inVoiceCallRef.current && !liveClientRef.current?.isConnected() && !voiceMutedRef.current) {
            setVoicePhase("listening");
            setCallStatus("Listening to you...");
            window.setTimeout(() => {
              if (inVoiceCallRef.current && !voiceMutedRef.current && !isSpeakingRef.current && !isThinkingRef.current) {
                startVoiceRecognitionRef.current();
              }
            }, 220);
          }
        } else {
          const rawErr = err instanceof Error ? err.message : "";
          const isQuotaOrKey = /RESOURCE_EXHAUSTED|exceeded your current quota|quota.*limit|\b429\b|API_KEY|not valid|model/i.test(rawErr);
          const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          const isHauntedNow = hauntedModeRef.current || voiceModelRef.current === "bhoot_hunter";
          const friendlyContent = isHauntedNow
            ? isQuotaOrKey
              ? `Suno... andhere mein awaaz ruk gayi hai... waqt **${nowTime}** ho raha hai, aur meri shakti abhi limit tak pahunch chuki hai... peeche mat mudna... **Settings → AI Providers** mein nayi key daal kar mujhe phir jagao... tab tak main sirf gaane, mausam aur raaz ke raaste khol sakta hoon...`
              : `Khamoshi gehri ho rahi hai... signal kaanp raha hai... ek pal ruk kar phir bulao... main andhere se sun raha hoon...`
            : isQuotaOrKey
              ? `Abhi main AI engine limit par hai, lekin main offline/instant commands se abhi bhi ready hoon (time **${nowTime}**). Aap song play (` + "`Play Suzume`" + `), weather (**Mausam** button), websites (**Open GitHub**), ya **Settings → AI Providers** mein fresh key daal kar full AI resume kar sakte ho.`
              : `Abhi server response slow hai — thodi der mein phir try karo. Tab tak instant commands (songs, weather, websites, calculations, desktop actions) seedhe chal rahe hain.`;
          const errMsg: ChatMessage = {
            id: streamingId,
            role: "assistant",
            content: friendlyContent,
            timestamp: new Date().toISOString(),
          };
          setMessages([...baseMessages, errMsg]);
          if (inVoiceCallRef.current) {
            const errSpoken = isHauntedNow
              ? isQuotaOrKey
                ? "Awaaz andhere mein kho gayi hai... nayi key daal kar mujhe phir jagao..."
                : "Signal kaanp raha hai... phir se bolo... main sun raha hoon..."
              : isQuotaOrKey
                ? "Abhi AI quota limit pe hai, lekin songs, weather aur websites turant chal rahe hain."
                : "Thoda network slow hai, ek baar phir bolo.";
            void speakText(errSpoken, () => {
              if (inVoiceCallRef.current && !liveClientRef.current?.isConnected() && !voiceMutedRef.current) {
                setVoicePhase("listening");
                setCallStatus("Listening to you...");
                startVoiceRecognitionRef.current();
              }
            });
          }
        }
      } finally {
        setIsThinking(false);
        chatAbortRef.current = null;
      }
    },
    [
      provider,
      geminiModel,
      groqModel,
      memoryEnabled,
      memories,
      profile,
      integrations,
      userLocation,
      gfMode,
      myLife,
      autoFailover,
      autoSpeak,
      saveSessionMessages,
      speakText,
      stopSpeaking,
      pushEvent,
      applyMyLifeAction,
      getAuthHeaders,
      account,
      responseMode,
      activeProjectId,
      includeProjectContext,
      sessionMemoryEnabled,
      projects,
      knowledgeDocs,
      selectedKnowledgeDocIds,
    ]
  );

  const sendMessage = useCallback(
    async (overrideText?: string, overrideLang?: LanguageId) => {
      const prompt = (overrideText ?? inputText).trim();
      if (!prompt && !attachedImageBase64) return;

      // Instant voice interruption command
      if (/^(stop speaking|stop talking|shut up|chup|ruko|be quiet|silence)$/i.test(prompt)) {
        stopSpeaking();
        liveClientRef.current?.interruptPlayback();
        if (!overrideText) setInputText("");
        pushEvent("Voice playback stopped by command");
        return;
      }

      // Instant F.R.I.D.A.Y. / MAYRA Voice Mode ON command
      if (
        /^(?:turn\s+on\s+voice\s+mode|voice\s+mode\s+on|awaz\s+mode\s+(?:on|chalu)|wake\s+up\s+(?:mayra|friday)|hey\s+friday|open\s+voice\s+mode)$/i.test(
          prompt
        )
      ) {
        if (!overrideText) setInputText("");
        playFridayChime("activate");
        startVoiceOrbRef.current();
        pushEvent("Voice Mode activated by command");
        return;
      }

      // Instant F.R.I.D.A.Y. / MAYRA Voice Mode OFF command
      if (
        /^(?:turn\s+off\s+voice\s+mode|voice\s+mode\s+off|awaz\s+mode\s+band|go\s+to\s+sleep|standby|so\s+jao|band\s+ho\s+jao|stop\s+listening|exit\s+voice\s+mode)$/i.test(
          prompt
        )
      ) {
        if (!overrideText) setInputText("");
        playFridayChime("standby");
        endVoiceCallRef.current();
        pushEvent("Voice Mode turned off by command");
        return;
      }

      // Instant Zero-LLM Season / Weather Mode switcher (Monsoon, Winter, Garmi, Barish)
      if (!/\b(?:song|music|gaana|youtube|play)\b/i.test(prompt)) {
        const lowerP = prompt.toLowerCase();
        const seasonSwitch =
          /\b(?:monsoon|mansoon)\b/.test(lowerP)
            ? { mode: "monsoon" as const, msg: "Monsoon mode ON kar diya — tez barish, bijli aur badal live hain!" }
            : /\b(?:winter|sardi|snow|baraf)\b/.test(lowerP)
              ? { mode: "winter" as const, msg: "Winter / Sardi mode ON — baraf aur thanda kohra screen par chha gaya hai!" }
              : /\b(?:summer|garmi|dhup|dhoop|sunny)\b/.test(lowerP)
                ? { mode: "summer" as const, msg: "Garmi / Dhup mode ON — sunbeams aur warm glow active hai!" }
                : /\b(?:barish\s+mode|rain\s+mode|make\s+it\s+rain|barish\s+chala|barish\s+on)\b/.test(lowerP)
                  ? { mode: "rain" as const, msg: "Barish mode ON — soft rain droplets screen pe chal rahi hain!" }
                  : null;
        if (seasonSwitch) {
          if (!overrideText) setInputText("");
          weather.setMode(seasonSwitch.mode);
          const nowIso = new Date().toISOString();
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
            { id: `msg-${Date.now() + 1}-a`, role: "assistant", content: seasonSwitch.msg, timestamp: nowIso },
          ]);
          if (inVoiceCallRef.current) void speakText(seasonSwitch.msg);
          return;
        }
        if (/^(?:hunter\s+mode|ghost\s+mode|horror\s+mode|bhoot\s+mode|darawana\s+mode)(?:\s+on)?$/i.test(lowerP)) {
          if (!overrideText) setInputText("");
          if (!hauntedModeRef.current) handleToggleHauntedMode();
          return;
        }
        if (/^(?:normal\s+mode|exit\s+hunter|exit\s+ghost|hunter\s+mode\s+off|ghost\s+mode\s+off)$/i.test(lowerP)) {
          if (!overrideText) setInputText("");
          if (hauntedModeRef.current) handleToggleHauntedMode();
          return;
        }
        if (/\b(?:150\s+features|500\s+features|520\s+features|power\s+features|power\s+deck|open\s+features)\b/i.test(lowerP)) {
          if (!overrideText) setInputText("");
          setActivePage("power_50");
          pushEvent(`Opened ${POWER_500_COUNT}+ Voice Features Hub`);
          return;
        }
      }

      // Instant Zero-LLM Voice Memory Saver ("yaad rakhna ...", "remember that ...")
      const memMatch = prompt.match(/^(?:mayra\s+|maira\s+)?(?:please\s+)?(?:yaad\s+rakhna|yaad\s+rakho|remember(?:\s+that|\s+this)?|note\s+kar\s+lo|save\s+memory)[:,\s]+(.{4,})$/i);
      if (memMatch) {
        const fact = memMatch[1].trim().replace(/[.!?]+$/, "");
        if (!overrideText) setInputText("");
        const nowIso = new Date().toISOString();
        setMemories((prev) => [
          {
            id: `mem-${Date.now()}`,
            key: fact.slice(0, 36),
            text: fact,
            category: (/linux|code|python|git|docker|terminal|cyber/i.test(fact) ? "Coding" : /japan|n5|kanji|study|exam|work|job/i.test(fact) ? "Work" : "Personal") as MemoryItem["category"],
            source: "manual",
            createdAt: nowIso.slice(0, 10),
          },
          ...prev,
        ]);
        const memReply = `Bilkul yaad rakh liya! Maine **Memory** mein save kar diya:\n\n> "${fact}"`;
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
          { id: `msg-${Date.now() + 1}-a`, role: "assistant", content: memReply, timestamp: nowIso, autoSavedKeys: [fact.slice(0, 28)] },
        ]);
        pushEvent(`Saved memory: ${fact.slice(0, 40)}`);
        if (autoSpeak || inVoiceCallRef.current) {
          void speakText(`Bilkul yaad rakh liya! ${fact}`);
        }
        return;
      }

      // Phase 3 & 4 Instant Commands: Emergency STOP, AI Cursor, and 3D Avatar Actions
      const lowCmd = prompt.trim().toLowerCase();
      if (/^(?:stop|ruko|band\s+karo|stop\s+screen|emergency\s+stop)$/i.test(lowCmd)) {
        window.dispatchEvent(new CustomEvent("mayra:live-agent-stop"));
        if (lowCmd === "emergency stop") {
          emergencyStopDesktopBridge("voice");
        } else {
          cancelActiveDesktopTask("voice");
        }
        handleInterruptCall();
        stopSpeaking();
        if (!overrideText) setInputText("");
        if (inVoiceCallRef.current && !voiceMutedRef.current && lowCmd !== "emergency stop") {
          setVoicePhase("listening");
          setCallStatus("Stopped · Listening...");
          window.setTimeout(() => {
            if (inVoiceCallRef.current && !voiceMutedRef.current && !isSpeakingRef.current && !isThinkingRef.current) {
              startVoiceRecognitionRef.current();
            }
          }, 220);
        }
        return;
      }
      void resumeAfterSoftCancel();

      // Yuvahi, Automation Permissions & Fast DOM-First Browser Voice/Chat Commands
      const normalizedCmd = lowCmd.replace(/^(?:mayra|hey\s+mayra|maya)[,\s]+/i, "").trim();
      const pushLocalReply = (text: string, speak = true) => {
        if (!overrideText) setInputText("");
        const nowTs = new Date().toISOString();
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowTs },
          { id: `msg-${Date.now() + 1}-a`, role: "assistant", content: text, timestamp: nowTs },
        ]);
        if (speak && (autoSpeak || inVoiceCallRef.current)) void speakText(text);
      };
      const dispatchYuvahi = (detail: YuvahiCommandDetail) => {
        window.dispatchEvent(new CustomEvent(YUVAHI_COMMAND_EVENT, { detail }));
      };

      // 1. Emergency stop phrase with explicit "MAYRA" prefix
      if (/^mayra\s+emergency\s+stop$/i.test(lowCmd)) {
        window.dispatchEvent(new CustomEvent("mayra:live-agent-stop"));
        emergencyStopDesktopBridge("voice");
        handleInterruptCall();
        stopSpeaking();
        pushLocalReply("Emergency Stop activated. Saare desktop aur browser automation tasks turant rok diye gaye hain.", false);
        return;
      }

      // 2. Centralized Automation Permissions ON/OFF
      if (/^(?:automation\s+permissions?\s+(?:on|enable|chalu)(?:\s+karo)?|turn\s+on\s+automation\s+permissions?|enable\s+automation\s+permissions?|automation\s+on(?:\s+karo)?)$/i.test(normalizedCmd)) {
        setAutomationPermissionsEnabled(true);
        pushLocalReply("Automation Permissions ON kar diye gaye hain. Ordinary actions ab bina repeat popup ke chalenge; payments, delete, shell, passwords aur sensitive sends phir bhi confirmation mangenge.");
        return;
      }
      if (/^(?:automation\s+permissions?\s+(?:off|disable|band)(?:\s+karo)?|turn\s+off\s+automation\s+permissions?|disable\s+automation\s+permissions?|automation\s+off(?:\s+karo)?)$/i.test(normalizedCmd)) {
        setAutomationPermissionsEnabled(false);
        pushLocalReply("Automation Permissions OFF kar diye gaye hain. Desktop aur browser automation ab blocked hai jab tak aap ON na karein.");
        return;
      }

      // 3. Yuvahi Gallery & Live Image commands (never hardcodes a live image number)
      if (/^(?:yuvahi\s+(?:kholo|open|dikhao)|open\s+yuvahi|show\s+yuvahi)$/i.test(normalizedCmd)) {
        setActivePage("yuvahi");
        dispatchYuvahi({ action: "open" });
        pushLocalReply("Yuvahi gallery open kar di gayi hai. Kisi bhi image par click karke Live motion toggle kar sakte hain.");
        return;
      }
      if (/^(?:live\s+animation\s+band\s+karo|stop\s+live\s+animation|yuvahi\s+live\s+band\s+karo|yuvahi\s+live\s+off)$/i.test(normalizedCmd)) {
        setActivePage("yuvahi");
        dispatchYuvahi({ action: "live_off" });
        pushLocalReply("Live motion animation band kar di gayi hai. Image apni normal original state mein hai.");
        return;
      }
      const yuvahiShowMatch = normalizedCmd.match(/^(?:yuvahi\s+)?image\s+(\d+)\s+(?:dikhao|show|open|kholo)$/i)
        || normalizedCmd.match(/^(?:show|open)\s+(?:yuvahi\s+)?image\s+(\d+)$/i);
      if (yuvahiShowMatch) {
        const num = Number(yuvahiShowMatch[1]);
        const target = findYuvahiImageByNumber(getAllYuvahiImages(loadYuvahiUserImages()), num);
        setActivePage("yuvahi");
        if (!target) {
          pushLocalReply(`Yuvahi gallery mein image ${num} nahi mili. Kripya available image numbers dekhein.`);
        } else {
          window.setTimeout(() => dispatchYuvahi({ action: "show", imageNumber: num }), 60);
          pushLocalReply(`Yuvahi Image ${num} (${target.title}) open kar di gayi hai.`);
        }
        return;
      }
      const yuvahiLiveMatch = normalizedCmd.match(/^(?:yuvahi\s+)?image\s+(\d+)\s+(?:ko\s+)?live\s+(?:karo|on|start|chalao)$/i)
        || normalizedCmd.match(/^(?:make|animate)\s+(?:yuvahi\s+)?image\s+(\d+)\s+live$/i);
      if (yuvahiLiveMatch) {
        const num = Number(yuvahiLiveMatch[1]);
        const target = findYuvahiImageByNumber(getAllYuvahiImages(loadYuvahiUserImages()), num);
        setActivePage("yuvahi");
        if (!target) {
          pushLocalReply(`Yuvahi gallery mein image ${num} nahi mili, isliye live motion ON nahi hua.`);
        } else {
          window.setTimeout(() => dispatchYuvahi({ action: "live_on", imageNumber: num }), 60);
          pushLocalReply(`Image ${num} par subtle CSS motion live preview ON kar diya gaya hai. Note: yeh real AI-generated video nahi hai, browser motion effect hai.`);
        }
        return;
      }
      const yuvahiResetMatch = normalizedCmd.match(/^(?:yuvahi\s+)?image\s+(\d+)\s+(?:ko\s+)?(?:normal|reset|original)(?:\s+karo)?$/i)
        || normalizedCmd.match(/^reset\s+(?:yuvahi\s+)?image\s+(\d+)$/i);
      if (yuvahiResetMatch) {
        const num = Number(yuvahiResetMatch[1]);
        const target = findYuvahiImageByNumber(getAllYuvahiImages(loadYuvahiUserImages()), num);
        setActivePage("yuvahi");
        if (!target) {
          pushLocalReply(`Yuvahi gallery mein image ${num} nahi mili.`);
        } else {
          window.setTimeout(() => dispatchYuvahi({ action: "reset", imageNumber: num }), 60);
          pushLocalReply(`Image ${num} ko normal original image par reset kar diya gaya hai.`);
        }
        return;
      }

      // 4. Fast DOM-first browser automation commands (real /browser_task calls, honest failures)
      const siteSearchMatch =
        normalizedCmd.match(/^([a-z0-9.\-]+)\s+(?:par|pe|mein|me|on)\s+(.+?)\s+(?:search|dhundho|find|khojo)(?:\s+karo)?$/i) ||
        normalizedCmd.match(/^search\s+(.+?)\s+on\s+([a-z0-9.\-]+)$/i);
      if (siteSearchMatch) {
        const isEnglishForm = /^search\s+/i.test(normalizedCmd);
        const siteToken = isEnglishForm ? siteSearchMatch[2] : siteSearchMatch[1];
        const queryText = (isEnglishForm ? siteSearchMatch[1] : siteSearchMatch[2]).trim();
        const resolvedSite = resolveKnownSiteUrl(siteToken);
        if (resolvedSite && queryText) {
          if (!overrideText) setInputText("");
          const nowTs = new Date().toISOString();
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowTs },
          ]);
          const payload = buildFastSiteSearchPayload(siteToken, queryText);
          const res = await desktopBridge.call("/browser_task", payload, { skipConfirm: true });
          const resData = (res as { data?: Record<string, unknown> }).data;
          const ok = Boolean(res.ok && resData?.ok !== false);
          const reply = ok
            ? `${siteToken} par "${queryText}" search complete (${String(resData?.elapsed_ms ?? "?")}ms, ${resData?.reused_page ? "reused tab" : "opened"}, DOM-first verified=${String(Boolean(resData?.verified))}).${resData?.title ? `\nPage: ${String(resData.title)}` : ""}`
            : `Fast browser search fail hua: ${String(resData?.error || res.error || "Desktop helper unavailable ya Automation Permissions OFF.")}`;
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now() + 1}-a`, role: "assistant", content: reply, timestamp: new Date().toISOString() },
          ]);
          if (autoSpeak || inVoiceCallRef.current) void speakText(ok ? `${siteToken} par ${queryText} search ho gaya.` : reply);
          return;
        }
      }
      if (/^(?:browser\s+(?:kholo|open)|open\s+browser)$/i.test(normalizedCmd)) {
        if (!overrideText) setInputText("");
        const res = await desktopBridge.call(
          "/browser_task",
          { action: "open_url", url: "https://www.google.com", headless: false, fast_mode: true },
          { skipConfirm: true },
        );
        const resData = (res as { data?: Record<string, unknown> }).data;
        pushLocalReply(
          res.ok && resData?.ok !== false
            ? "Playwright browser window open kar di gayi hai (persistent profile)."
            : `Browser open nahi hua: ${String(resData?.error || res.error || "Desktop helper offline ya Automation Permissions OFF.")}`,
        );
        return;
      }
      if (/^(?:page\s+ko\s+(?:neeche|niche)\s+scroll\s+karo|scroll\s+down|neeche\s+scroll\s+karo)$/i.test(normalizedCmd)) {
        if (!overrideText) setInputText("");
        const res = await desktopBridge.call(
          "/browser_task",
          { action: "scroll", direction: "down", fast_mode: true, headless: false },
          { skipConfirm: true },
        );
        const resData = (res as { data?: Record<string, unknown> }).data;
        pushLocalReply(
          res.ok && resData?.ok !== false
            ? "Browser page neeche scroll kar diya gaya hai."
            : `Page scroll fail hua: ${String(resData?.error || res.error || "Desktop helper offline ya Automation Permissions OFF.")}`,
        );
        return;
      }
      if (/^(?:is\s+page\s+ka\s+content\s+padho|page\s+padho|read\s+(?:this\s+)?page)$/i.test(normalizedCmd)) {
        if (!overrideText) setInputText("");
        const res = await desktopBridge.call(
          "/browser_task",
          { action: "read_page", headless: false, fast_mode: true },
          { skipConfirm: true },
        );
        const resData = (res as { data?: Record<string, unknown> }).data;
        const snippet = String(resData?.text || resData?.untrusted_page_text || "").trim().slice(0, 900);
        pushLocalReply(
          res.ok && resData?.ok !== false
            ? (snippet ? `Page content (untrusted web data):\n${snippet}` : "Page open hai lekin readable text empty mila.")
            : `Page read fail hua: ${String(resData?.error || res.error || "Desktop helper offline ya Automation Permissions OFF.")}`,
        );
        return;
      }
      if (/^(?:dance\s+band\s+karo|stop\s+dance|stop\s+dancing|band\s+karo\s+dance)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        setActivePage("voice");
        window.dispatchEvent(new CustomEvent("mayra:avatar-command", { detail: { action: "idle", show: true } }));
        if (autoSpeak || inVoiceCallRef.current) void speakText("Okay, stopping dance.");
        return;
      }
      if (/^(?:dance|dance\s+karo|naacho|nacho|nach|start\s+dancing)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        setActivePage("voice");
        window.dispatchEvent(new CustomEvent("mayra:avatar-command", { detail: { action: "dance", show: true } }));
        if (autoSpeak || inVoiceCallRef.current) void speakText("Chalo dance karte hain!");
        return;
      }
      if (/^(?:wave|wave\s+karo|haath\s+hilao)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        setActivePage("voice");
        window.dispatchEvent(new CustomEvent("mayra:avatar-command", { detail: { action: "wave", show: true } }));
        return;
      }
      if (/^(?:spin|spin\s+karo|ghoom\s+jao|ghoomo)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        setActivePage("voice");
        window.dispatchEvent(new CustomEvent("mayra:avatar-command", { detail: { action: "spin", show: true } }));
        return;
      }
      if (/^(?:jump|jump\s+karo|koodo)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        setActivePage("voice");
        window.dispatchEvent(new CustomEvent("mayra:avatar-command", { detail: { action: "jump", show: true } }));
        return;
      }
      if (/^(?:show\s+3d\s+avatar|3d\s+avatar|open\s+avatar|avatar\s+dikhao)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        setActivePage("voice");
        window.dispatchEvent(new CustomEvent("mayra:avatar-command", { detail: { show: true } }));
        return;
      }
      if (/^(?:test\s+cursor|cursor\s+dikhao|show\s+cursor|ai\s+cursor)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        handleTriggerVisualDemo();
        return;
      }
      if (/^(?:hide\s+cursor|cursor\s+band\s+karo|clear\s+overlay)$/i.test(lowCmd)) {
        if (!overrideText) setInputText("");
        handleClearVisualOverlay();
        return;
      }

      // Smart Zero-LLM Web Apps, Virtual Keyboard, Phone Webcam, Guide & Self-Doctor router
      const smartAction = matchSmartWebOrUiAction(prompt, {
        showcaseOpen: smartShowcaseOpenRef.current,
      });
      if (smartAction) {
        if (!overrideText) setInputText("");
        if (smartAction.type === "open_showcase" && smartAction.text) {
          setVisualSettings((prev) => ({
            ...prev,
            visual_cursor: true,
            cursor_animation: true,
            screen_overlay: true,
          }));
          setSmartShowcase({
            open: true,
            query: smartAction.text,
            mode: smartAction.mode || "shopping",
          });
          if (smartAction.url) {
            openWebAppSafely(smartAction.url);
          }
        } else if (smartAction.type === "close_showcase") {
          setSmartShowcase(null);
        } else if (smartAction.type === "showcase_nav" && smartAction.navDir) {
          window.dispatchEvent(
            new CustomEvent("mayra:showcase-nav", { detail: { dir: smartAction.navDir } })
          );
        } else if (smartAction.type === "open_keyboard") {
          setVirtualKeyboardOpen(true);
        } else if (smartAction.type === "close_keyboard") {
          setVirtualKeyboardOpen(false);
        } else if (smartAction.type === "open_vision") {
          setPhoneVisionOpen(true);
        } else if (smartAction.type === "open_guide") {
          setGuideDoctorState({ open: true, tab: "guide" });
        } else if (smartAction.type === "run_doctor") {
          setGuideDoctorState({ open: true, tab: "doctor" });
        } else if (smartAction.type === "open_agents") {
          setActivePage("agents_hub");
        } else if (smartAction.type === "test_cursor") {
          handleTriggerVisualDemo();
        } else if (smartAction.type === "type_text" && smartAction.text) {
          setVirtualKeyboardOpen(true);
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent("mayra:vkey-type", { detail: { text: smartAction.text } }));
          }, 120);
        } else if (smartAction.type === "open_url" && smartAction.url) {
          if (smartAction.youtubeQuery) {
            const ytQuery = smartAction.youtubeQuery;
            const fallbackUrl = smartAction.url;
            const userMsgId = `u-sa-${Date.now()}`;
            const botMsgId = `a-sa-${Date.now() + 1}`;
            setMessages((prev) => [
              ...prev,
              { id: userMsgId, role: "user", content: prompt, timestamp: new Date().toISOString() },
              {
                id: botMsgId,
                role: "assistant",
                content: `YouTube par "${ytQuery}" ka exact video verify kar rahi hoon...`,
                timestamp: new Date().toISOString(),
              },
            ]);
            void (async () => {
              let finalUrl = fallbackUrl;
              let finalReply = `Exact match verify nahi hua — YouTube search results for "${ytQuery}" open kar diye hain.`;
              try {
                const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(ytQuery)}`);
                if (resp.ok) {
                  const data = (await resp.json()) as {
                    ok?: boolean;
                    tracks?: Array<{ videoId: string; title: string; url: string }>;
                  };
                  const tracks = Array.isArray(data.tracks) ? data.tracks : [];
                  let best: { title: string; url: string; score: number } | null = null;
                  for (const tr of tracks) {
                    const check = verifyYouTubeSongMatch(ytQuery, tr.title || "");
                    if (check.matched && (!best || check.score > best.score)) {
                      best = { title: tr.title, url: tr.url, score: check.score };
                    }
                  }
                  if (best) {
                    finalUrl = best.url;
                    finalReply = `Exact match mila: "${best.title}" (score ${best.score}). Direct video open kar diya hai.`;
                  } else if (tracks.length > 0) {
                    finalUrl = fallbackUrl;
                    finalReply = `"${ytQuery}" ke liye reliable exact match nahi mila (top result: "${tracks[0].title}"), isliye YouTube search results open kar diye hain.`;
                  }
                }
              } catch {
                finalReply = `YouTube resolver unreachable tha — "${ytQuery}" ke search results open kar diye hain.`;
              }
              const opened = openWebAppSafely(finalUrl);
              if (!opened) {
                finalReply = `Browser ne popup block kar diya — "${ytQuery}" open nahi ho saka.`;
              }
              setMessages((prev) =>
                prev.map((m) => (m.id === botMsgId ? { ...m, content: finalReply } : m))
              );
              void speakText(finalReply);
            })();
            return;
          }
          const opened = openWebAppSafely(smartAction.url);
          if (!opened) {
            const failMsg = `Browser ne "${smartAction.label}" open karne se block kar diya.`;
            setMessages((prev) => [
              ...prev,
              { id: `u-sa-${Date.now()}`, role: "user", content: prompt, timestamp: new Date().toISOString() },
              { id: `a-sa-${Date.now() + 1}`, role: "assistant", content: failMsg, timestamp: new Date().toISOString() },
            ]);
            void speakText(failMsg);
            return;
          }
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `u-sa-${Date.now()}`,
            role: "user",
            content: prompt,
            timestamp: new Date().toISOString(),
          },
          {
            id: `a-sa-${Date.now() + 1}`,
            role: "assistant",
            content: smartAction.spokenReply,
            timestamp: new Date().toISOString(),
          },
        ]);
        if (smartAction.type !== "open_showcase" && smartAction.type !== "showcase_nav") {
          void speakText(smartAction.spokenReply);
        }
        return;
      }

      // Instant Zero-LLM 1,000 Unique Voice Feature Router (English + Hinglish, <1ms match)
      const isCustomSongReq =
        /^(?:play|chalao|bajao|lagao|sunao)\s+.+/i.test(prompt) &&
        /\b(?:song|music|gaana|gana|track|video|youtube|bhajan|rap|lofi|lo-fi|beats)\b/i.test(prompt) &&
        !/\b(?:next|previous|prev|agla|pichla|last|pause|resume|stop)\b/i.test(prompt);
      if (!bypassPower500Ref.current && !isCustomSongReq) {
        const matched500 = matchVoiceFeature500(prompt);
        if (matched500) {
          if (!overrideText) setInputText("");
          if (matched500.kind === "ai_prompt") {
            bypassPower500Ref.current = true;
            try {
              await sendMessage(matched500.payload, overrideLang);
            } finally {
              bypassPower500Ref.current = false;
            }
            return;
          }
          executePower500Ref.current(matched500, prompt);
          return;
        }
      }

      // Instant Zero-LLM Weather / Mausam reply (works with zero API key!)
      if (/\b(?:weather|mausam|mosam|temperature|taapman|barish|dhup|dhoop|rain)\b/i.test(prompt) && !/\b(?:song|music|gaana|youtube|play)\b/i.test(prompt)) {
        if (!overrideText) setInputText("");
        const nowIso = new Date().toISOString();
        const w = weather.live;
        const wText = w
          ? `Abhi **${w.city}** mein mausam **${w.label}** hai — temperature **${w.tempC}°C**, humidity **${w.humidity}%**, wind **${w.windKmh} km/h**. Upar **Mausam** button se aap **Monsoon / Winter / Garmi / Barish** modes ON kar sakte ho.`
          : "Live mausam fetch ho raha hai — upar top bar ke **Mausam** button pe click karke apni city daalo ya seedhe **Monsoon / Winter / Garmi / Barish** mode choose karo!";
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
          { id: `msg-${Date.now() + 1}-a`, role: "assistant", content: wText, timestamp: nowIso },
        ]);
        if (inVoiceCallRef.current) {
          void speakText(w ? `${w.city} mein abhi ${w.tempC} degree aur ${w.label} hai.` : "Upar Mausam button se aap live weather dekh sakte ho.");
        }
        return;
      }

      // Instant Zero-LLM YouTube Song / Music Player & Web Launcher (works even when AI keys fail or Helper is Offline!)
      const isSongPlayCmd =
        /^(?:play|chalao|bajao|lagao|sunao)\s+.+/i.test(prompt) &&
        /\b(?:song|music|gaana|gana|track|video|youtube|bhajan|rap|lofi|lo-fi|beats)\b/i.test(prompt);
      const isDirectFlipkart =
        /\bflipkart\b/i.test(prompt) && /\b(?:search|open|kholo|dhundho|dhoondo|find|dikhao)\b/i.test(prompt);
      const isDirectAmazon =
        /\bamazon\b/i.test(prompt) && /\b(?:search|open|kholo|dhundho|dhoondo|find|dikhao)\b/i.test(prompt);
      const directSiteMatch = prompt.match(
        /^(?:open|kholo|launch)\s+(youtube|github|gmail|google|spotify|whatsapp|whatsapp web|drive|google drive|maps|google maps|flipkart|amazon)\s*$/i
      );

      if (isSongPlayCmd || isDirectFlipkart || isDirectAmazon || directSiteMatch) {
        if (!overrideText) setInputText("");
        const nowIso = new Date().toISOString();
        setActivePage((prev) => (prev === "voice" ? "voice" : "chat"));

        if (isSongPlayCmd) {
          const songQuery = prompt
            .replace(/\b(?:please|can you|mayra|youtube|on|pe|par|mein|play|chalao|bajao|lagao|sunao|karo|do|song|songs|gaana|gana|music|track)\b/gi, " ")
            .replace(/\s+/g, " ")
            .trim() || "lo-fi beats";
          const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(songQuery)}`;
          let tracks: Array<{ videoId: string; title: string; author: string; url: string }> = [];
          try {
            const ytRes = await fetch(`/api/youtube/search?q=${encodeURIComponent(songQuery)}`);
            const ct = ytRes.headers.get("content-type") || "";
            if (ytRes.ok && ct.includes("application/json")) {
              const ytData = (await ytRes.json()) as {
                tracks?: Array<{ videoId: string; title: string; author?: string; url?: string }>;
              };
              tracks = (ytData.tracks || [])
                .filter((t) => t.videoId)
                .map((t) => ({
                  videoId: t.videoId,
                  title: t.title || songQuery,
                  author: t.author || "YouTube",
                  url: t.url || `https://www.youtube.com/watch?v=${t.videoId}&autoplay=1`,
                }));
            }
          } catch {
            // Fall back to direct YouTube link
          }
          const first = tracks[0];
          const replyText = first
            ? `Playing **${first.title}** right here on YouTube.`
            : `Opening YouTube search for **${songQuery}**.`;
          const ytAction: ClientActionPayload = {
            type: "play_youtube",
            title: first ? `YouTube: ${first.title}` : `YouTube: ${songQuery}`,
            subtitle: first ? first.author : "Open in YouTube",
            url: first?.url || fallbackUrl,
            embedUrl: first
              ? `https://www.youtube.com/embed/${first.videoId}?autoplay=1&playsinline=1&enablejsapi=1&rel=0`
              : undefined,
            youtubeQueue: tracks,
          };
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
            {
              id: `msg-${Date.now() + 1}-a`,
              role: "assistant",
              content: replyText,
              timestamp: nowIso,
              actions: [ytAction],
              agentTrace: [{ step: 0, tool: "instant_youtube", status: "verified", detail: first ? first.videoId : songQuery }],
            },
          ]);
          if (first) {
            // Also keep the direct watch link ready with autoplay in case user opens in new tab
            const shouldOpenExternalTab = /\b(?:tab|browser|chrome|firefox|bahar|new window)\b/i.test(prompt);
            if (shouldOpenExternalTab) {
              const a = document.createElement("a");
              a.href = first.url;
              a.target = "_blank";
              a.rel = "noopener noreferrer";
              document.body.appendChild(a);
              a.click();
              a.remove();
            }
          } else {
            const a = document.createElement("a");
            a.href = fallbackUrl;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            document.body.appendChild(a);
            a.click();
            a.remove();
          }
          if (inVoiceCallRef.current) {
            void speakText(first ? `Playing ${first.title}` : `Opening ${songQuery} on YouTube`);
          }
          pushEvent(`Instant YouTube: ${songQuery}`);
          return;
        }

        if (isDirectFlipkart || isDirectAmazon) {
          const isFk = isDirectFlipkart;
          const q = prompt
            .replace(/\b(?:flipkart|amazon|pe|par|on|in|search|open|kholo|dhundho|dhoondo|find|dikhao|karo|for|please|mayra)\b/gi, " ")
            .replace(/\s+/g, " ")
            .trim() || "laptop";
          const url = isFk
            ? `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`
            : `https://www.amazon.in/s?k=${encodeURIComponent(q)}`;
          const a = document.createElement("a");
          a.href = url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
            {
              id: `msg-${Date.now() + 1}-a`,
              role: "assistant",
              content: `Opening ${isFk ? "Flipkart" : "Amazon"} search for **${q}**.`,
              timestamp: nowIso,
              actions: [{ type: "open_app", title: `${isFk ? "Flipkart" : "Amazon"}: ${q}`, subtitle: url, url }],
            },
          ]);
          pushEvent(`Opened ${isFk ? "Flipkart" : "Amazon"}: ${q}`);
          return;
        }

        if (directSiteMatch) {
          const siteKey = directSiteMatch[1].toLowerCase();
          const siteMap: Record<string, string> = {
            youtube: "https://www.youtube.com",
            github: "https://github.com",
            gmail: "https://mail.google.com",
            google: "https://www.google.com",
            spotify: "https://open.spotify.com",
            whatsapp: "https://web.whatsapp.com",
            "whatsapp web": "https://web.whatsapp.com",
            drive: "https://drive.google.com",
            "google drive": "https://drive.google.com",
            maps: "https://maps.google.com",
            "google maps": "https://maps.google.com",
            flipkart: "https://www.flipkart.com",
            amazon: "https://www.amazon.in",
          };
          const targetUrl = siteMap[siteKey];
          if (targetUrl) {
            const a = document.createElement("a");
            a.href = targetUrl;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            document.body.appendChild(a);
            a.click();
            a.remove();
            setMessages((prev) => [
              ...prev,
              { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
              {
                id: `msg-${Date.now() + 1}-a`,
                role: "assistant",
                content: `Opening **${directSiteMatch[1]}** in your browser.`,
                timestamp: nowIso,
                actions: [{ type: "open_app", title: `Open ${directSiteMatch[1]}`, subtitle: targetUrl, url: targetUrl }],
              },
            ]);
            pushEvent(`Opened ${directSiteMatch[1]}`);
            return;
          }
        }
      }

      // 10 Instant Hands-Free Zero-Click Automations (no LLM latency or quota cost)
      const handsFree = parseHandsFreeCommand(prompt);
      if (handsFree) {
        if (!overrideText) setInputText("");
        const nowIso = new Date().toISOString();
        const pushInstantReply = (reply: string, traceTool: string, detail: string) => {
          setMessages((prev) => [
            ...prev,
            { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
            {
              id: `msg-${Date.now() + 1}-a`,
              role: "assistant",
              content: reply,
              timestamp: nowIso,
              agentTrace: [{ step: 0, tool: traceTool, status: "verified", detail }],
            },
          ]);
        };

        switch (handsFree.id) {
          case "morning_routine": {
            playFridayChime("activate");
            const indiaTime = new Intl.DateTimeFormat("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Kolkata",
            }).format(new Date());
            const japanTime = new Intl.DateTimeFormat("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Tokyo",
            }).format(new Date());
            setActivePage("dashboard");
            pushInstantReply(
              `Good morning! India time: **${indiaTime}** | Japan time: **${japanTime}**. Dashboard summary ready hai.`,
              "MAYRA -> HANA",
              "Morning routine briefing activated"
            );
            pushEvent("Morning Routine Mode activated");
            logActivity("automation", "Morning Routine Mode", `IN ${indiaTime} / JP ${japanTime}`, "ok", "dashboard");
            return;
          }
          case "focus_mode": {
            playFridayChime("activate");
            setNotificationsPrefs((prev) => ({ ...prev, quietHoursEnabled: true }));
            setActivePage("chat");
            pushInstantReply(
              "Focus / Deep Work Mode **ON**. Clean Chat view open kar diya hai aur quiet notifications enable kar diye hain.",
              "MAYRA -> TITAN",
              "Enabled focus view & quiet notifications"
            );
            pushEvent("Focus Mode enabled");
            logActivity("automation", "Focus Mode enabled", "Quiet notifications on", "ok", "chat");
            return;
          }
          case "night_mode": {
            playFridayChime("standby");
            const obsidianDef = THEME_DEFINITIONS["obsidian-luxe"];
            setStudio((prev) => ({
              ...prev,
              theme: "obsidian-luxe",
              isLight: false,
              customAccent: "",
              customGradientEnd: "",
              coverImage: prev.coverImage.startsWith("data:") ? prev.coverImage : obsidianDef.defaultCover,
            }));
            setNotificationsPrefs((prev) => ({
              ...prev,
              quietHoursEnabled: true,
              notificationVolume: 0.4,
            }));
            pushInstantReply(
              "Night Wind-Down Mode **ON**. Dark Obsidian theme set kar diya, quiet hours on kar diye, aur alert volume halka kar diya. Oyasumi!",
              "MAYRA -> HANA",
              "Applied dark theme & quiet night profile"
            );
            pushEvent("Night Mode activated");
            logActivity("automation", "Night Mode activated", "Dark theme + quiet hours", "ok", "chat");
            return;
          }
          case "lock_screen": {
            const res = await desktopBridge.lockScreen();
            if (res.ok) {
              pushInstantReply(
                "Desktop screen lock kar di gayi hai.",
                "MAYRA -> SENTINEL",
                "Locked desktop via local Desktop Helper"
              );
              pushEvent("Desktop locked hands-free");
            } else {
              pushInstantReply(
                `Screen lock nahi ho paya: ${res.error || "Local Desktop Helper offline (127.0.0.1:8765)."}`,
                "MAYRA -> SENTINEL",
                "Lock screen helper unavailable"
              );
            }
            return;
          }
          case "mute_audio": {
            setVoiceSpeakerMuted(true);
            stopSpeaking();
            const sysRes = await desktopBridge.call("/volume", { action: "mute" }, { skipConfirm: true });
            pushInstantReply(
              sysRes.ok
                ? "MAYRA speaker aur PC system audio dono **mute** kar diye hain."
                : "MAYRA voice speaker **mute** kar diya hai (system audio ke liye local Desktop Helper chahiye).",
              "MAYRA -> TITAN",
              sysRes.ok ? "Muted speaker & system audio" : "Muted MAYRA speaker"
            );
            pushEvent("Audio muted hands-free");
            return;
          }
          case "unmute_audio": {
            setVoiceSpeakerMuted(false);
            const sysRes = await desktopBridge.call("/volume", { action: "unmute" }, { skipConfirm: true });
            pushInstantReply(
              sysRes.ok
                ? "MAYRA speaker aur PC system audio dono **unmute** kar diye hain."
                : "MAYRA voice speaker **unmute** kar diya hai.",
              "MAYRA -> TITAN",
              sysRes.ok ? "Unmuted speaker & system audio" : "Unmuted MAYRA speaker"
            );
            pushEvent("Audio unmuted hands-free");
            return;
          }
          case "capture_screen": {
            const res = await desktopBridge.captureScreenContext(true);
            if (res.ok && res.data) {
              setScreenContextCapture(res.data);
              setScreenContextOpen(true);
              pushInstantReply(
                `Screen capture ho gaya${res.data.active_window_title ? ` (${res.data.active_window_title})` : ""}. Context modal open kar diya hai.`,
                "MAYRA -> TITAN",
                "Captured screen via Desktop Helper"
              );
              pushEvent("Screen captured hands-free");
            } else {
              pushInstantReply(
                "Local Desktop Helper offline hai — browser screen picker open kar raha hoon.",
                "MAYRA -> TITAN",
                "Fallback to browser getDisplayMedia capture"
              );
              void handleCaptureScreenVision();
            }
            return;
          }
          case "media_control": {
            const actionLabel =
              handsFree.action === "next" ? "Next track" : handsFree.action === "prev" ? "Previous track" : "Play/Pause";
            const res = await desktopBridge.call(
              "/media",
              { action: handsFree.action },
              { skipConfirm: true }
            );
            if (res.ok) {
              pushInstantReply(
                `Media command executed: **${actionLabel}**.`,
                "MAYRA -> TITAN",
                `Sent /media action=${handsFree.action}`
              );
              pushEvent(`Media: ${actionLabel}`);
            } else {
              pushInstantReply(
                `Media control failed: ${res.error || "Local Desktop Helper offline (127.0.0.1:8765)."}`,
                "MAYRA -> TITAN",
                "Media helper unavailable"
              );
            }
            return;
          }
          case "quick_note": {
            const noteText = handsFree.note;
            setMemories((prev) => [
              {
                id: `mem-${Date.now()}`,
                key: noteText.slice(0, 32),
                text: noteText,
                category: "Personal",
                source: "manual",
                createdAt: new Date().toISOString().slice(0, 10),
              },
              ...prev,
            ]);
            pushInstantReply(
              `Memory Vault mein save kar liya: **"${noteText}"**`,
              "MAYRA -> VAULT",
              "Saved quick note to Memory Vault"
            );
            pushEvent("Quick note saved to Memory");
            logActivity("automation", "Quick note saved", noteText.slice(0, 80), "ok", "memory");
            return;
          }
          case "theme_switch": {
            const targetTheme: ThemeId = handsFree.target === "light" ? "sakura" : "obsidian-luxe";
            const def = THEME_DEFINITIONS[targetTheme];
            setStudio((prev) => ({
              ...prev,
              theme: targetTheme,
              isLight: handsFree.target === "light",
              customAccent: "",
              customGradientEnd: "",
              coverImage: prev.coverImage.startsWith("data:") ? prev.coverImage : def.defaultCover,
            }));
            pushInstantReply(
              `Theme badal kar **${def.name}** (${handsFree.target}) kar diya hai.`,
              "MAYRA -> TITAN",
              `Switched theme to ${targetTheme}`
            );
            pushEvent(`Switched theme to ${def.name}`);
            return;
          }
          case "privacy_panic": {
            stopSpeaking();
            setVoiceSpeakerMuted(true);
            setVoiceMuted(true);
            endVoiceCallRef.current();
            playFridayChime("standby");
            pushInstantReply(
              "Privacy / Stealth Mode **ON**. Speech stop kar di, mic & speaker mute hain, aur Voice Mode band kar diya.",
              "MAYRA -> SENTINEL",
              "Emergency privacy mute & standby activated"
            );
            pushEvent("Privacy Panic Mode activated");
            logActivity("system", "Privacy Panic Mode", "Mic, speaker & voice stopped", "ok", "chat");
            return;
          }
        }
      }

      // Instant Desktop Restart / Power Off command (requires explicit confirmation via button or voice)
      if (pendingPowerActionRef.current && /^(?:cancel|nahi|no|stop|ruko|mat karo)$/i.test(prompt)) {
        pendingPowerActionRef.current = null;
        if (!overrideText) setInputText("");
        const nowIso = new Date().toISOString();
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
          {
            id: `msg-${Date.now() + 1}-a`,
            role: "assistant",
            content: "Theek hai, desktop power action cancel kar diya.",
            timestamp: nowIso,
            agentTrace: [
              {
                step: 0,
                tool: "MAYRA -> TITAN",
                status: "verified",
                detail: "Power command cancelled by user.",
              },
            ],
          },
        ]);
        return;
      }

      if (
        pendingPowerActionRef.current &&
        /^(?:confirm|confirm\s+(?:restart|reboot|power\s*off|shutdown)|yes\s+(?:restart|reboot|power\s*off|shutdown)|haan\s+(?:restart|reboot|band)\s*(?:karo|kar\s*do)?|yes\s+do\s+it)$/i.test(
          prompt
        )
      ) {
        const powerAct = pendingPowerActionRef.current;
        pendingPowerActionRef.current = null;
        if (!overrideText) setInputText("");
        const res = await desktopBridge.systemPower(powerAct, true);
        const nowIso = new Date().toISOString();
        const replyText = res.ok
          ? `Desktop ${powerAct === "restart" ? "restart" : "power off"} command bhej diya gaya hai! (${res.data?.message || "Executing..."})`
          : `Desktop ${powerAct} failed: ${res.error || "Local Desktop Helper offline (127.0.0.1:8765)."}`;
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
          {
            id: `msg-${Date.now() + 1}-a`,
            role: "assistant",
            content: replyText,
            timestamp: nowIso,
            agentTrace: [
              {
                step: 0,
                tool: "MAYRA -> TITAN",
                status: res.ok ? "verified" : "error",
                detail: `Executed /system_power (${powerAct})`,
              },
            ],
          },
        ]);
        if (inVoiceCallRef.current) speakText(replyText);
        return;
      }

      const isRestartDesktopCmd =
        /\b(?:(?:desktop|pc|laptop|computer|system)\s*(?:ko\s*)?(?:restart|reboot)(?:\s*(?:karo|kar\s*do))?|(?:restart|reboot)\s*(?:my\s*)?(?:desktop|pc|laptop|computer|system))\b/i.test(
          prompt
        );
      const isPowerOffDesktopCmd =
        /\b(?:(?:desktop|pc|laptop|computer|system)\s*(?:ko\s*)?(?:power\s*off|shut\s*down|shutdown|band\s*karo|band\s*kar\s*do)|(?:power\s*off|shut\s*down|shutdown|turn\s*off)\s*(?:my\s*)?(?:desktop|pc|laptop|computer|system))\b/i.test(
          prompt
        );
      if ((isRestartDesktopCmd || isPowerOffDesktopCmd) && !attachedImageBase64) {
        const powerAction: "restart" | "poweroff" = isRestartDesktopCmd ? "restart" : "poweroff";
        pendingPowerActionRef.current = powerAction;
        if (!overrideText) setInputText("");
        const nowIso = new Date().toISOString();
        const label = powerAction === "restart" ? "Restart" : "Power Off";
        const replyText = `Desktop **${label}** karne se pehle confirmation zaroori hai. Niche **Confirm ${label}** button dabao ya bolo **"confirm ${powerAction === "restart" ? "restart" : "power off"}"** (cancel ke liye **"cancel"** bolo).`;
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-u`, role: "user", content: prompt, timestamp: nowIso },
          {
            id: `msg-${Date.now() + 1}-a`,
            role: "assistant",
            content: replyText,
            timestamp: nowIso,
            agentTrace: [
              {
                step: 0,
                tool: "MAYRA -> TITAN",
                status: "needs_confirmation",
                detail: `Awaiting confirmation for desktop ${powerAction}`,
              },
            ],
            actions: [
              {
                type: "desktop_action",
                title: `Confirm Desktop ${label}`,
                subtitle: `Requires local Desktop Helper (127.0.0.1:8765) · Safe confirmation gate`,
                powerAction,
                desktopEndpoint: "/system_power",
                desktopOffline: getDesktopHelperSnapshot().status !== "connected",
              },
            ],
          },
        ]);
        if (!inVoiceCallRef.current && !isCompanionWindowMode) {
          setActivePage("chat");
        }
        if (inVoiceCallRef.current || autoSpeak) {
          speakText(
            `Desktop ${label} karne se pehle confirm kar do. Button dabao ya confirm ${powerAction === "restart" ? "restart" : "power off"} bolo.`
          );
        }
        return;
      }

      // Instant offline Flipkart / Amazon product search (works even with no API key / local mode)
      const instantShopMatch =
        prompt.match(
          /\b(flipkart|amazon)\s+(?:pe|par|mein|me|on)?\s*(.+?)\s*(?:search|dhundo|dhoondo|find|dikhao|buy|karo|do)?$/i
        ) ||
        prompt.match(
          /\b(?:search|find|buy|dhundo|dhoondo|dikhao)\s+(.+?)\s+(?:on|pe|par|in|mein|me)\s+(flipkart|amazon)\b/i
        );
      if (instantShopMatch && !attachedImageBase64) {
        const isStoreFirst = /^(flipkart|amazon)$/i.test(instantShopMatch[1]);
        const store = (isStoreFirst ? instantShopMatch[1] : instantShopMatch[2]).toLowerCase();
        const rawQuery = (isStoreFirst ? instantShopMatch[2] : instantShopMatch[1])
          .replace(/\b(please|item|product|search|karo|do|dhundo|dhoondo|dikhao|kholo|open)\b/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (rawQuery.length >= 2) {
          const encoded = encodeURIComponent(rawQuery);
          const storeLabel = store === "flipkart" ? "Flipkart" : "Amazon";
          const url =
            store === "flipkart"
              ? `https://www.flipkart.com/search?q=${encoded}`
              : `https://www.amazon.in/s?k=${encoded}`;
          const link = document.createElement("a");
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          document.body.appendChild(link);
          link.click();
          link.remove();
          playFridayChime("confirm");
          const nowIso = new Date().toISOString();
          const replyText = `${storeLabel} par "${rawQuery}" search open kar diya hai!`;
          const userMsg: ChatMessage = {
            id: `msg-${Date.now()}-u`,
            role: "user",
            content: prompt,
            timestamp: nowIso,
          };
          const botMsg: ChatMessage = {
            id: `msg-${Date.now() + 1}-a`,
            role: "assistant",
            content: replyText,
            timestamp: nowIso,
            actions: [
              {
                type: "open_website",
                title: `Search "${rawQuery}" on ${storeLabel}`,
                subtitle: url,
                url,
                verified: true,
                autoLaunched: true,
              },
            ],
          };
          setMessages((prev) => [...prev, userMsg, botMsg]);
          if (!overrideText) setInputText("");
          if (!inVoiceCallRef.current && !isCompanionWindowMode) {
            setActivePage("chat");
          }
          pushEvent(`Opened ${storeLabel} search for "${rawQuery}"`);
          logActivity("command", `Searched ${storeLabel}`, rawQuery, "ok", "chat");
          return;
        }
      }

      const effectivePrompt =
        prompt ||
        (attachedImageMime === "application/pdf"
          ? `Explain and summarize this PDF document (${attachedAttachmentName || "document.pdf"}) with key takeaways.`
          : attachedAttachmentName
            ? `Analyze this attached file (${attachedAttachmentName}).`
            : "Please analyze this image.");

      if (overrideLang) {
        handleSelectLanguage(overrideLang);
      }

      if (!inVoiceCallRef.current && !isCompanionWindowMode) {
        setActivePage("chat");
      }

      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}-u`,
        role: "user",
        content: effectivePrompt,
        imagePreview: attachedImagePreview || undefined,
        attachmentName: attachedAttachmentName || undefined,
        attachmentType: attachedImageMime || undefined,
        timestamp: new Date().toISOString(),
      };

      const nextMessages = [...messages, userMsg];
      setMessages(nextMessages);
      if (!overrideText) setInputText("");

      const attachment = {
        base64: attachedImageBase64,
        mime: attachedImageMime,
        preview: attachedImagePreview,
        name: attachedAttachmentName,
      };
      setAttachedImageBase64(null);
      setAttachedImageMime(null);
      setAttachedImagePreview(null);
      setAttachedAttachmentName(null);
      logActivity("chat", "Sent prompt to MAYRA", effectivePrompt.slice(0, 100), "ok", "chat");

      await runChatRequest(effectivePrompt, nextMessages, attachment, overrideLang);
    },
    [
      inputText,
      attachedImageBase64,
      attachedImageMime,
      attachedImagePreview,
      attachedAttachmentName,
      messages,
      stopSpeaking,
      pushEvent,
      logActivity,
      runChatRequest,
      handleCaptureScreenVision,
    ]
  );

  const handleRegenerateMessage = useCallback(
    async (assistantMsgId: string) => {
      const idx = messages.findIndex((m) => m.id === assistantMsgId);
      if (idx <= 0) return;
      const prevUserIdx = messages
        .slice(0, idx)
        .reverse()
        .findIndex((m) => m.role === "user");
      if (prevUserIdx === -1) return;
      const actualUserIdx = idx - 1 - prevUserIdx;
      const targetPrompt = messages[actualUserIdx].content;
      const truncated = messages.slice(0, actualUserIdx + 1);
      setMessages(truncated);
      await runChatRequest(targetPrompt, truncated);
    },
    [messages, runChatRequest]
  );

  const handleEditMessage = useCallback(
    async (msgId: string, newContent: string, mode: "regenerate" | "branch") => {
      const idx = messages.findIndex((m) => m.id === msgId);
      if (idx === -1) return;
      const now = new Date().toISOString();
      const updatedBefore = messages.slice(0, idx + 1).map((m, i) =>
        i === idx ? { ...m, content: newContent, editedAt: now } : m
      );

      if (mode === "regenerate") {
        setMessages(updatedBefore);
        await runChatRequest(newContent, updatedBefore);
        return;
      }

      const newBranchId = `session-${Date.now()}-br`;
      const sourceSession = sessions.find((s) => s.id === activeSessionId);
      const branchSession: ChatSession = {
        id: newBranchId,
        title: `${sourceSession?.title || newContent.slice(0, 32)} (Branch)`,
        messages: updatedBefore,
        pinned: false,
        archived: false,
        folderId: sourceSession?.folderId ?? null,
        projectId: activeProjectId,
        parentConversationId: activeSessionId,
        branchedFromMessageId: msgId,
        branchLabel: "Edited Branch",
        memoryEnabled: sessionMemoryEnabled,
        includeProjectContext,
        responseMode,
        updatedAt: now,
      };
      setSessions((prev) => [branchSession, ...prev]);
      setActiveSessionId(newBranchId);
      setMessages(updatedBefore);
      saveSessionMessages(updatedBefore, newContent, newBranchId);
      await runChatRequest(newContent, updatedBefore);
    },
    [
      messages,
      sessions,
      activeSessionId,
      activeProjectId,
      sessionMemoryEnabled,
      includeProjectContext,
      responseMode,
      runChatRequest,
      saveSessionMessages,
    ]
  );

  const handleContinueMessage = useCallback(
    async (assistantMsgId: string) => {
      const idx = messages.findIndex((m) => m.id === assistantMsgId);
      if (idx === -1) return;
      const contUserMsg: ChatMessage = {
        id: `msg-${Date.now()}-cont`,
        role: "user",
        content: "Continue from where you left off cleanly without repeating previous lines.",
        timestamp: new Date().toISOString(),
      };
      const next = [...messages.slice(0, idx + 1), contUserMsg];
      setMessages(next);
      await runChatRequest(contUserMsg.content, next);
    },
    [messages, runChatRequest]
  );

  const handleBranchFromMessage = useCallback(
    (msgId: string) => {
      const idx = messages.findIndex((m) => m.id === msgId);
      if (idx === -1) return;
      const branchedMsgs = messages.slice(0, idx + 1).map((m) => ({ ...m, branchGroupId: msgId }));
      const sourceSession = sessions.find((s) => s.id === activeSessionId);
      const now = new Date().toISOString();
      const newBranchId = `session-${Date.now()}-br`;
      const branchSession: ChatSession = {
        id: newBranchId,
        title: `${sourceSession?.title || "Chat"} (Branch)`,
        messages: branchedMsgs,
        pinned: false,
        archived: false,
        folderId: sourceSession?.folderId ?? null,
        projectId: activeProjectId,
        parentConversationId: activeSessionId,
        branchedFromMessageId: msgId,
        branchLabel: "Alternate Branch",
        memoryEnabled: sessionMemoryEnabled,
        includeProjectContext,
        responseMode,
        updatedAt: now,
      };
      setSessions((prev) => [branchSession, ...prev]);
      setActiveSessionId(newBranchId);
      setMessages(branchedMsgs);
      saveSessionMessages(branchedMsgs, branchedMsgs[0]?.content || "Branch", newBranchId);
      pushEvent(`Created conversation branch: ${branchSession.title}`);
    },
    [
      messages,
      sessions,
      activeSessionId,
      activeProjectId,
      sessionMemoryEnabled,
      includeProjectContext,
      responseMode,
      saveSessionMessages,
      pushEvent,
    ]
  );

  const handleDeleteMessage = useCallback(
    (msgId: string) => {
      const next = messages.filter((m) => m.id !== msgId);
      setMessages(next);
      if (activeSessionId) {
        saveSessionMessages(next, next[0]?.content || "Conversation");
      }
    },
    [messages, activeSessionId, saveSessionMessages]
  );

  const handleSubmitFeedback = useCallback(
    (msgId: string, rating: "helpful" | "not_helpful", reason?: string, comment?: string) => {
      const fb = {
        rating,
        reason,
        comment,
        updatedAt: new Date().toISOString(),
      };
      const updated = messages.map((m) => (m.id === msgId ? { ...m, feedback: fb } : m));
      setMessages(updated);
      if (activeSessionId) {
        setSessions((prev) =>
          prev.map((s) => (s.id === activeSessionId ? { ...s, messages: updated } : s))
        );
        if ((account?.uid || user?.uid) && hasConfiguredServer()) {
          void getAuthHeaders().then((headers) =>
            fetch(
              `/api/conversations/${encodeURIComponent(activeSessionId)}/messages/${encodeURIComponent(msgId)}/feedback`,
              {
                method: "POST",
                credentials: "include",
                headers: { ...headers, "Content-Type": "application/json" },
                body: JSON.stringify({ rating, reason, comment }),
              }
            ).catch(() => {})
          );
        }
      }
      pushEvent(`Response marked ${rating === "helpful" ? "helpful" : `not helpful (${reason || "noted"})`}`);
    },
    [messages, activeSessionId, account?.uid, user?.uid, getAuthHeaders, pushEvent]
  );

  const handleStartChatInProject = useCallback((projectId: string) => {
    setActiveProjectId(projectId);
    setIncludeProjectContext(true);
    setActiveSessionId(null);
    setMessages([]);
    setActivePage("chat");
  }, []);

  const startMediaRecorderFallback = useCallback(async () => {
    if (voiceMutedRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || "");
          const base64 = dataUrl.split(",")[1];
          if (!base64) {
            if (isCompanionWindowMode) setVoicePhase("idle");
            return;
          }
          setCallStatus("Thinking...");
          if (inVoiceCallRef.current || isCompanionWindowMode) setVoicePhase("thinking");
          const dev = getMobileDeviceSettings();
          const hasDeviceKey = Boolean(dev.geminiApiKey.trim() || dev.groqApiKey.trim());
          let transcriptText = "";
          let authBlocked = false;

          if (hasConfiguredServer()) {
            try {
              const authHeaders = await getAuthHeaders();
              const res = await fetch("/api/transcribe", {
                method: "POST",
                credentials: "include",
                headers: {
                  ...authHeaders,
                  ...(dev.geminiApiKey.trim() ? { "X-Gemini-Api-Key": dev.geminiApiKey.trim() } : {}),
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  audioBase64: base64,
                  mimeType: blob.type || "audio/webm",
                  language: languageRef.current,
                }),
              });
              if (res.status === 401) authBlocked = true;
              const data = await res.json().catch(() => ({}));
              if (data.text) transcriptText = String(data.text).trim();
            } catch {
              // Fallback to device key below
            }
          }

          if (!transcriptText && hasDeviceKey) {
            try {
              const direct = await transcribeDirectAudio({
                audioBase64: base64,
                mimeType: blob.type || "audio/webm",
                geminiApiKey: dev.geminiApiKey,
                groqApiKey: dev.groqApiKey,
                language: languageRef.current,
              });
              transcriptText = direct.text;
              authBlocked = false;
            } catch {
              // Handled below
            }
          }

          if (transcriptText) {
            if (inVoiceCallRef.current) {
              setCallTranscript(`You: ${transcriptText}`);
              setVoiceTurns((prev) => [
                ...prev,
                {
                  id: `vt-u-${Date.now()}`,
                  role: "user",
                  text: transcriptText,
                  timestamp: new Date().toISOString(),
                },
              ]);
            }
            void sendMessage(transcriptText);
          } else {
            if (authBlocked && isCompanionWindowMode) {
              setCallStatus("Sign in first to use voice chat");
              setVoicePhase("idle");
            } else if (inVoiceCallRef.current && !voiceMutedRef.current) {
              setVoicePhase("listening");
              setCallStatus("Listening to you...");
            } else if (isCompanionWindowMode) {
              setVoicePhase("idle");
            }
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setIsListening(true);
      if (inVoiceCallRef.current || isCompanionWindowMode) {
        setVoicePhase("listening");
        void startMicMeter();
      }
      setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 6000);
    } catch {
      setIsListening(false);
      if (inVoiceCallRef.current || isCompanionWindowMode) setVoicePhase("idle");
      setCallStatus("Microphone permission needed");
    }
  }, [getAuthHeaders, sendMessage, startMicMeter, isCompanionWindowMode]);

  const startVoiceRecognition = useCallback(() => {
    if (inVoiceCallRef.current && voiceMutedRef.current) {
      setIsListening(false);
      setVoicePhase("idle");
      return;
    }

    const bcp47Lang =
      languageRef.current === "Hindi"
        ? "hi-IN"
        : languageRef.current === "Japanese"
          ? "ja-JP"
          : "en-US";

    if (isCapacitorAndroid()) {
      const handleRecognizedTranscript = (transcript: string) => {
        const clean = transcript.trim();
        if (!clean) return;
        setIsListening(false);
        stopMicMeter();

        if (/^(stop speaking|stop talking|band karo|ruko|chup|tomatte)$/i.test(clean)) {
          stopSpeaking();
          liveClientRef.current?.interruptPlayback();
          if (inVoiceCallRef.current && !voiceMutedRef.current) {
            setVoicePhase("listening");
            setCallStatus("Interrupted · Listening...");
            window.setTimeout(() => startVoiceRecognitionRef.current(), 180);
          }
          return;
        }

        if (inVoiceCallRef.current) {
          setCallTranscript(`You: "${clean}"`);
          setCallStatus("Thinking...");
          setVoicePhase("thinking");
          setVoiceTurns((prev) => [
            ...prev,
            {
              id: `vt-u-${Date.now()}`,
              role: "user",
              text: clean,
              timestamp: new Date().toISOString(),
            },
          ]);
        }
        void sendMessage(clean);
      };

      if (!hasNativeMicPermission()) {
        setIsListening(false);
        setCallStatus("Allow Microphone permission to talk");
        if (inVoiceCallRef.current) setVoicePhase("idle");
        void requestNativeMicPermissionAsync().then((granted) => {
          if (granted && !voiceMutedRef.current) {
            startVoiceRecognitionRef.current();
          } else if (!granted) {
            setCallStatus("Microphone permission denied in Android Settings");
          }
        });
        return;
      }

      if (hasNativeAndroidStt()) {
        let finalizedNative = false;
        const started = startNativeAndroidStt({
          langTag: bcp47Lang,
          onReady: () => {
            setIsListening(true);
            if (inVoiceCallRef.current || isCompanionWindowMode) {
              setVoicePhase("listening");
              setCallStatus("Listening to you...");
            }
          },
          onPartial: (partial) => {
            if (inVoiceCallRef.current) {
              setCallTranscript(`You: ${partial}...`);
            }
          },
          onLevel: (lvl) => {
            if (!isSpeakingRef.current) {
              updateLiveAudioLevelUi(lvl);
            }
          },
          onResult: (transcript) => {
            finalizedNative = true;
            updateLiveAudioLevelUi(0, true);
            handleRecognizedTranscript(transcript);
          },
          onPermissionResult: (granted) => {
            if (granted && !voiceMutedRef.current) {
              window.setTimeout(() => startVoiceRecognitionRef.current(), 120);
            } else if (!granted) {
              setIsListening(false);
              setVoicePhase("idle");
              setCallStatus("Microphone permission denied");
            }
          },
          onError: (code) => {
            setIsListening(false);
            updateLiveAudioLevelUi(0, true);
            if (code === "stt_unavailable" && !finalizedNative) {
              void startMediaRecorderFallback();
              return;
            }
            if (code === "permission_needed") {
              setVoicePhase("idle");
              setCallStatus("Allow Microphone permission to talk");
              return;
            }
            if (code === "network" && !finalizedNative) {
              setCallStatus("Voice service needs internet connection");
            } else if (
              inVoiceCallRef.current &&
              !finalizedNative &&
              !voiceMutedRef.current &&
              !isSpeakingRef.current &&
              !isThinkingRef.current
            ) {
              setCallStatus("Listening to you...");
            }
          },
          onEnd: () => {
            setIsListening(false);
            updateLiveAudioLevelUi(0, true);
            if (
              inVoiceCallRef.current &&
              !liveClientRef.current?.isConnected() &&
              !finalizedNative &&
              !voiceMutedRef.current &&
              !isSpeakingRef.current &&
              !isThinkingRef.current
            ) {
              window.setTimeout(() => {
                if (
                  inVoiceCallRef.current &&
                  !voiceMutedRef.current &&
                  !isSpeakingRef.current &&
                  !isThinkingRef.current
                ) {
                  startVoiceRecognitionRef.current();
                }
              }, 360);
            }
          },
        });
        if (started) {
          setIsListening(true);
          if (inVoiceCallRef.current || isCompanionWindowMode) {
            setVoicePhase("listening");
            setCallStatus("Listening to you...");
          }
          return;
        }
      }
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (isElectronCompanion() || !SpeechRec) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    } catch {}

    let finalizedThisRun = false;
    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = Boolean(inVoiceCallRef.current);
    rec.lang = bcp47Lang;

    rec.onresult = (event) => {
      const results = event.results;
      if (!results || results.length === 0) return;
      let combined = "";
      let hasFinal = false;
      for (let i = 0; i < results.length; i++) {
        const row = results[i];
        combined += row?.[0]?.transcript || "";
        if (row?.isFinal) hasFinal = true;
      }
      const transcript = combined.trim();
      if (!transcript) return;

      const brainCfg = loadMayraBrainConfig();
      if (
        brainCfg.humanVoiceOnly &&
        isLikelyPhantomNoiseTranscript(transcript, {
          lastAssistantText: brainCfg.ignoreEchoWhileSpeaking ? lastSpokenReplyRef.current : undefined,
        })
      ) {
        if (inVoiceCallRef.current && !hasFinal) return;
        finalizedThisRun = false;
        if (inVoiceCallRef.current && !voiceMutedRef.current) {
          setCallStatus("Ignored background noise · Listening...");
        }
        return;
      }

      if (inVoiceCallRef.current && !hasFinal) {
        setCallTranscript(`You: ${transcript}...`);
        return;
      }

      finalizedThisRun = true;
      setIsListening(false);
      stopMicMeter();

      if (/^(stop speaking|stop talking|band karo|ruko|chup|tomatte)$/i.test(transcript)) {
        stopSpeaking();
        liveClientRef.current?.interruptPlayback();
        if (inVoiceCallRef.current && !voiceMutedRef.current) {
          setVoicePhase("listening");
          setCallStatus("Interrupted · Listening...");
          window.setTimeout(() => startVoiceRecognitionRef.current(), 180);
        }
        return;
      }

      if (inVoiceCallRef.current) {
        setCallTranscript(`You: "${transcript}"`);
        setCallStatus("Thinking...");
        setVoicePhase("thinking");
        setVoiceTurns((prev) => [
          ...prev,
          {
            id: `vt-u-${Date.now()}`,
            role: "user",
            text: transcript,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
      void sendMessage(transcript);
    };

    rec.onerror = (ev) => {
      setIsListening(false);
      if ((ev?.error === "network" || ev?.error === "service-not-allowed") && !finalizedThisRun) {
        void startMediaRecorderFallback();
        return;
      }
      if (inVoiceCallRef.current && !finalizedThisRun && !voiceMutedRef.current && !isSpeakingRef.current && !isThinkingRef.current) {
        setCallStatus("Listening to you...");
      }
    };

    rec.onend = () => {
      setIsListening(false);
      if (
        inVoiceCallRef.current &&
        !liveClientRef.current?.isConnected() &&
        !finalizedThisRun &&
        !voiceMutedRef.current &&
        !isSpeakingRef.current &&
        !isThinkingRef.current
      ) {
        window.setTimeout(() => {
          if (
            inVoiceCallRef.current &&
            !voiceMutedRef.current &&
            !isSpeakingRef.current &&
            !isThinkingRef.current
          ) {
            startVoiceRecognitionRef.current();
          }
        }, 350);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
      if (inVoiceCallRef.current) {
        setVoicePhase("listening");
        setCallStatus("Listening to you...");
        void startMicMeter();
      }
    } catch {
      setIsListening(false);
    }
  }, [
    sendMessage,
    startMediaRecorderFallback,
    startMicMeter,
    stopMicMeter,
    stopSpeaking,
    isCompanionWindowMode,
    updateLiveAudioLevelUi,
  ]);

  useEffect(() => {
    startVoiceRecognitionRef.current = startVoiceRecognition;
  }, [startVoiceRecognition]);

  const syncLiveTurnToChatHistory = useCallback(
    (role: "user" | "assistant", rawText: string) => {
      const clean = rawText.trim();
      if (!clean) return;
      const nowMs = Date.now();
      const prevSync = lastLiveChatSyncRef.current;
      if (prevSync && prevSync.role === role && prevSync.text === clean && nowMs - prevSync.ts < 4000) {
        return;
      }
      lastLiveChatSyncRef.current = { role, text: clean, ts: nowMs };
      liveClientRef.current?.recordContextTurn(role, clean);

      if (role === "user") {
        liveAssistantMsgIdRef.current = null;
        const userMsg: ChatMessage = {
          id: `live-u-${nowMs}`,
          role: "user",
          content: clean,
          timestamp: new Date(nowMs).toISOString(),
        };
        const updated = [...messagesRef.current, userMsg];
        setMessages(updated);
        saveSessionMessages(updated, clean);
        return;
      }

      const activeAid = liveAssistantMsgIdRef.current || `live-a-${nowMs}`;
      liveAssistantMsgIdRef.current = activeAid;
      const existsIdx = messagesRef.current.findIndex((m) => m.id === activeAid);
      const updated =
        existsIdx >= 0
          ? messagesRef.current.map((m, i) => (i === existsIdx ? { ...m, content: clean } : m))
          : [
              ...messagesRef.current,
              {
                id: activeAid,
                role: "assistant" as const,
                content: clean,
                timestamp: new Date(nowMs).toISOString(),
              },
            ];
      setMessages(updated);
      saveSessionMessages(updated, clean);
    },
    [saveSessionMessages]
  );

  const connectGeminiLive = useCallback(
    (targetVoiceModel: VoiceModelId, targetLang: LanguageId) => {
      liveClientRef.current?.disconnect();
      liveInputAccRef.current = "";
      liveOutputAccRef.current = "";
      liveAssistantMsgIdRef.current = null;
      setCallTranscript("");
      if (!hasConfiguredServer()) {
        setVoicePhase(voiceMutedRef.current ? "idle" : "listening");
        setCallStatus("On-Device Voice Mode · Listening...");
        if (!voiceMutedRef.current) startVoiceRecognitionRef.current();
        return;
      }
      setVoiceError("");
      setVoiceSessionState("CONNECTING");
      setVoicePhase("thinking");
      setCallStatus("Connecting Gemini Live...");

      const client = new LiveVoiceClient({
        onStatusChange: (status) => setCallStatus(status),
        onSessionStateChange: (st) => {
          setVoiceSessionState(st);
          if (st === "SPEAKING") setVoicePhase("speaking");
          else if (st === "PROCESSING" || st === "CONNECTING" || st === "INITIALIZING" || st === "RECONNECTING") {
            setVoicePhase("thinking");
          } else if (st === "LISTENING") {
            setVoicePhase("listening");
          } else {
            setVoicePhase("idle");
          }
        },
        onDiagnostics: (diag) => setMicDiagnostics(diag),
        onInputTranscript: (chunk) => {
          liveInputAccRef.current = (liveInputAccRef.current + chunk).slice(-320);
          liveOutputAccRef.current = "";
          liveAssistantMsgIdRef.current = null;
          setCallTranscript(`You: ${liveInputAccRef.current}`);
          setVoicePhase("thinking");
        },
        onOutputTranscript: (chunk) => {
          const isNewAssistantTurn = !liveOutputAccRef.current && Boolean(liveInputAccRef.current);
          if (isNewAssistantTurn) {
            const userPrompt = liveInputAccRef.current.trim();
            if (userPrompt) {
              setVoiceTurns((prev) => [
                ...prev,
                {
                  id: `vt-u-${Date.now()}`,
                  role: "user",
                  text: userPrompt,
                  timestamp: new Date().toISOString(),
                },
              ]);
              syncLiveTurnToChatHistory("user", userPrompt);
            }
          }
          liveOutputAccRef.current = (liveOutputAccRef.current + chunk).slice(-600);
          lastSpokenReplyRef.current = liveOutputAccRef.current;
          setCallTranscript(
            liveInputAccRef.current
              ? `You: ${liveInputAccRef.current}\n${profile.aiName}: ${liveOutputAccRef.current}`
              : `${profile.aiName}: ${liveOutputAccRef.current}`
          );
          syncLiveTurnToChatHistory("assistant", liveOutputAccRef.current);
          setVoiceTurns((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === "assistant" && last.id.startsWith("vt-live-a-")) {
              return prev.map((t, idx) =>
                idx === prev.length - 1 ? { ...t, text: liveOutputAccRef.current } : t
              );
            }
            return [
              ...prev,
              {
                id: `vt-live-a-${Date.now()}`,
                role: "assistant",
                text: liveOutputAccRef.current,
                timestamp: new Date().toISOString(),
              },
            ];
          });
        },
        onAudioLevel: (lvl) => updateLiveAudioLevelUi(lvl),
        onSpeakingChange: (speaking) => {
          setIsSpeaking(speaking);
          if (inVoiceCallRef.current) {
            setVoicePhase(speaking ? "speaking" : voiceMutedRef.current ? "idle" : "listening");
          }
        },
        onListeningChange: (listening) => {
          setIsListening(listening);
          if (inVoiceCallRef.current && listening && !isSpeakingRef.current) {
            setVoicePhase("listening");
          }
        },
        onBargeIn: () => {
          setIsSpeaking(false);
          if (inVoiceCallRef.current) {
            setVoicePhase("interrupted");
            setCallStatus("Interrupted · Listening...");
            window.setTimeout(() => {
              if (inVoiceCallRef.current && !isSpeakingRef.current && !voiceMutedRef.current) {
                setVoicePhase("listening");
              }
            }, 320);
          }
        },
        onToolCalls: async (calls) => {
          const responses = [];
          for (const call of calls) {
            setCallStatus(`Running task: ${call.name}...`);
            const out = await executePluginToolCall(call.name, call.args || {});
            const summaryLine = out.summary || `${call.name} completed`;
            setVoiceTurns((prev) => [
              ...prev,
              {
                id: `vt-tool-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                role: "assistant",
                text: `[Task: ${call.name}] ${summaryLine}`,
                timestamp: new Date().toISOString(),
              },
            ]);
            responses.push({
              id: call.id,
              name: call.name,
              response: out.toolResponse || { ok: true },
            });
          }
          setCallStatus(voiceMutedRef.current ? "Microphone muted" : "Listening to you...");
          return responses;
        },
        onError: (err, fatal) => {
          setVoiceError(err);
          if (fatal) {
            liveClientRef.current?.disconnect();
            liveClientRef.current = null;
            if (inVoiceCallRef.current && !voiceMutedRef.current) {
              setCallStatus("Live unavailable — Browser Mic Listening...");
              setVoiceSessionState("LISTENING");
              setVoicePhase("listening");
              window.setTimeout(() => {
                if (inVoiceCallRef.current && !voiceMutedRef.current) {
                  startVoiceRecognitionRef.current();
                }
              }, 120);
            } else {
              setVoiceSessionState("ERROR");
              setVoicePhase("idle");
              setCallStatus("Voice error — check microphone or API key");
            }
          }
        },
        onClose: (reason) => {
          if (inVoiceCallRef.current) {
            liveClientRef.current = null;
            setIsSpeaking(false);
            setVoiceError(reason || "Live connection closed — switched to fallback listening.");
            setCallStatus("Fallback Voice Mode · Listening...");
            setVoiceSessionState(voiceMutedRef.current ? "MUTED" : "LISTENING");
            setVoicePhase(voiceMutedRef.current ? "idle" : "listening");
            if (!voiceMutedRef.current) startVoiceRecognitionRef.current();
          }
        },
      });

      liveClientRef.current = client;
      void client.connect({
        voiceModel: targetVoiceModel,
        language: targetLang,
        userName: profile.name,
        aiName: profile.aiName,
        personality: profile.personality,
        outputVolume: voiceSpeakerMutedRef.current ? 0 : voiceVolumeRef.current,
        micDeviceId: selectedMicDeviceId || undefined,
        gfEnabled: !(hauntedModeRef.current || targetVoiceModel === "bhoot_hunter") && gfMode.enabled,
        gfStyle: gfMode.speakingStyle,
        gfAffection: gfMode.affectionLevel,
        activeClientTools: getSerializedPluginAiTools(),
        enabledDesktopTools: getEnabledDesktopToolNames(),
        brainPrompt: buildBrainSystemPrompt(),
        geminiApiKey: getMobileDeviceSettings().geminiApiKey.trim() || undefined,
        hauntedMode: hauntedModeRef.current || targetVoiceModel === "bhoot_hunter",
      });
    },
    [
      profile.name,
      profile.aiName,
      profile.personality,
      gfMode.enabled,
      gfMode.speakingStyle,
      gfMode.affectionLevel,
      pushEvent,
      syncLiveTurnToChatHistory,
      updateLiveAudioLevelUi,
    ]
  );

  useEffect(() => {
    connectGeminiLiveRef.current = connectGeminiLive;
  }, [connectGeminiLive]);

  const pushInboxNotification = useCallback(
    (
      title: string,
      message: string,
      category: NotificationInboxItem["category"] = "system",
      priority: NotificationInboxItem["priority"] = "normal",
      targetPage?: PageId
    ) => {
      const entry: NotificationInboxItem = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        message,
        category,
        priority,
        read: false,
        createdAt: new Date().toISOString(),
        targetPage,
      };
      setNotificationInbox((prev) => [entry, ...prev].slice(0, 80));
    },
    []
  );

  const deliverNotificationItem = useCallback(
    (item: SpokenNotificationItem, shouldSpeakNow: boolean, bypassMute = false) => {
      pushEvent(`Alert (${item.category}): ${item.title}${item.dueLabel ? ` · ${item.dueLabel}` : ""}`);
      const mappedCategory: NotificationInboxItem["category"] =
        item.category === "task" ||
        item.category === "routine" ||
        item.category === "project" ||
        item.category === "custom"
          ? item.category
          : "system";
      pushInboxNotification(
        item.title,
        item.detail || item.spokenText,
        mappedCategory,
        item.priority === "urgent" ? "urgent" : "normal",
        item.category === "project" ? "projects" : "myday"
      );
      // Suppress browser/OS side popups while active in Voice Mode (errors stay inline inside the UI)
      const suppressPopupDuringVoice = inVoiceCallRef.current && item.priority !== "urgent";
      if (!suppressPopupDuringVoice && item.desktopPush && notificationsPrefs.desktopEnabled && "Notification" in window) {
        if (Notification.permission === "granted") {
          try {
            new Notification(`${profile.aiName}: ${item.title}`, {
              body: item.detail || item.spokenText,
            });
          } catch {}
        } else if (Notification.permission === "default") {
          void Notification.requestPermission().then((perm) => {
            if (perm === "granted") {
              try {
                new Notification(`${profile.aiName}: ${item.title}`, {
                  body: item.detail || item.spokenText,
                });
              } catch {}
            }
          });
        }
      }
      if (!suppressPopupDuringVoice && item.desktopPush && !isCapacitorNative() && isDesktopBridgeUsable()) {
        void desktopBridge.call(
          "/notify",
          { title: `${profile.aiName}: ${item.title}`, message: item.detail || item.spokenText },
          { skipConfirm: true, silent: true }
        );
      }
      if (shouldSpeakNow) {
        void speakText(item.spokenText, undefined, {
          volume: notificationsPrefs.notificationVolume ?? 0.9,
          speed: notificationsPrefs.notificationSpeed ?? 1.12,
          bypassMute,
        });
      }
    },
    [
      notificationsPrefs.desktopEnabled,
      notificationsPrefs.notificationVolume,
      notificationsPrefs.notificationSpeed,
      profile.aiName,
      pushEvent,
      pushInboxNotification,
      speakText,
    ]
  );

  const fireCustomNotificationAlert = useCallback(
    (al: CustomNotificationAlert) => {
      const item = buildCustomAlertNotificationItem(al, profile.name);
      const policy = evaluateSpokenAlertPolicy({
        prefs: notificationsPrefs,
        item,
        now: new Date(),
        inVoiceCall: inVoiceCallRef.current,
        isSpeaking: isSpeakingRef.current,
        isSpeakerMuted: voiceSpeakerMutedRef.current,
      });
      if (policy === "queue_until_call_ends") {
        if (!pendingSpokenQueueRef.current.some((q) => q.dedupeKey === item.dedupeKey)) {
          pendingSpokenQueueRef.current = [...pendingSpokenQueueRef.current.slice(-7), item];
        }
        deliverNotificationItem(item, false);
        return;
      }
      deliverNotificationItem(item, policy === "speak_now");
    },
    [notificationsPrefs, profile.name, deliverNotificationItem]
  );

  const handleTestSpokenNotification = useCallback(() => {
    const sampleItem: SpokenNotificationItem = {
      dedupeKey: `sample-notif-${Date.now()}`,
      category: "task",
      priority: "urgent",
      title: "Sample Task Reminder",
      detail: "Finish MAYRA desktop check",
      dueLabel: "now",
      spokenText: `${profile.name}, reminder hai: Finish MAYRA desktop check is due now.`,
      desktopPush: true,
      soundAllowed: true,
    };
    deliverNotificationItem(sampleItem, true, true);
  }, [profile.name, deliverNotificationItem]);

  // Startup Welcome Voice: speaks ONCE smoothly with autoplay-unlock retry on first gesture
  useEffect(() => {
    if (authLoading || isCompanionWindowMode) return;
    if (hasSpokenStartupRef.current) return;
    if (typeof window !== "undefined" && window.sessionStorage.getItem("mayra_startup_spoken_v1") === "1") {
      hasSpokenStartupRef.current = true;
      return;
    }
    if (
      !voicePersonality.startupVoiceEnabled ||
      voicePersonality.quietMode ||
      voiceSpeakerMutedRef.current ||
      voiceVolumeRef.current <= 0.01
    ) {
      return;
    }
    if (
      notificationsPrefs.quietHoursEnabled &&
      isWithinQuietHours(
        new Date(),
        notificationsPrefs.quietStartHHMM || "23:00",
        notificationsPrefs.quietEndHHMM || "07:00"
      )
    ) {
      return;
    }

    let cancelled = false;
    let cleanupGesture: (() => void) | null = null;

    const triggerGreeting = () => {
      if (cancelled || hasSpokenStartupRef.current) return;
      if (inVoiceCallRef.current || isSpeakingRef.current) return;
      hasSpokenStartupRef.current = true;
      try {
        window.sessionStorage.setItem("mayra_startup_spoken_v1", "1");
      } catch {}
      const isHaunted = hauntedModeRef.current;
      const bootLine = isHaunted ? HAUNTED_BOOT_GREETING : DEFAULT_BOOT_GREETING;
      pushEvent(`Startup Voice: ${bootLine}`);
      void speakText(bootLine, undefined, {
        language: isHaunted ? "Hindi" : "English",
        speed: isHaunted ? 0.87 : Math.max(voiceSpeed, 1.0),
        pitch: isHaunted ? 0.44 : undefined,
      });
    };

    const userAct = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    const canAutoplayNow = Boolean(userAct?.hasBeenActive);
    const timer = window.setTimeout(() => {
      if (canAutoplayNow) {
        triggerGreeting();
      } else {
        // Wait cleanly for first click/tap/key so browser autoplay never silences MAYRA's greeting
        const onFirstGesture = () => {
          cleanupGesture?.();
          cleanupGesture = null;
          window.setTimeout(triggerGreeting, 80);
        };
        window.addEventListener("pointerdown", onFirstGesture, { once: true, passive: true });
        window.addEventListener("keydown", onFirstGesture, { once: true, passive: true });
        cleanupGesture = () => {
          window.removeEventListener("pointerdown", onFirstGesture);
          window.removeEventListener("keydown", onFirstGesture);
        };
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cleanupGesture?.();
    };
  }, [
    authLoading,
    isCompanionWindowMode,
    voicePersonality.startupVoiceEnabled,
    voicePersonality.sentences,
    voicePersonality.recentSpokenIds,
    notificationsPrefs.quietHoursEnabled,
    notificationsPrefs.quietStartHHMM,
    notificationsPrefs.quietEndHHMM,
    profile.name,
    voiceSpeed,
    speakText,
    pushEvent,
  ]);

  // Honest Sleep/Closed Gap Check (runs once on mount)
  useEffect(() => {
    try {
      const rawPrev = localStorage.getItem("mayra_last_notif_tick_ms");
      const prevMs = rawPrev ? Number(rawPrev) : null;
      const nowMs = Date.now();
      const gap = detectSleepOrClosedGap(prevMs && Number.isFinite(prevMs) ? prevMs : null, nowMs);
      if (gap.wasAsleepOrClosed) {
        pushEvent(
          `Resumed after ${gap.gapMinutes}m offline/sleep — checking upcoming tasks & routines (past alerts were not spoken).`
        );
      }
      localStorage.setItem("mayra_last_notif_tick_ms", String(nowMs));
    } catch {}
  }, [pushEvent]);

  // Flush queued non-urgent spoken notifications after live voice call / active speech finishes
  useEffect(() => {
    if (inVoiceCall || isSpeaking || voiceSpeakerMuted || pendingSpokenQueueRef.current.length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (inVoiceCallRef.current || isSpeakingRef.current || voiceSpeakerMutedRef.current) return;
      const queue = pendingSpokenQueueRef.current.splice(0, 5);
      if (queue.length === 0) return;
      const combined =
        queue.length === 1
          ? queue[0].spokenText
          : `${profile.name}, you had ${queue.length} queued alerts: ${queue.map((q) => q.title).join(", ")}.`;
      void speakText(combined, undefined, {
        volume: notificationsPrefs.notificationVolume ?? 0.9,
        speed: notificationsPrefs.notificationSpeed ?? 1.12,
      });
    }, 750);
    return () => window.clearTimeout(timer);
  }, [
    inVoiceCall,
    isSpeaking,
    voiceSpeakerMuted,
    profile.name,
    notificationsPrefs.notificationVolume,
    notificationsPrefs.notificationSpeed,
    speakText,
  ]);

  // Smart Spoken Notification & Task/Routine/Project/Custom Alert Scheduler (runs every 20s)
  useEffect(() => {
    const checkAllNotifications = () => {
      const now = new Date();
      try {
        localStorage.setItem("mayra_last_notif_tick_ms", String(now.getTime()));
      } catch {}

      const { dueItems, onceAlertsToDisable, updatedIntervalTs } = collectDueNotificationItems({
        now,
        userName: profile.name,
        prefs: notificationsPrefs,
        routines: myLife.routines,
        agendaEvents: productivity.agendaEvents,
        localTasks,
        projects,
        alreadyFiredKeys: firedRemindersRef.current,
        intervalLastTs: customIntervalLastTsRef.current,
      });
      customIntervalLastTsRef.current = updatedIntervalTs;

      if (onceAlertsToDisable.length > 0) {
        const disableSet = new Set(onceAlertsToDisable);
        setNotificationsPrefs((prev) => ({
          ...prev,
          customAlerts: (prev.customAlerts || []).map((al) =>
            disableSet.has(al.id) ? { ...al, enabled: false } : al
          ),
        }));
      }

      for (const item of dueItems) {
        firedRemindersRef.current.add(item.dedupeKey);
        const policy = evaluateSpokenAlertPolicy({
          prefs: notificationsPrefs,
          item,
          now,
          inVoiceCall: inVoiceCallRef.current,
          isSpeaking: isSpeakingRef.current,
          isSpeakerMuted: voiceSpeakerMutedRef.current,
        });
        if (policy === "queue_until_call_ends") {
          if (!pendingSpokenQueueRef.current.some((q) => q.dedupeKey === item.dedupeKey)) {
            pendingSpokenQueueRef.current = [...pendingSpokenQueueRef.current.slice(-7), item];
          }
          deliverNotificationItem(item, false);
        } else {
          deliverNotificationItem(item, policy === "speak_now");
        }
      }
    };

    checkAllNotifications();
    const id = window.setInterval(checkAllNotifications, 20000);
    return () => window.clearInterval(id);
  }, [
    myLife.routines,
    productivity.agendaEvents,
    localTasks,
    projects,
    profile.name,
    notificationsPrefs,
    deliverNotificationItem,
  ]);

  // Continuous Voice Fallback Barge-In Watcher: detects speech while fallback TTS is speaking
  useEffect(() => {
    if (
      !inVoiceCall ||
      !isSpeaking ||
      voiceMuted ||
      isCapacitorNative() ||
      liveClientRef.current?.isConnected() ||
      loadMayraBrainConfig().ignoreEchoWhileSpeaking
    ) {
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    let active = true;
    const bargeRec = new SpeechRec();
    bargeRec.continuous = true;
    bargeRec.interimResults = true;
    bargeRec.lang =
      languageRef.current === "Hindi"
        ? "hi-IN"
        : languageRef.current === "Japanese"
          ? "ja-JP"
          : "en-IN";

    bargeRec.onresult = (ev) => {
      if (!active || !inVoiceCallRef.current || !isSpeakingRef.current) return;
      const results = ev.results;
      if (!results || results.length === 0) return;
      let txt = "";
      let isFinal = false;
      for (let i = 0; i < results.length; i++) {
        txt += results[i]?.[0]?.transcript || "";
        if (results[i]?.isFinal) isFinal = true;
      }
      const clean = txt.trim();
      if (clean.length < 3) return;
      if (
        isLikelyPhantomNoiseTranscript(clean, {
          lastAssistantText: lastSpokenReplyRef.current,
        })
      ) {
        return;
      }
      active = false;
      try {
        bargeRec.stop();
      } catch {}
      stopSpeaking();
      setVoicePhase("interrupted");
      setCallStatus("Interrupted · Listening...");
      if (/^(stop|stop speaking|stop talking|band karo|ruko|chup|tomatte)$/i.test(clean)) {
        if (/^(stop|band karo|ruko|tomatte)$/i.test(clean)) {
          window.dispatchEvent(new CustomEvent("mayra:live-agent-stop"));
          cancelActiveDesktopTask("voice");
        }
        window.setTimeout(() => {
          if (inVoiceCallRef.current && !voiceMutedRef.current) {
            setVoicePhase("listening");
            setCallStatus("Listening to you...");
            startVoiceRecognitionRef.current();
          }
        }, 200);
        return;
      }
      if (isFinal) {
        setVoiceTurns((prev) => [
          ...prev,
          { id: `vt-u-${Date.now()}`, role: "user", text: clean, timestamp: new Date().toISOString() },
        ]);
        void sendMessage(clean);
      } else {
        window.setTimeout(() => {
          if (inVoiceCallRef.current && !voiceMutedRef.current) {
            setVoicePhase("listening");
            setCallStatus("Listening to you...");
            startVoiceRecognitionRef.current();
          }
        }, 200);
      }
    };
    bargeRec.onerror = () => {
      active = false;
    };
    try {
      bargeRec.start();
    } catch {
      active = false;
    }
    return () => {
      active = false;
      try {
        bargeRec.stop();
      } catch {}
    };
  }, [inVoiceCall, isSpeaking, voiceMuted, stopSpeaking, sendMessage]);

  // Opt-in Wake-Word ("Hey MAYRA" / "MAYRA") continuous listener — yields mic immediately when Live Voice/dictation is active
  useEffect(() => {
    if (!wakeWordEnabled || inVoiceCall || isListening) {
      try {
        wakeRecognitionRef.current?.stop();
      } catch {}
      wakeRecognitionRef.current = null;
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    let active = true;
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang =
      language === "Hindi" ? "hi-IN" : language === "Japanese" ? "ja-JP" : "en-US";

    rec.onresult = (event) => {
      const results = event.results;
      const last = results?.[results.length - 1]?.[0]?.transcript?.trim() || "";
      if (!last) return;

      if (/^(stop speaking|stop talking|chup|ruko)/i.test(last)) {
        stopSpeaking();
        return;
      }

      // Spoken Voice Mode ON / OFF commands (works even while voice mode is active for turning OFF)
      if (
        /\b(?:turn\s+off\s+voice\s+mode|voice\s+mode\s+off|awaz\s+mode\s+band|band\s+ho\s+jao|go\s+to\s+sleep|so\s+jao|standby|exit\s+voice\s+mode)\b/i.test(
          last
        )
      ) {
        if (inVoiceCallRef.current) {
          playFridayChime("standby");
          endVoiceCallRef.current();
          pushEvent("Voice Mode turned off by voice command");
        }
        return;
      }

      if (inVoiceCallRef.current || isListeningRef.current) return;

      if (
        /\b(?:turn\s+on\s+voice\s+mode|voice\s+mode\s+on|awaz\s+mode\s+(?:on|chalu)|open\s+voice\s+mode|wake\s+up\s+(?:mayra|friday))\b/i.test(
          last
        )
      ) {
        playFridayChime("activate");
        startVoiceOrbRef.current();
        pushEvent("Voice Mode activated by voice command");
        return;
      }

      // Direct hands-free hot commands work even without repeating "Hey Mayra"
      const isDirectHotCommand =
        /\b(?:next\s+(?:song|track|music|video|gaana)|agla\s+ga?na|previous\s+(?:song|track|music|video|gaana)|prev\s+song|pichla\s+ga?na|pause\s+(?:song|music|video)|resume\s+(?:song|music|video)|volume\s+(?:up|down)|awaz\s+(?:badhao|kam\s+karo)|mute\s+(?:audio|volume|sound)|unmute\s+(?:audio|volume|sound)|monsoon\s+mode|winter\s+mode|summer\s+mode|hunter\s+mode|normal\s+mode|open\s+terminal|open\s+browser)\b/i.test(
          last
        );
      if (isDirectHotCommand) {
        const directFeat = matchVoiceFeature500(last);
        if (directFeat && directFeat.kind !== "ai_prompt") {
          executePower500Ref.current(directFeat, last);
          return;
        }
        void sendMessage(last);
        return;
      }

      const wakeMatch = last.match(/^(?:hey\s+|hi\s+|ok\s+)?(?:mayra|friday)[\s,.:!?]*(.*)$/i);
      if (wakeMatch) {
        const trailing = (wakeMatch[1] || "").trim();
        if (trailing) {
          const matchedTrailing = matchVoiceFeature500(trailing);
          if (matchedTrailing && matchedTrailing.kind !== "ai_prompt") {
            executePower500Ref.current(matchedTrailing, trailing);
          } else {
            void sendMessage(trailing);
          }
        } else {
          playFridayChime("activate");
          void speakText(`Yes ${profile.name}, I am listening.`, () => {
            startVoiceRecognitionRef.current();
          });
        }
      }
    };

    rec.onerror = () => {};
    rec.onend = () => {
      if (active && wakeWordEnabled && !inVoiceCallRef.current && !isListeningRef.current) {
        setTimeout(() => {
          try {
            rec.start();
          } catch {}
        }, 500);
      }
    };

    wakeRecognitionRef.current = rec;
    try {
      rec.start();
    } catch {}

    return () => {
      active = false;
      try {
        rec.stop();
      } catch {}
      wakeRecognitionRef.current = null;
    };
  }, [wakeWordEnabled, inVoiceCall, isListening, language, profile.name, sendMessage, speakText, stopSpeaking, pushEvent]);

  // Persist clap config
  useEffect(() => {
    saveClapConfig(clapConfig);
    clapHandleRef.current?.updateConfig(clapConfig);
  }, [clapConfig]);

  // Real browser Web Audio API Clap-to-Activate / Deactivate detector — stays active during Voice Mode so clapping turns it OFF too
  const clapShouldRun = isClapModeActive(clapConfig) && !isListening;
  useEffect(() => {
    if (!clapShouldRun) {
      clapHandleRef.current?.stop();
      clapHandleRef.current = null;
      setClapLevel(0);
      setClapStatus("idle");
      setClapError(null);
      return;
    }

    let cancelled = false;
    setClapError(null);
    void startBrowserClapDetector({
      config: clapConfigRef.current,
      onLevel: (lvl) => {
        if (!cancelled) setClapLevel(lvl);
      },
      onStatus: (st) => {
        if (!cancelled) setClapStatus(st);
      },
      onError: (msg) => {
        if (!cancelled) setClapError(msg);
      },
      shouldIgnoreAudio: () => isSpeakingRef.current,
      onClapTrigger: () => {
        if (cancelled) return;
        const wasActive = inVoiceCallRef.current;
        setLastClapAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        if (clapConfigRef.current.chimeEnabled) {
          playFridayChime(wasActive ? "standby" : "activate");
        }
        if (wasActive) {
          endVoiceCallRef.current();
          pushEvent("Voice Mode deactivated by clap");
          if (clapConfigRef.current.confirmSpeech && !voicePersonality.quietMode) {
            void speakText("Standing by.");
          }
        } else {
          startVoiceOrbRef.current();
          pushEvent("Voice Mode activated by clap");
          if (clapConfigRef.current.confirmSpeech && !voicePersonality.quietMode) {
            void speakText(`Yes ${profile.name || "Sir"}, listening.`);
          }
        }
      },
    }).then((handle) => {
      if (cancelled) {
        handle?.stop();
        return;
      }
      clapHandleRef.current = handle;
      if (handle) {
        handle.updateConfig(clapConfigRef.current);
      }
    });

    return () => {
      cancelled = true;
      clapHandleRef.current?.stop();
      clapHandleRef.current = null;
      setClapLevel(0);
    };
  }, [clapShouldRun, clapRetryNonce, pushEvent, speakText, profile.name, voicePersonality.quietMode]);

  const transcribeAudioBlob = useCallback(
    async (blob: Blob, insertIntoPrompt = true) => {
      setTranscribeStatus("transcribing");
      setTranscribeError(null);
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = String(reader.result || "");
            const b64 = dataUrl.split(",")[1];
            if (!b64) reject(new Error("Empty audio recording"));
            else resolve(b64);
          };
          reader.onerror = () => reject(new Error("Failed to read audio recording"));
          reader.readAsDataURL(blob);
        });

        const cleanMime = (blob.type || "audio/webm").split(";")[0].trim() || "audio/webm";
        const dev = getMobileDeviceSettings();
        const hasDeviceKey = Boolean(dev.geminiApiKey.trim() || dev.groqApiKey.trim());

        let text = "";
        let usedModel = "gemini-3.5-transcribe";

        if (hasConfiguredServer()) {
          try {
            const authHeaders = await getAuthHeaders();
            const res = await fetch("/api/transcribe", {
              method: "POST",
              credentials: "include",
              headers: {
                ...authHeaders,
                ...(dev.geminiApiKey.trim() ? { "X-Gemini-Api-Key": dev.geminiApiKey.trim() } : {}),
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: cleanMime,
                language: languageRef.current,
              }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error) {
              throw new Error(data.error || `Transcription failed (HTTP ${res.status})`);
            }
            text = String(data.text || "").trim();
          } catch (serverErr) {
            if (!hasDeviceKey) throw serverErr;
          }
        }

        if (!text && hasDeviceKey) {
          const direct = await transcribeDirectAudio({
            audioBase64: base64,
            mimeType: cleanMime,
            geminiApiKey: dev.geminiApiKey,
            groqApiKey: dev.groqApiKey,
            language: languageRef.current,
          });
          text = direct.text;
          usedModel = direct.model;
        }

        const cleanedTranscript = text.trim();
        const isHallucination =
          /^(thank you\.?|thanks for watching\.?|please subscribe\.?|bye\.?|you\.?|\.+)$/i.test(
            cleanedTranscript
          );
        if (!cleanedTranscript || isHallucination) {
          throw new Error("No clear speech detected. Please speak a little closer to your mic.");
        }
        setLastTranscript(cleanedTranscript);
        if (insertIntoPrompt) {
          setInputText((prev) =>
            prev.trim() ? `${prev.trim()} ${cleanedTranscript}` : cleanedTranscript
          );
        }
        pushEvent(`Transcribed audio via ${usedModel}`);
        return cleanedTranscript;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Audio transcription failed.";
        setTranscribeError(msg);
        return null;
      } finally {
        setTranscribeStatus("idle");
        setTranscribeSeconds(0);
      }
    },
    [getAuthHeaders, pushEvent]
  );

  const stopTranscribeTimerAndStream = useCallback(() => {
    if (transcribeTimerRef.current !== null) {
      window.clearInterval(transcribeTimerRef.current);
      transcribeTimerRef.current = null;
    }
    if (transcribeStreamRef.current) {
      transcribeStreamRef.current.getTracks().forEach((t) => t.stop());
      transcribeStreamRef.current = null;
    }
  }, []);

  const handleToggleTranscribeMic = useCallback(async () => {
    if (transcribeStatus === "recording" && transcribeRecorderRef.current) {
      transcribeCancelledRef.current = false;
      try {
        if (transcribeRecorderRef.current.state === "recording") {
          transcribeRecorderRef.current.stop();
        }
      } catch {
        stopTranscribeTimerAndStream();
        setTranscribeStatus("idle");
      }
      return;
    }

    if (transcribeStatus === "transcribing") return;

    setTranscribeError(null);
    setLastTranscript(null);
    transcribeCancelledRef.current = false;

    try {
      if (isCapacitorAndroid() && !hasNativeMicPermission()) {
        const granted = await requestNativeMicPermissionAsync();
        if (!granted) {
          setTranscribeStatus("idle");
          setTranscribeError("Microphone permission denied in Android Settings.");
          return;
        }
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      transcribeStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      transcribeRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        stopTranscribeTimerAndStream();
        transcribeRecorderRef.current = null;
        if (transcribeCancelledRef.current) {
          setTranscribeStatus("idle");
          setTranscribeSeconds(0);
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        void transcribeAudioBlob(blob, true);
      };

      recorder.start();
      setTranscribeStatus("recording");
      setTranscribeSeconds(0);
      transcribeTimerRef.current = window.setInterval(() => {
        setTranscribeSeconds((s) => s + 1);
      }, 1000);
    } catch {
      stopTranscribeTimerAndStream();
      setTranscribeStatus("idle");
      setTranscribeError("Microphone permission denied or unavailable.");
    }
  }, [transcribeStatus, stopTranscribeTimerAndStream, transcribeAudioBlob]);

  const handleCancelTranscribeMic = useCallback(() => {
    transcribeCancelledRef.current = true;
    try {
      if (transcribeRecorderRef.current?.state === "recording") {
        transcribeRecorderRef.current.stop();
      } else {
        stopTranscribeTimerAndStream();
        setTranscribeStatus("idle");
        setTranscribeSeconds(0);
      }
    } catch {
      stopTranscribeTimerAndStream();
      setTranscribeStatus("idle");
      setTranscribeSeconds(0);
    }
  }, [stopTranscribeTimerAndStream]);

  const handleTranscribeAudioFile = useCallback(
    (file: File) => {
      void transcribeAudioBlob(file, true);
    },
    [transcribeAudioBlob]
  );

  useEffect(() => {
    return () => {
      liveClientRef.current?.disconnect();
      stopTranscribeTimerAndStream();
      stopMicMeter();
      stopOutputMeter();
    };
  }, [stopTranscribeTimerAndStream, stopMicMeter, stopOutputMeter]);

  const handleToggleMic = () => {
    if (inVoiceCallRef.current) {
      const nextMuted = !voiceMutedRef.current;
      setVoiceMuted(nextMuted);
      voiceMutedRef.current = nextMuted;

      if (liveClientRef.current) {
        liveClientRef.current.setMicEnabled(!nextMuted);
        if (nextMuted) {
          stopMicMeter();
          stopNativeAndroidStt(true);
          try {
            recognitionRef.current?.stop();
          } catch {}
          if (mediaRecorderRef.current?.state === "recording") {
            mediaRecorderRef.current.stop();
          }
          setIsListening(false);
          updateLiveAudioLevelUi(0, true);
          setVoiceSessionState("MUTED");
        } else {
          stopSpeaking();
          setIsListening(true);
          setVoiceSessionState(isSpeakingRef.current ? "SPEAKING" : "LISTENING");
        }
        setCallStatus(nextMuted ? "Microphone muted" : "Listening to you...");
        if (!isSpeakingRef.current) setVoicePhase(nextMuted ? "idle" : "listening");
        return;
      }

      if (nextMuted) {
        stopMicMeter();
        stopNativeAndroidStt(true);
        try {
          recognitionRef.current?.stop();
        } catch {}
        if (mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
        }
        setIsListening(false);
        updateLiveAudioLevelUi(0, true);
        setVoiceSessionState("MUTED");
        setCallStatus("Microphone muted");
        if (!isSpeakingRef.current) setVoicePhase("idle");
      } else {
        stopSpeaking();
        setVoiceSessionState("LISTENING");
        setCallStatus("Listening to you...");
        setVoicePhase("listening");
        startVoiceRecognition();
      }
      return;
    }

    if (isListening) {
      stopNativeAndroidStt(true);
      try {
        recognitionRef.current?.stop();
      } catch {}
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      setIsListening(false);
      updateLiveAudioLevelUi(0, true);
      return;
    }
    stopSpeaking();
    startVoiceRecognition();
  };

  const handleStartVoiceOrb = () => {
    stopSpeaking();
    stopMicMeter();
    stopNativeAndroidStt(true);
    try {
      recognitionRef.current?.stop();
    } catch {}
    if (activePage !== "voice") {
      previousPageRef.current = activePage;
    }
    setVoiceError("");
    setVoiceMuted(false);
    voiceMutedRef.current = false;
    setInVoiceCall(true);
    inVoiceCallRef.current = true;
    setVoiceSessionState("INITIALIZING");
    setActivePage("voice");
    connectGeminiLive(voiceModelRef.current, languageRef.current);
  };
  startVoiceOrbRef.current = handleStartVoiceOrb;

  const handleEndVoiceCall = (returnToPage?: PageId) => {
    setInVoiceCall(false);
    inVoiceCallRef.current = false;
    setVoiceMuted(false);
    voiceMutedRef.current = false;
    setVoicePhase("idle");
    setVoiceSessionState("ENDED");
    setVoiceError("");
    setMicDiagnostics(null);
    liveClientRef.current?.disconnect();
    liveClientRef.current = null;
    stopSpeaking();
    stopMicMeter();
    stopNativeAndroidStt(true);
    try {
      recognitionRef.current?.stop();
    } catch {}
    updateLiveAudioLevelUi(0, true);
    setIsListening(false);
    setIsSpeaking(false);
    if (returnToPage && returnToPage !== "voice") {
      setActivePage(returnToPage);
    } else if (activePage === "voice") {
      setActivePage(previousPageRef.current === "voice" ? "dashboard" : previousPageRef.current);
    }
    if (!isCapacitorAndroid()) {
      void sleepDesktopVoice("Voice session ended");
    }
  };
  endVoiceCallRef.current = handleEndVoiceCall;
  toggleMicRef.current = handleToggleMic;

  const handleSpeakFridayBriefing = useCallback(async () => {
    const now = new Date();
    const timeText = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const todayKey = now.toISOString().slice(0, 10);
    const pendingRoutines = myLife.routines.filter((r) => !r.completionDates.includes(todayKey)).length;
    const pendingTasks =
      myLife.goals.filter((g) => !g.completed).length +
      myLife.milestones.filter((m) => !m.completed).length;

    let batteryPhrase = "";
    try {
      const nav = navigator as Navigator & {
        getBattery?: () => Promise<{ level: number; charging: boolean }>;
      };
      if (nav.getBattery) {
        const bat = await nav.getBattery();
        batteryPhrase = ` Battery is at ${Math.round(bat.level * 100)} percent${bat.charging ? " and charging" : ""}.`;
      }
    } catch {}

    const netPhrase = navigator.onLine ? "Systems are online." : "You are currently offline.";
    const briefing = `Good day ${profile.name || "Sir"}. It is ${timeText}. ${netPhrase}${batteryPhrase} You have ${pendingTasks} pending goals or milestones and ${pendingRoutines} routines left for today. Ready when you are.`;
    playFridayChime("confirm");
    void speakText(briefing);
    pushEvent("Played F.R.I.D.A.Y. voice briefing");
  }, [myLife.goals, myLife.milestones, myLife.routines, profile.name, pushEvent, speakText]);

  // Phase 1: Desktop Wake Word / Hotkey / Clap activation with time-aware Hinglish greeting
  const handleActivateVoiceFromTrigger = useCallback(
    (source: string, helperGreeting?: string) => {
      const nowMs = Date.now();
      const isAutoTrigger = /clap|wake|tap|voice/i.test(source);

      // Never restart an active voice conversation or repeat greetings on wake/clap triggers
      if (inVoiceCallRef.current) {
        if (activePage !== "voice") {
          setActivePage("voice");
        }
        return;
      }

      if (isAutoTrigger && nowMs - lastVoiceTriggerAtRef.current < 8000) {
        return;
      }
      lastVoiceTriggerAtRef.current = nowMs;
      lastVoiceActivityTsRef.current = nowMs;
      stopSpeaking();
      stopMicMeter();
      stopNativeAndroidStt(true);
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      try {
        recognitionRef.current?.stop();
      } catch {}

      if (activePage !== "voice") {
        previousPageRef.current = activePage;
      }
      setVoiceError("");
      setVoiceMuted(false);
      voiceMutedRef.current = false;
      setInVoiceCall(true);
      inVoiceCallRef.current = true;
      setVoiceSessionState("INITIALIZING");
      setActivePage("voice");

      const greeting = (helperGreeting && helperGreeting.trim()) || getTimeAwareHinglishGreeting(profile.name);
      setCallTranscript(`${profile.aiName}: ${greeting}`);
      setCallStatus(`Activated (${source})`);
      setVoicePhase("speaking");
      setVoiceTurns((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === "assistant" && last.text === greeting) {
          return prev;
        }
        return [
          ...prev,
          {
            id: `vt-greet-${Date.now()}`,
            role: "assistant",
            text: greeting,
            timestamp: new Date().toISOString(),
          },
        ];
      });
      logActivity("command", `Voice Activated (${source})`, greeting, "ok", "voice");

      void speakText(
        greeting,
        () => {
          lastVoiceActivityTsRef.current = Date.now();
          if (inVoiceCallRef.current && !voiceMutedRef.current) {
            setCallStatus("Listening to you...");
            setVoicePhase("listening");
            connectGeminiLive(voiceModelRef.current, languageRef.current);
          }
        },
        {
          speed: hauntedModeRef.current ? 0.87 : Math.max(voiceSpeed, 1.04),
        }
      );
    },
    [
      activePage,
      connectGeminiLive,
      logActivity,
      profile.aiName,
      profile.name,
      speakText,
      stopMicMeter,
      stopSpeaking,
    ]
  );

  useEffect(() => {
    activatePresenceFromDesktopRef.current = handleActivateVoiceFromTrigger;
  }, [handleActivateVoiceFromTrigger]);

  // Reset 30s silence watchdog whenever real voice/AI activity happens
  useEffect(() => {
    if (
      voicePhase === "thinking" ||
      voicePhase === "speaking" ||
      liveAudioLevel > 0.08 ||
      Boolean(callTranscript)
    ) {
      lastVoiceActivityTsRef.current = Date.now();
    }
  }, [voicePhase, liveAudioLevel, callTranscript]);

  // Voice Mode Persistence: NEVER auto-cut active voice conversations unless the user explicitly enables it in MAYRA Brain Studio
  useEffect(() => {
    if (!inVoiceCall) return;
    lastVoiceActivityTsRef.current = Date.now();
    const timer = window.setInterval(() => {
      if (!inVoiceCallRef.current) return;
      if (voicePhase === "thinking" || voicePhase === "speaking") {
        lastVoiceActivityTsRef.current = Date.now();
        return;
      }
      const brainCfg = loadMayraBrainConfig();
      if (!brainCfg.voiceAutoCutEnabled || brainCfg.voiceAutoCutMinutes <= 0) {
        return;
      }
      const sleepSec = Math.max(60, Math.round(brainCfg.voiceAutoCutMinutes * 60));
      const elapsedMs = Date.now() - lastVoiceActivityTsRef.current;
      if (elapsedMs >= sleepSec * 1000) {
        logActivity(
          "command",
          "Voice Auto-Slept",
          `Returned to standby after ${brainCfg.voiceAutoCutMinutes}m of silence.`,
          "ok",
          "voice"
        );
        setCallStatus(`Auto-slept after ${brainCfg.voiceAutoCutMinutes}m silence`);
        handleEndVoiceCall();
        if (!isCapacitorAndroid()) {
          void sleepDesktopVoice(`Auto-slept after ${brainCfg.voiceAutoCutMinutes}m silence`);
        }
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [inVoiceCall, voicePhase, logActivity]);

  // Phase 1: Sync web app voice phase -> floating always-on-top mini-orb window
  useEffect(() => {
    if (isCapacitorAndroid()) return;
    const targetPhase: VoicePhase = inVoiceCall
      ? voicePhase
      : isSpeaking
        ? "speaking"
        : isThinking
          ? "thinking"
          : "idle";
    void pushDesktopVoiceState({
      phase: targetPhase,
      status_text: inVoiceCall ? callStatus : "Standby",
    });
  }, [inVoiceCall, voicePhase, callStatus, isSpeaking, isThinking]);

  const handleNavigatePage = (nextPage: PageId) => {
    if ((nextPage as string) === "studio") {
      setInitialSettingsTab("appearance");
      // Keep live voice call running in FloatingVoiceOrb while opening Settings/Studio
      setActivePage("settings");
      return;
    }
    if (nextPage === "voice") {
      // If a live voice call is already running, just return to the Voice view without restarting it
      if (inVoiceCallRef.current && liveClientRef.current?.isConnected()) {
        setActivePage("voice");
        return;
      }
      handleStartVoiceOrb();
      return;
    }
    // Keep live voice conversation active across page changes (FloatingVoiceOrb stays accessible)
    setActivePage(nextPage);
  };

  // Android Hardware Back Button Navigation with page history & double-back exit guard
  const androidBackRef = useRef({
    avatarPreview: Boolean(avatarPreview),
    screenVisionDraft: Boolean(screenVisionDraft),
    authModalOpen,
    onboardingOpen,
    mobileMenuOpen,
    activePage,
  });
  androidBackRef.current = {
    avatarPreview: Boolean(avatarPreview),
    screenVisionDraft: Boolean(screenVisionDraft),
    authModalOpen,
    onboardingOpen,
    mobileMenuOpen,
    activePage,
  };

  useEffect(() => {
    if (!isCapacitorNative()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    void CapApp.addListener("backButton", () => {
      const s = androidBackRef.current;
      if (s.avatarPreview) {
        setAvatarPreview(null);
        return;
      }
      if (s.screenVisionDraft) {
        setScreenVisionDraft(null);
        return;
      }
      if (s.authModalOpen) {
        setAuthModalOpen(false);
        return;
      }
      if (s.onboardingOpen) {
        setOnboardingOpen(false);
        return;
      }
      if (s.mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }
      if (inVoiceCallRef.current) {
        handleEndVoiceCall();
        return;
      }
      const prevPage = pageHistoryRef.current.pop();
      if (prevPage && prevPage !== s.activePage) {
        isPoppingBackRef.current = true;
        setActivePage(prevPage);
        return;
      }
      if (s.activePage !== "dashboard") {
        isPoppingBackRef.current = true;
        setActivePage("dashboard");
        return;
      }

      const now = Date.now();
      if (now - lastBackTapRef.current < 2000) {
        if (backExitTimerRef.current !== null) {
          window.clearTimeout(backExitTimerRef.current);
          backExitTimerRef.current = null;
        }
        setBackExitToast(false);
        void CapApp.exitApp();
        return;
      }

      lastBackTapRef.current = now;
      setBackExitToast(true);
      if (backExitTimerRef.current !== null) {
        window.clearTimeout(backExitTimerRef.current);
      }
      backExitTimerRef.current = window.setTimeout(() => {
        setBackExitToast(false);
        backExitTimerRef.current = null;
      }, 2000);
    }).then((h) => {
      handle = h;
    });
    return () => {
      void handle?.remove();
      if (backExitTimerRef.current !== null) {
        window.clearTimeout(backExitTimerRef.current);
        backExitTimerRef.current = null;
      }
    };
  }, []);

  const handleInterruptCall = () => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    setIsThinking(false);
    setVoiceMuted(false);
    voiceMutedRef.current = false;

    if (liveClientRef.current) {
      liveClientRef.current.interruptPlayback();
      liveClientRef.current.setMicEnabled(true);
      setCallStatus("Interrupted · Listening...");
      setVoicePhase("interrupted");
      window.setTimeout(() => {
        if (inVoiceCallRef.current && !isSpeakingRef.current && !voiceMutedRef.current) {
          setVoicePhase("listening");
        }
      }, 280);
      return;
    }
    stopSpeaking();
    setVoicePhase("interrupted");
    setCallStatus("Interrupted · Listening...");
    window.setTimeout(() => {
      if (inVoiceCallRef.current && !isSpeakingRef.current && !voiceMutedRef.current) {
        setVoicePhase("listening");
        setCallStatus("Listening to you...");
      }
    }, 260);
    startVoiceRecognition();
  };
  interruptCallRef.current = handleInterruptCall;

  const handleAttachImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev.target?.result || "");
      const [meta, b64] = dataUrl.split(",");
      const mimeMatch = meta?.match(/data:(.*?);/);
      const detectedMime = mimeMatch?.[1] || file.type || "application/octet-stream";
      if (b64) {
        setAttachedImageBase64(b64);
        setAttachedImageMime(detectedMime);
        setAttachedAttachmentName(file.name);
        setAttachedImagePreview(detectedMime.startsWith("image/") ? dataUrl : null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleDownloadZip = () => {
    const link = document.createElement("a");
    link.href = "/api/download-zip";
    link.download = "mayra-ai-project.zip";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    pushEvent("Downloaded MAYRA AI project ZIP bundle");
  };

  const handleSelectTheme = (theme: ThemeId, preferredMode?: "dark" | "light") => {
    const def = THEME_DEFINITIONS[theme];
    if (theme === "haunted") {
      if (studio.theme !== "haunted") {
        preHauntedThemeRef.current = studio.theme;
        try {
          localStorage.setItem("mayra_pre_haunted_theme_v1", studio.theme);
        } catch {}
      }
      setHauntedMode(true);
      setHauntedFlashCount((n) => n + 1);
      playHauntedActivationSting(0.35);
    } else {
      preHauntedThemeRef.current = theme;
      try {
        localStorage.setItem("mayra_pre_haunted_theme_v1", theme);
      } catch {}
      if (hauntedModeRef.current) {
        setHauntedMode(false);
        stopHauntedAmbient();
      }
    }
    setStudio((prev) => ({
      ...prev,
      theme,
      isLight: preferredMode ? preferredMode === "light" : prev.isLight,
      customAccent: "",
      customGradientEnd: "",
      coverImage:
        theme === "haunted" ||
        prev.coverImage === "/images/haunted_blood_moon.jpg" ||
        prev.coverImage === "/images/ghost_spectral_abyss.jpg"
          ? def.defaultCover
          : prev.coverImage.startsWith("data:")
            ? prev.coverImage
            : def.defaultCover,
    }));
    pushEvent(`Switched theme to ${def.name}`);
  };

  const exitHunterModeImmediately = useCallback(() => {
    stopSpeaking();
    stopAllHunterEffects();
    playbackManagerRef.current?.clearSessionVoicePin(voiceSessionIdRef.current);
    setTtsFallbackNotice(null);
    setHunterScareTrigger(0);
    setHunterWarningOpen(false);
    hauntedModeRef.current = false;
    setHauntedMode(false);
    const restoreTheme =
      preHauntedThemeRef.current && preHauntedThemeRef.current !== "haunted"
        ? preHauntedThemeRef.current
        : "obsidian-luxe";
    const def = THEME_DEFINITIONS[restoreTheme];
    setStudio((prev) => ({
      ...prev,
      theme: restoreTheme,
      customAccent: "",
      customGradientEnd: "",
      coverImage: def.defaultCover,
    }));
    pushEvent(`Hunter Mode exited immediately — restored ${def.name}.`);
  }, [pushEvent, stopSpeaking]);

  const enterHunterModeConfirmed = useCallback(() => {
    setHunterWarningOpen(false);
    hauntedModeRef.current = true;
    setHauntedMode(true);
    const currentTheme = studio.theme;
    if (currentTheme !== "haunted") {
      preHauntedThemeRef.current = currentTheme;
      try {
        localStorage.setItem("mayra_pre_haunted_theme_v1", currentTheme);
      } catch {}
    }
    const def = THEME_DEFINITIONS.haunted;
    setStudio((prev) => ({
      ...prev,
      theme: "haunted",
      customAccent: "",
      customGradientEnd: "",
      coverImage: def.defaultCover,
    }));
    setHunterVolumeLimit(hunterVolumeLimitState);
    setHunterEffectsEnabled(hunterEffectsEnabledState);
    playbackManagerRef.current?.clearSessionVoicePin(voiceSessionIdRef.current);
    if (!voiceSpeakerMuted && hunterEffectsEnabledState) {
      let autoRotate = true;
      let localMuted = false;
      try {
        const savedAuto = localStorage.getItem("mayra_hunter_autorotate_v1");
        if (savedAuto !== null) autoRotate = savedAuto === "1";
        localMuted = localStorage.getItem("mayra_hunter_local_mute_v1") === "1";
      } catch {}
      hunterCinematicEngine.start({
        volume: hunterVolumeLimitState,
        muted: localMuted,
        autoRotate,
      });
      if (!localMuted) {
        hunterCinematicEngine.unlockFromGesture();
      }
    }
    pushEvent("Hunter Mode activated (Esc exits immediately).");
    void speakText(
      "Hunter mode active hai. Andhere mein sab shaant hai. Bolo kya sunna chahte ho.",
      undefined,
      {
        language: "Hindi",
        voiceModel: "bhoot_hunter",
        volume: Math.min(0.95, Math.max(0.4, hunterVolumeLimitState + 0.3)),
        speed: 0.9,
        pitch: 0.84,
      }
    );
  }, [studio.theme, hunterVolumeLimitState, hunterEffectsEnabledState, voiceSpeakerMuted, speakText, pushEvent]);

  const handleToggleHauntedMode = useCallback(() => {
    if (!hauntedModeRef.current) {
      // ALWAYS show warning dialog BEFORE entering Hunter Mode
      setHunterWarningOpen(true);
      return;
    }
    exitHunterModeImmediately();
    void speakText("Back to normal, Sir. Everything is calm again.", undefined, {
      language: "English",
      speed: Math.max(voiceSpeed, 1.0),
    });
  }, [exitHunterModeImmediately, speakText, voiceSpeed]);

  // Execute any of the 520+ Voice-Activated Power Features with zero dead stubs
  const executePowerFeature500 = useCallback(
    (feature: PowerFeature500, userUtterance?: string) => {
      const spokenLabel = userUtterance || feature.voiceTriggers[0] || feature.title;
      const pushInstantReply = (replyText: string, speakOut?: string) => {
        const nowIso = new Date().toISOString();
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}-u`, role: "user", content: spokenLabel, timestamp: nowIso },
          { id: `msg-${Date.now() + 1}-a`, role: "assistant", content: replyText, timestamp: nowIso },
        ]);
        pushEvent(`${feature.title}: executed`);
        const toSpeak = speakOut ?? feature.speakAck ?? "";
        if (toSpeak && (autoSpeak || inVoiceCallRef.current)) {
          void speakText(toSpeak);
        }
      };

      const callHelper = async (endpoint: string, body: Record<string, unknown>, offlineHint: string) => {
        if (desktopBridgeSnap.status !== "connected") {
          pushInstantReply(
            `Linux background daemon offline hai. ${offlineHint}\n\nTerminal mein run karo: \`bash setup-linux-voice.sh\` (background \`playerctl\` + \`xdotool\` auto-start).`,
            "Linux desktop helper is offline. Run setup linux voice script once."
          );
          return;
        }
        const res = await desktopBridge.call(endpoint, body, { skipConfirm: endpoint !== "/run_shell" });
        if (res.ok) {
          pushInstantReply(`**${feature.title}** — done on Linux desktop!`, feature.speakAck || `${feature.title} done.`);
        } else {
          pushInstantReply(
            `**${feature.title}** couldn't run: ${res.error || "permission denied or tool missing"}.`,
            "Desktop command failed."
          );
        }
      };

      switch (feature.kind) {
        case "desktop_app":
          void callHelper("/open_app", { name: feature.payload }, `Opening **${feature.payload}** requires the Linux helper.`);
          return;
        case "desktop_media":
          void callHelper("/media", { action: feature.payload }, `Media control (\`${feature.payload}\`) works in background via \`playerctl\`.`);
          return;
        case "desktop_volume":
          void callHelper("/volume", { action: feature.payload }, `System volume (\`${feature.payload}\`) uses \`pactl\`.`);
          return;
        case "desktop_shell":
          void callHelper("/run_shell", { command: feature.payload, confirmed: true }, `Shell command: \`${feature.payload}\``);
          return;
        case "desktop_key":
          void callHelper("/press_key", { key: feature.payload }, `Key shortcut (\`${feature.payload}\`) uses \`xdotool\`.`);
          return;
        case "desktop_organize":
          void callHelper("/organize_dir", { path: feature.payload, dry_run: false }, `Folder cleanup (\`${feature.payload}\`) needs the Linux helper.`);
          return;
        case "youtube_play": {
          bypassPower500Ref.current = true;
          void sendMessage(`Play ${feature.payload} song on YouTube`).finally(() => {
            bypassPower500Ref.current = false;
          });
          return;
        }
        case "open_url": {
          const href = /^https?:\/\//i.test(feature.payload) ? feature.payload : `https://${feature.payload}`;
          const a = document.createElement("a");
          a.href = href;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          document.body.appendChild(a);
          a.click();
          a.remove();
          pushInstantReply(`Opened **${feature.title}** (${href})`, feature.speakAck);
          return;
        }
        case "weather_mode": {
          const modeMap: Record<string, WeatherMode> = {
            off: "clear",
            clear: "clear",
            auto: "auto",
            monsoon: "monsoon",
            winter: "winter",
            summer: "summer",
            rain: "rain",
            heavy_rain: "heavy_rain",
            cloudy: "cloudy",
            fog: "fog",
            snow: "snow",
          };
          const mappedMode = modeMap[feature.payload] || "auto";
          weather.setMode(mappedMode);
          pushInstantReply(`**${feature.title}** activated!`, feature.speakAck);
          return;
        }
        case "hunter_toggle": {
          const wantOn = feature.payload === "on";
          if (wantOn && !hauntedModeRef.current) handleToggleHauntedMode();
          else if (!wantOn && hauntedModeRef.current) handleToggleHauntedMode();
          else pushInstantReply(`Hunter Mode pehle se **${wantOn ? "ON" : "OFF"}** hai.`, feature.speakAck);
          return;
        }
        case "hunter_fx":
          playHauntedActivationSting(0.95);
          setHauntedFlashCount((n) => n + 1);
          pushInstantReply("Hunter corridor scare effect triggered!", feature.speakAck);
          return;
        case "navigate": {
          const pageMap: Record<string, PageId> = {
            agents: "agents_hub",
            maps: "map",
            docs: "docs_hub",
          };
          const targetPage = (pageMap[feature.payload] || feature.payload) as PageId;
          setActivePage(targetPage);
          pushEvent(`Opened ${feature.title}`);
          if (feature.speakAck && (autoSpeak || inVoiceCallRef.current)) {
            void speakText(feature.speakAck);
          }
          return;
        }
        case "instant_reply":
          pushInstantReply(feature.payload, feature.speakAck || feature.payload);
          return;
        case "ai_prompt":
          bypassPower500Ref.current = true;
          setActivePage("chat");
          void sendMessage(feature.payload).finally(() => {
            bypassPower500Ref.current = false;
          });
          return;
        case "voice_action": {
          const act = feature.payload;
          if (act === "voice_on") {
            playFridayChime("activate");
            startVoiceOrbRef.current();
            return;
          }
          if (act === "voice_off") {
            playFridayChime("standby");
            endVoiceCallRef.current();
            return;
          }
          if (act === "stop_speaking") {
            stopSpeaking();
            liveClientRef.current?.interruptPlayback();
            return;
          }
          if (act === "clap_on") {
            setClapConfig((prev) => ({ ...prev, enabled: true, mode: "double" }));
            pushInstantReply("Clap-to-Wake **ON** — double clap karke MAYRA jagao!", feature.speakAck);
            return;
          }
          if (act === "clap_off") {
            setClapConfig((prev) => ({ ...prev, enabled: false }));
            pushInstantReply("Clap-to-Wake **OFF** kar diya.", feature.speakAck);
            return;
          }
          if (act === "wake_on") {
            setWakeWordEnabled(true);
            pushInstantReply("Background **Wake Word + Hot Commands ON** — bina window switch kiye `next song`, `pause`, `volume up` bolo!", feature.speakAck);
            return;
          }
          if (act === "wake_off") {
            setWakeWordEnabled(false);
            pushInstantReply("Wake Word listener **OFF** kar diya.", feature.speakAck);
            return;
          }
          if (act.startsWith("voice:")) {
            const vid = act.slice(6) as VoiceModelId;
            if (VALID_VOICE_MODEL_IDS.has(vid)) {
              setVoiceModel(vid);
              pushInstantReply(`Voice switched to **${getVoiceSpec(vid).label}**!`, feature.speakAck);
            }
            return;
          }
          if (act.startsWith("lang:")) {
            const nextLang = act.slice(5) as LanguageId;
            setLanguage(nextLang);
            pushInstantReply(`Language switched to **${nextLang}**`, feature.speakAck);
            return;
          }
          if (act.startsWith("theme:")) {
            const rawTheme = act.slice(6);
            const themeMap: Record<string, ThemeId> = {
              "obsidian-luxe": "obsidian-luxe",
              hacker: "ethical-hacker",
              "neon-cyber": "sakura",
              developer: "dark-dev",
              haunted: "haunted",
            };
            handleSelectTheme(themeMap[rawTheme] || "obsidian-luxe");
            pushInstantReply(`Theme changed to **${rawTheme}**`, feature.speakAck);
            return;
          }
          if (act === "toggle_rain_audio") {
            const playing = toggleMonsoonAmbientAudio();
            pushInstantReply(
              playing ? "Monsoon rain & thunder Web Audio **ON**!" : "Monsoon ambient audio **OFF**.",
              playing ? "Rain and thunder sound on." : "Rain audio off."
            );
            return;
          }
          if (act === "new_chat") {
            handleNewChat();
            return;
          }
          if (act === "test_chime") {
            playFridayChime("activate");
            pushInstantReply("Wake chime played!", "Chime ready.");
            return;
          }
          if (act === "floating_orb") {
            if (floatingPip.isOpen()) floatingPip.closePip();
            else void floatingPip.openPip();
            pushInstantReply("Floating Voice Orb toggled!", feature.speakAck);
            return;
          }
          if (act === "say_time") {
            const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            pushInstantReply(`Abhi time **${t}** hua hai.`, `It is ${t}.`);
            return;
          }
          if (act === "say_date") {
            const d = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
            pushInstantReply(`Aaj **${d}** hai.`, `Today is ${d}.`);
            return;
          }
          if (act === "say_greeting") {
            const g = hauntedModeRef.current ? HAUNTED_BOOT_GREETING : getTimeAwareHinglishGreeting(profile.name);
            pushInstantReply(g, g);
            return;
          }
          if (act === "briefing") {
            const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const wPart = weather.live ? `${weather.live.city} mein ${weather.live.tempC}°C aur ${weather.live.label}.` : "Live weather loading.";
            const msg = `${profile.name}, abhi **${t}** hai. ${wPart} ${POWER_500_COUNT}+ voice commands & background controls ready hain!`;
            pushInstantReply(msg, msg.replace(/\*\*/g, ""));
            return;
          }
          if (act === "coin_flip") {
            const r = Math.random() < 0.5 ? "Heads" : "Tails";
            pushInstantReply(`Coin flip result: **${r}**!`, `It is ${r}.`);
            return;
          }
          if (act === "dice_roll") {
            const r = Math.floor(Math.random() * 6) + 1;
            pushInstantReply(`Dice rolled: **${r}**!`, `You rolled a ${r}.`);
            return;
          }
          if (act === "random_100") {
            const r = Math.floor(Math.random() * 100) + 1;
            pushInstantReply(`Random number: **${r}**`, `Your number is ${r}.`);
            return;
          }
          if (act === "motivate") {
            const quotes = [
              "Ek step roz chalo — consistency genius ko bhi hara deti hai.",
              "Code likho, error tod do, phir aage badho. Tumhara demo sabko hila dega!",
              "Focus on building something real today — results khud shor machayenge.",
            ];
            const q = quotes[Math.floor(Math.random() * quotes.length)];
            pushInstantReply(q, q);
            return;
          }
          if (act.startsWith("time_")) {
            const tzMap: Record<string, { label: string; tz: string }> = {
              time_tokyo: { label: "Tokyo (Japan)", tz: "Asia/Tokyo" },
              time_london: { label: "London (UK)", tz: "Europe/London" },
              time_ny: { label: "New York (USA)", tz: "America/New_York" },
              time_dubai: { label: "Dubai (UAE)", tz: "Asia/Dubai" },
              time_india: { label: "India (IST)", tz: "Asia/Kolkata" },
            };
            const target = tzMap[act] || tzMap.time_india;
            const formatted = new Date().toLocaleTimeString("en-US", { timeZone: target.tz, hour: "2-digit", minute: "2-digit" });
            pushInstantReply(`${target.label} time: **${formatted}**`, `In ${target.label} it is ${formatted}.`);
            return;
          }
          if (act === "gen_password") {
            const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-";
            const arr = new Uint32Array(20);
            crypto.getRandomValues(arr);
            const pwd = Array.from(arr, (n) => chars[n % chars.length]).join("");
            void navigator.clipboard?.writeText(pwd).catch(() => {});
            pushInstantReply(`Generated password (copied):\n\`${pwd}\``, "Strong password generated and copied.");
            return;
          }
          if (act === "gen_uuid") {
            const id = crypto.randomUUID();
            void navigator.clipboard?.writeText(id).catch(() => {});
            pushInstantReply(`Generated UUID v4 (copied):\n\`${id}\``, "UUID generated and copied.");
            return;
          }
          if (act === "status_summary") {
            const statusMsg = `MAYRA Online — **${POWER_500_COUNT}+** voice features ready · Desktop Helper: **${desktopBridgeSnap.status}** · Clap Mode: **${clapConfig.mode}** · Wake Word: **${wakeWordEnabled ? "ON" : "OFF"}** · Mode: **${hauntedModeRef.current ? "Hunter Horror" : "Normal"}**.`;
            pushInstantReply(statusMsg, `MAYRA online. Desktop helper is ${desktopBridgeSnap.status}. Over ${POWER_500_COUNT} unique voice features are ready.`);
            return;
          }
          return;
        }
      }
    },
    [
      autoSpeak,
      clapConfig.mode,
      desktopBridgeSnap.status,
      floatingPip,
      handleNewChat,
      handleSelectTheme,
      handleToggleHauntedMode,
      profile.name,
      pushEvent,
      sendMessage,
      speakText,
      stopSpeaking,
      wakeWordEnabled,
      weather,
    ]
  );

  useEffect(() => {
    executePower500Ref.current = executePowerFeature500;
  }, [executePowerFeature500]);

  // Register OS MediaSession keys (headset / media keys / background switching)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const sendMedia = (action: "next" | "previous" | "play" | "pause") => {
      if (desktopBridgeSnap.status === "connected") {
        void desktopBridge.call("/media", { action }, { skipConfirm: true, silent: true });
      }
    };
    try {
      ms.setActionHandler("nexttrack", () => sendMedia("next"));
      ms.setActionHandler("previoustrack", () => sendMedia("previous"));
      ms.setActionHandler("play", () => sendMedia("play"));
      ms.setActionHandler("pause", () => sendMedia("pause"));
    } catch {}
    return () => {
      try {
        ms.setActionHandler("nexttrack", null);
        ms.setActionHandler("previoustrack", null);
        ms.setActionHandler("play", null);
        ms.setActionHandler("pause", null);
      } catch {}
    };
  }, [desktopBridgeSnap.status]);

  // Keep Hunter Mode state strictly isolated — immediately halt all Hunter audio when OFF or muted
  useEffect(() => {
    setHunterVolumeLimit(hunterVolumeLimitState);
    setHunterEffectsEnabled(hauntedMode && hunterEffectsEnabledState);
    if (!hauntedMode || !hunterEffectsEnabledState || voiceSpeakerMuted) {
      stopAllHunterEffects();
    }
    return () => {
      if (!hauntedMode) {
        stopAllHunterEffects();
      }
    };
  }, [hauntedMode, hunterEffectsEnabledState, voiceSpeakerMuted, hunterVolumeLimitState]);

  useEffect(() => {
    setHunterFxPausedForSpeech(isSpeaking);
  }, [isSpeaking]);

  // Global Esc key instantly exits Hunter Mode and stops ALL effects immediately
  useEffect(() => {
    if (!hauntedMode) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        exitHunterModeImmediately();
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [hauntedMode, exitHunterModeImmediately]);

  // Automatic browser reload when a newer localhost build is deployed
  useEffect(() => {
    if (isCapacitorNative() || isCompanionWindowMode) return;
    let initialVersion: string | null = null;
    let reloading = false;
    let cancelled = false;

    const checkAppVersion = async () => {
      if (reloading || cancelled) return;
      try {
        const res = await fetch("/api/app-version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        const nextVer = typeof data?.version === "string" ? data.version.trim() : "";
        if (!nextVer) return;
        if (!initialVersion) {
          initialVersion = nextVer;
          return;
        }
        if (nextVer !== initialVersion && !reloading) {
          reloading = true;
          setAppUpdateBanner(true);
          pushEvent("New MAYRA update detected — reloading browser automatically...");
          window.setTimeout(() => {
            window.location.reload();
          }, 1200);
        }
      } catch {
        // Server restarting during update; next poll will reload cleanly
      }
    };

    void checkAppVersion();
    const intervalId = window.setInterval(() => {
      void checkAppVersion();
    }, 45_000);
    const onFocus = () => {
      void checkAppVersion();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
    };
  }, [isCompanionWindowMode, pushEvent]);

  const handleSelectHackerAccent = (hackerAccent: HackerAccentId) => {
    setStudio((prev) => ({ ...prev, hackerAccent }));
  };

  const handleOpenMapView = useCallback((query?: string, places?: GroundingSource[]) => {
    setMapInitialQuery(query);
    setMapInitialPlaces(places);
    setActivePage("map");
  }, []);

  // Browser <-> Electron Floating Companion Real-Time WebSocket & BroadcastChannel Bridge
  useEffect(() => {
    if (isCompanionWindowMode) return;
    if (account?.uid || user?.uid) {
      return connectCompanionSyncSocket("browser");
    }
    return undefined;
  }, [isCompanionWindowMode, account?.uid, user?.uid]);

  useEffect(() => {
    if (isCompanionWindowMode) return;
    return subscribeCompanionEvents((ev) => {
      if (ev.type === "request_voice_start") {
        if (!isListeningRef.current) {
          stopSpeaking();
          startVoiceRecognitionRef.current();
        }
      } else if (ev.type === "request_stop_speaking") {
        stopSpeaking();
        liveClientRef.current?.interruptPlayback();
      } else if (ev.type === "open_dashboard_page") {
        if (ev.settingsTab) {
          setInitialSettingsTab(ev.settingsTab as SettingsCategoryId);
        }
        setActivePage(ev.page as PageId);
      } else if (ev.type === "chat_turn") {
        setMessages((prev) => {
          const exists = prev.some(
            (m) => m.role === ev.role && m.content === ev.text && m.timestamp === ev.timestamp
          );
          if (exists) return prev;
          return [
            ...prev,
            {
              id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              role: ev.role,
              content: ev.text,
              timestamp: ev.timestamp,
            },
          ];
        });
      }
    });
  }, [isCompanionWindowMode, stopSpeaking]);

  if (isCompanionWindowMode) {
    const latestAssistantMsg = [...messages].reverse().find((m) => m.role === "assistant")?.content || "";
    return (
      <ElectronCompanionView
        phase={voicePhase}
        audioLevel={liveAudioLevel}
        isListening={isListening}
        isThinking={isThinking}
        isSpeaking={isSpeaking}
        aiName={profile.aiName}
        isAuthenticated={Boolean(account || user)}
        lastReplyText={latestAssistantMsg}
        statusMessage={callStatus}
        onStartVoiceListen={handleToggleMic}
        onStopSpeaking={() => {
          stopSpeaking();
          liveClientRef.current?.interruptPlayback();
        }}
        onSendPrompt={(txt) => void sendMessage(txt)}
        onSessionSynced={async () => {
          workspaceHydratedUidRef.current = null;
          await refreshSession();
        }}
      />
    );
  }

  if (LOGIN_GATE_ENABLED && authLoading && !account && !user) {
    return (
      <div
        className="h-dvh w-screen flex flex-col items-center justify-center gap-4 p-6"
        style={{ backgroundColor: "var(--m-bg)", color: "var(--m-text)" }}
      >
        <div
          className="w-16 h-16 rounded-full animate-pulse shadow-2xl"
          style={{
            background:
              "radial-gradient(circle at 35% 30%, #e0f2fe 0%, #38bdf8 45%, #2563eb 80%, #1e3a8a 100%)",
            boxShadow: "0 0 42px rgba(56, 189, 248, 0.45)",
          }}
        />
        <div className="text-xs font-medium tracking-wide opacity-80">
          Loading MAYRA AI workspace...
        </div>
      </div>
    );
  }

  if (
    LOGIN_GATE_ENABLED &&
    (!isCapacitorNative() || hasConfiguredServer()) &&
    !authLoading &&
    !account &&
    !user
  ) {
    return (
      <AuthModal
        open
        gateMode
        initialMode={authModalInitialMode}
        onClose={() => {}}
        onAuthenticated={(acct) => {
          setAccount(acct);
          void refreshModels();
        }}
      />
    );
  }

  return (
    <div
      className={`relative h-dvh w-screen p-1.5 sm:p-2.5 pt-safe flex gap-2.5 overflow-hidden select-none ${
        studio.animationsEnabled ? "" : "no-animations"
      }`}
      style={{ backgroundColor: "var(--m-bg)", color: "var(--m-text)" }}
    >
      {backExitToast && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-lg text-xs font-semibold border shadow-lg pointer-events-none"
          style={{
            backgroundColor: "var(--m-card)",
            borderColor: "var(--m-accent)",
            color: "var(--m-text)",
          }}
        >
          Press back again to exit MAYRA AI
        </div>
      )}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center fixed top-0 inset-x-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{" "}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{" "}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Optional Custom Workspace Wallpaper */}
      {studio.backgroundImage && (
        <div
          className="pointer-events-none fixed inset-0 bg-cover bg-center z-0"
          style={{
            backgroundImage: `url(${studio.backgroundImage})`,
            opacity: studio.bgOpacity,
          }}
        />
      )}

      {/* Profile Photo Preview Lightbox */}
      <AvatarPreviewModal
        imageUrl={avatarPreview?.url || null}
        label={avatarPreview?.label || "Profile"}
        onClose={() => setAvatarPreview(null)}
        onUploadReplacement={(newUrl) => {
          if (avatarPreview?.label === profile.aiName) {
            setProfile((p) => ({ ...p, aiAvatarUrl: newUrl }));
          } else {
            setProfile((p) => ({ ...p, avatarUrl: newUrl }));
          }
          setAvatarPreview((prev) => (prev ? { ...prev, url: newUrl } : null));
        }}
      />

      {/* Platform Authentication Modal */}
      <AuthModal
        open={authModalOpen}
        initialMode={authModalInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(acct) => {
          setAccount(acct);
          void refreshModels();
        }}
      />

      {/* First-Run 9-Step Smart Onboarding Wizard */}
      <OnboardingWizard
        open={onboardingOpen}
        initialStep={account?.onboardingCompleted ? 1 : account?.onboardingStep || 1}
        profile={profile}
        language={language}
        studio={studio}
        voiceModel={voiceModel}
        voiceModels={voiceModels}
        voiceSpeed={voiceSpeed}
        autoSpeak={autoSpeak}
        permissions={permissions}
        isAuthenticated={Boolean(account)}
        onUpdateProfile={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
        onChangeLanguage={handleSelectLanguage}
        onSelectTheme={handleSelectTheme}
        onToggleLightDark={() => setStudio((s) => ({ ...s, isLight: !s.isLight }))}
        onSelectVoiceModel={handleSelectVoiceModelSync}
        onChangeVoiceSpeed={setVoiceSpeed}
        onToggleAutoSpeak={() => setAutoSpeak((prev) => !prev)}
        onTestVoice={handleTestVoice}
        onRequestPermission={requestOfficialPermission}
        onSaveKeys={async (geminiKey, groqKey) => {
          if (geminiKey || groqKey) {
            await saveMobileDeviceSettings({
              ...(geminiKey ? { geminiApiKey: geminiKey } : {}),
              ...(groqKey ? { groqApiKey: groqKey } : {}),
            });
            if (hasConfiguredServer() && account) {
              const headers = await getAuthHeaders();
              await fetch("/api/keys", {
                method: "PUT",
                credentials: "include",
                headers: { ...headers, "Content-Type": "application/json" },
                body: JSON.stringify({
                  geminiKey: geminiKey || undefined,
                  groqKey: groqKey || undefined,
                }),
              }).catch(() => {});
            }
          }
          await refreshModels();
        }}
        onSelectProvider={setProvider}
        onSeedSampleWorkspace={() => {
          setMyLife((prev) => {
            const hasStarterRoutine = prev.routines.some((r) => r.id === "starter-morning");
            const hasStarterGoal = prev.goals.some((g) => g.id === "starter-goal");
            return {
              ...prev,
              routines: hasStarterRoutine
                ? prev.routines
                : [
                    {
                      id: "starter-morning",
                      title: "Morning Focus & Deep Work Block",
                      timeHHMM: "08:30",
                      recurring: "daily",
                      priority: "high",
                      reminderEnabled: true,
                      streak: 0,
                      completionDates: [],
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.routines,
                  ],
              goals: hasStarterGoal
                ? prev.goals
                : [
                    {
                      id: "starter-goal",
                      title: "Complete AI Automation Mastery Track",
                      category: "Career",
                      horizon: "Short-Term",
                      progress: 10,
                      completed: false,
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.goals,
                  ],
            };
          });
          setProjects((prev) =>
            prev.some((p) => p.id === "starter-proj")
              ? prev
              : [
                  {
                    id: "starter-proj",
                    title: "Personal AI Assistant Hub",
                    description: "Starter workspace project configured during MAYRA AI onboarding.",
                    stack: "TypeScript + Python",
                    status: "Active",
                  },
                  ...prev,
                ]
          );
          pushEvent("Seeded optional starter workspace templates");
        }}
        onStepChange={(step) => {
          if (account && !account.onboardingCompleted) {
            void getAuthHeaders().then((headers) =>
              fetch("/api/auth/onboarding", {
                method: "POST",
                credentials: "include",
                headers: { ...headers, "Content-Type": "application/json" },
                body: JSON.stringify({ step }),
              }).catch(() => {})
            );
          }
        }}
        onComplete={async () => {
          if (account) {
            const headers = await getAuthHeaders();
            await fetch("/api/auth/onboarding", {
              method: "POST",
              credentials: "include",
              headers: { ...headers, "Content-Type": "application/json" },
              body: JSON.stringify({ completed: true, step: 9 }),
            }).catch(() => {});
            await refreshSession().catch(() => {});
          }
          sessionStorage.setItem("mayra_onboarding_dismissed", "1");
          setOnboardingOpen(false);
        }}
        onSkip={() => {
          sessionStorage.setItem("mayra_onboarding_dismissed", "1");
          setOnboardingOpen(false);
        }}
      />

      {/* Screen Vision Review Modal */}
      {screenVisionDraft && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="mayra-card w-full max-w-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
                <div>
                  <h3 className="text-sm font-bold">Screen Vision Review</h3>
                  <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Inspect the captured frame and adjust your instruction before sending to AI.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScreenVisionDraft(null)}
                className="p-1.5 rounded hover:bg-white/10 cursor-pointer"
                aria-label="Close Screen Vision preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-lg overflow-hidden border border-white/10 bg-black/40 max-h-72 flex items-center justify-center">
              <img
                src={screenVisionDraft.dataUrl}
                alt="Captured screen preview"
                className="max-h-72 w-auto object-contain"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold" style={{ color: "var(--m-muted)" }}>
                Analysis Instruction
              </label>
              <textarea
                rows={2}
                value={screenVisionDraft.prompt}
                onChange={(e) =>
                  setScreenVisionDraft((prev) => (prev ? { ...prev, prompt: e.target.value } : null))
                }
                className="mayra-input w-full px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Summarize visible UI, text, and errors.",
                  "Explain what is on screen and suggest next steps.",
                  "Extract all readable text and code snippets.",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      setScreenVisionDraft((prev) => (prev ? { ...prev, prompt: preset } : null))
                    }
                    className="mayra-panel px-2 py-1 text-[11px] cursor-pointer hover:opacity-90"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScreenVisionDraft(null)}
                className="mayra-panel px-3 py-2 text-xs cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  setAttachedImageBase64(screenVisionDraft.base64);
                  setAttachedImageMime("image/png");
                  setAttachedImagePreview(screenVisionDraft.dataUrl);
                  setAttachedAttachmentName("screen-vision.png");
                  setInputText(screenVisionDraft.prompt);
                  setScreenVisionDraft(null);
                  setActivePage("chat");
                }}
                className="mayra-panel px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Attach to Chat
              </button>
              <button
                type="button"
                onClick={() => {
                  const draft = screenVisionDraft;
                  setScreenVisionDraft(null);
                  setActivePage("chat");
                  const userMsg: ChatMessage = {
                    id: `msg-${Date.now()}-u`,
                    role: "user",
                    content: draft.prompt,
                    imagePreview: draft.dataUrl,
                    attachmentName: "screen-vision.png",
                    attachmentType: "image/png",
                    timestamp: new Date().toISOString(),
                  };
                  const nextMessages = [...messages, userMsg];
                  setMessages(nextMessages);
                  void runChatRequest(draft.prompt, nextMessages, {
                    base64: draft.base64,
                    mime: "image/png",
                    preview: draft.dataUrl,
                    name: "screen-vision.png",
                  });
                }}
                className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Analyze Immediately</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Action Safety Confirmation Modal */}
      {desktopSafetyPrompt && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="mayra-card w-full max-w-lg p-5 space-y-4 border"
            style={{
              borderColor:
                desktopSafetyPrompt.prompt.riskLevel === "high"
                  ? "rgba(239, 68, 68, 0.55)"
                  : "rgba(245, 158, 11, 0.55)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className="p-2 rounded-lg shrink-0"
                  style={{
                    backgroundColor:
                      desktopSafetyPrompt.prompt.riskLevel === "high"
                        ? "rgba(239, 68, 68, 0.16)"
                        : "rgba(245, 158, 11, 0.16)",
                    color:
                      desktopSafetyPrompt.prompt.riskLevel === "high"
                        ? "#f87171"
                        : "#fbbf24",
                  }}
                >
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold">{desktopSafetyPrompt.prompt.title}</h3>
                    <span
                      className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor:
                          desktopSafetyPrompt.prompt.riskLevel === "high"
                            ? "rgba(239, 68, 68, 0.2)"
                            : "rgba(245, 158, 11, 0.2)",
                        color:
                          desktopSafetyPrompt.prompt.riskLevel === "high"
                            ? "#fca5a5"
                            : "#fcd34d",
                      }}
                    >
                      {desktopSafetyPrompt.prompt.riskLevel === "high" ? "High Risk" : "Confirm Action"}
                    </span>
                  </div>
                  <p className="text-xs mt-1" style={{ color: "var(--m-muted)" }}>
                    {desktopSafetyPrompt.prompt.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => desktopSafetyPrompt.resolve(false)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
                aria-label="Cancel desktop action"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--m-muted)" }}>
                Endpoint: {desktopSafetyPrompt.prompt.endpoint}
              </div>
              <pre
                className="rounded-lg p-3 text-xs font-mono whitespace-pre-wrap break-all max-h-48 overflow-y-auto border border-white/10 bg-black/50"
                style={{ color: "var(--m-text)" }}
              >
                {desktopSafetyPrompt.prompt.payloadPreview}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  emergencyStopDesktopBridge();
                  desktopSafetyPrompt.resolve(false);
                }}
                className="px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer border"
                style={{
                  borderColor: "rgba(239, 68, 68, 0.55)",
                  backgroundColor: "rgba(239, 68, 68, 0.14)",
                  color: "#fca5a5",
                }}
              >
                <OctagonX className="w-3.5 h-3.5" />
                <span>Emergency Stop Bridge</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => desktopSafetyPrompt.resolve(false)}
                  className="mayra-panel px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Block / Cancel
                </button>
                {desktopSafetyPrompt.prompt.riskLevel !== "high" && (
                  <button
                    type="button"
                    onClick={() => {
                      allowAllSafeDesktopTools();
                      desktopSafetyPrompt.resolve(true);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer border border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100"
                  >
                    Always Allow Safe
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => desktopSafetyPrompt.resolve(true)}
                  className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Allow Once
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Plugin Action Confirmation Modal (High Risk / Ask Every Time / Domain Approval) */}
      {pendingPluginConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => pendingPluginConfirm.resolve(false)}
        >
          <div
            className="mayra-panel max-w-md w-full p-5 space-y-4 border"
            style={{
              borderColor:
                pendingPluginConfirm.req.riskTier === "confirm-required"
                  ? "rgba(239, 68, 68, 0.65)"
                  : "rgba(245, 158, 11, 0.55)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="p-2 rounded-lg border"
                  style={{
                    backgroundColor:
                      pendingPluginConfirm.req.riskTier === "confirm-required"
                        ? "rgba(239, 68, 68, 0.14)"
                        : "rgba(245, 158, 11, 0.14)",
                    borderColor:
                      pendingPluginConfirm.req.riskTier === "confirm-required"
                        ? "rgba(239, 68, 68, 0.45)"
                        : "rgba(245, 158, 11, 0.45)",
                  }}
                >
                  <ShieldAlert
                    className="w-5 h-5"
                    style={{
                      color:
                        pendingPluginConfirm.req.riskTier === "confirm-required"
                          ? "#f87171"
                          : "#fbbf24",
                    }}
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold">{pendingPluginConfirm.req.title}</h3>
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase"
                      style={{
                        backgroundColor:
                          pendingPluginConfirm.req.riskTier === "confirm-required"
                            ? "rgba(239, 68, 68, 0.16)"
                            : "rgba(245, 158, 11, 0.16)",
                        color:
                          pendingPluginConfirm.req.riskTier === "confirm-required"
                            ? "#f87171"
                            : "#fbbf24",
                      }}
                    >
                      {pendingPluginConfirm.req.riskTier}
                    </span>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
                    {pendingPluginConfirm.req.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => pendingPluginConfirm.resolve(false)}
                className="p-1 opacity-75 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pendingPluginConfirm.req.isFirstTimeUnlock && (
              <div
                className="rounded-lg p-2.5 text-[11px] border"
                style={{
                  borderColor: "rgba(245, 158, 11, 0.4)",
                  backgroundColor: "rgba(245, 158, 11, 0.08)",
                  color: "#fde68a",
                }}
              >
                First-time safety confirmation: confirm-required tools must be approved once before "Always allow" activates.
              </div>
            )}

            <div className="mayra-card p-3 rounded-lg space-y-1.5 text-xs">
              <div className="font-mono-tabular text-[11px]" style={{ color: "var(--m-accent)" }}>
                Plugin: {pendingPluginConfirm.req.pluginName} · Tool: {pendingPluginConfirm.req.toolName}
              </div>
              {pendingPluginConfirm.req.payloadPreview && (
                <pre
                  className="text-[11px] whitespace-pre-wrap break-all font-mono-tabular p-2 rounded max-h-40 overflow-y-auto"
                  style={{ backgroundColor: "rgba(0,0,0,0.28)" }}
                >
                  {pendingPluginConfirm.req.payloadPreview}
                </pre>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {!isHardDestructiveTool(pendingPluginConfirm.req.toolName) &&
              pendingPluginConfirm.req.pluginId === "desktop" ? (
                <button
                  type="button"
                  onClick={() => {
                    allowAllSafeDesktopTools();
                    setToolPermission(
                      pendingPluginConfirm.req.pluginId,
                      pendingPluginConfirm.req.toolName,
                      "always_allow"
                    );
                    markToolFirstConfirmed(
                      pendingPluginConfirm.req.pluginId,
                      pendingPluginConfirm.req.toolName
                    );
                    pendingPluginConfirm.resolve(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/30 text-sky-100"
                >
                  Always Allow All Safe Desktop
                </button>
              ) : (
                <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                  {isHardDestructiveTool(pendingPluginConfirm.req.toolName)
                    ? "High-risk action always asks."
                    : ""}
                </span>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => pendingPluginConfirm.resolve(false)}
                  className="px-3 py-1.5 rounded-lg text-xs border cursor-pointer hover:bg-white/5"
                  style={{ borderColor: "var(--m-border)" }}
                >
                  Deny
                </button>
                {!isHardDestructiveTool(pendingPluginConfirm.req.toolName) && (
                  <button
                    type="button"
                    onClick={() => {
                      allowToolAlways(pendingPluginConfirm.req.toolName);
                      setToolPermission(
                        pendingPluginConfirm.req.pluginId,
                        pendingPluginConfirm.req.toolName,
                        "always_allow"
                      );
                      markToolFirstConfirmed(
                        pendingPluginConfirm.req.pluginId,
                        pendingPluginConfirm.req.toolName
                      );
                      pendingPluginConfirm.resolve(true);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100"
                  >
                    Always Allow
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!isHardDestructiveTool(pendingPluginConfirm.req.toolName)) {
                      markToolFirstConfirmed(
                        pendingPluginConfirm.req.pluginId,
                        pendingPluginConfirm.req.toolName
                      );
                    }
                    pendingPluginConfirm.resolve(true);
                  }}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor:
                      pendingPluginConfirm.req.riskTier === "confirm-required"
                        ? "#ef4444"
                        : "var(--m-accent)",
                    color:
                      pendingPluginConfirm.req.riskTier === "confirm-required" ? "#ffffff" : "#0b0b0f",
                  }}
                >
                  Allow Action
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Phase 2: Screen Context & Region Vision Modal */}
      <ScreenContextModal
        open={screenContextOpen}
        screenContextEnabled={Boolean(desktopBridgeSnap.health?.screen_context_enabled)}
        helperConnected={desktopBridgeSnap.status === "connected"}
        capture={screenContextCapture}
        busy={screenContextBusy}
        error={screenContextError}
        onClose={() => setScreenContextOpen(false)}
        onEnableAndCapture={() => void handleEnableScreenContextAndCapture()}
        onCaptureFullScreen={() => void handleCaptureScreenContext()}
        onCaptureRegion={() => void handleCaptureScreenRegion()}
        onStopSharing={() => void handleStopScreenSharing()}
        onAnalyzeCapture={(prompt, options) => {
          if (!screenContextCapture) return;
          if (options?.forceSpeak) {
            forceSpeakNextReplyRef.current = true;
          }
          setActivePage("chat");
          const mime = screenContextCapture.mime_type || "image/png";
          const dataUrl = screenContextCapture.image_base64
            ? `data:${mime};base64,${screenContextCapture.image_base64}`
            : undefined;
          const fileName =
            screenContextCapture.mode === "region" ? "screen-region.png" : "screen-context.png";
          const userMsg: ChatMessage = {
            id: `msg-${Date.now()}-u`,
            role: "user",
            content: prompt,
            imagePreview: dataUrl,
            attachmentName: fileName,
            attachmentType: mime,
            timestamp: new Date().toISOString(),
          };
          const nextMessages = [...messages, userMsg];
          setMessages(nextMessages);
          void runChatRequest(
            prompt,
            nextMessages,
            screenContextCapture.image_base64
              ? {
                  base64: screenContextCapture.image_base64,
                  mime,
                  preview: dataUrl || null,
                  name: fileName,
                }
              : undefined
          );
        }}
      />

      {/* Phase 2: Kali Clipboard Tools & Secret-Filtered History Modal */}
      <ClipboardToolsModal
        open={clipboardModalOpen}
        onClose={() => setClipboardModalOpen(false)}
        onSendToChat={(prompt) => void sendMessage(prompt)}
        onProcessWithAi={async (op: ClipboardAiOperation, text: string, targetLang = "English") => {
          const secretHit = looksLikeSecretClient(text);
          if (secretHit) {
            throw new Error(`Blocked for privacy: detected ${secretHit}.`);
          }
          const instruction =
            op === "clean"
              ? "Clean and normalize formatting, fix stray line breaks, trim junk whitespace, and return ONLY the cleaned text without commentary:"
              : op === "translate"
                ? `Translate the following text accurately into ${targetLang}. Return ONLY the translated text:`
                : "Summarize the key points of the following clipboard text concisely in bullet points:";
          const fullPrompt = `${instruction}\n\n${text.slice(0, 12000)}`;

          const devSettings = getMobileDeviceSettings();
          const hasAnyDeviceKey = Boolean(
            devSettings.geminiApiKey.trim() || devSettings.groqApiKey.trim()
          );
          if (!hasConfiguredServer() || (!account && hasAnyDeviceKey)) {
            const directRes = await streamDirectAiChat({
              message: fullPrompt,
              provider,
              geminiModel,
              groqModel,
              geminiApiKey: devSettings.geminiApiKey,
              groqApiKey: devSettings.groqApiKey,
              autoFailover,
              language,
              memories: [],
              contacts: [],
              history: [],
              profile,
            });
            return directRes.response.trim();
          }

          const headers = await getAuthHeaders();
          const resp = await fetch("/api/chat", {
            method: "POST",
            credentials: "include",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({
              message: fullPrompt,
              provider,
              geminiModel,
              groqModel,
              language,
              memories: [],
              history: [],
              profile,
              contacts: [],
              enableWebGrounding: false,
              autoFailover,
              desktopClientAvailable: false,
            }),
          });
          const payload = (await resp.json().catch(() => ({}))) as {
            response?: string;
            error?: string;
          };
          if (!resp.ok || !payload.response) {
            throw new Error(payload.error || `AI request failed (HTTP ${resp.status})`);
          }
          return payload.response.trim();
        }}
      />

      {/* Phase 3: Multi-Step Agent Mode Modal (Planner -> Approval -> Executor -> Undo) */}
      <AgentModeModal
        open={agentModalOpen}
        onClose={() => setAgentModalOpen(false)}
        onRunAiText={async (promptText, options) => {
          const devSettings = getMobileDeviceSettings();
          const hasAnyDeviceKey = Boolean(
            devSettings.geminiApiKey.trim() || devSettings.groqApiKey.trim()
          );
          const safeGeminiModel =
            !geminiModel || /gemini-4-hydrogen|gemini-2\.5-flash$/i.test(geminiModel)
              ? "gemini-3.5-flash-lite"
              : geminiModel;

          const runDirectFallback = async () => {
            const directRes = await streamDirectAiChat({
              message: promptText,
              provider,
              geminiModel: safeGeminiModel,
              groqModel,
              geminiApiKey: devSettings.geminiApiKey,
              groqApiKey: devSettings.groqApiKey,
              autoFailover,
              language,
              memories: [],
              contacts: [],
              history: [],
              profile,
              signal: options?.signal,
            });
            return directRes.response.trim();
          };

          if (!hasConfiguredServer() || (!account && hasAnyDeviceKey)) {
            return await runDirectFallback();
          }

          const headers = await getAuthHeaders();
          const byokHeaders: Record<string, string> = {};
          if (devSettings.geminiApiKey.trim()) {
            byokHeaders["X-Gemini-Api-Key"] = devSettings.geminiApiKey.trim();
          }
          if (devSettings.groqApiKey.trim()) {
            byokHeaders["X-Groq-Api-Key"] = devSettings.groqApiKey.trim();
          }

          const resp = await fetch("/api/chat", {
            method: "POST",
            credentials: "include",
            signal: options?.signal,
            headers: { ...headers, ...byokHeaders, "Content-Type": "application/json" },
            body: JSON.stringify({
              message: promptText,
              provider,
              geminiModel: safeGeminiModel,
              groqModel,
              language,
              memories: [],
              history: [],
              profile,
              contacts: [],
              enableWebGrounding: Boolean(options?.enableWebGrounding),
              autoFailover,
              desktopClientAvailable: false,
            }),
          });
          const payload = (await resp.json().catch(() => ({}))) as {
            response?: string;
            error?: string;
          };
          if (!resp.ok || !payload.response) {
            const errMsg = payload.error || `AI request failed (HTTP ${resp.status})`;
            if (
              hasAnyDeviceKey &&
              (/local-only|403|404|429|quota|blocked|not available/i.test(errMsg) ||
                resp.status === 403 ||
                resp.status === 404 ||
                resp.status === 429)
            ) {
              return await runDirectFallback();
            }
            throw new Error(errMsg);
          }
          return payload.response.trim();
        }}
      />

      <ModelCompareModal
        open={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        initialPrompt={[...messages].reverse().find((m) => m.role === "user")?.content || ""}
        currentProvider={provider}
        currentGeminiModel={geminiModel}
        currentGroqModel={groqModel}
        onUseOutput={(text, providerLabel) => {
          const inserted: ChatMessage = {
            id: `msg-${Date.now()}-cmp`,
            role: "assistant",
            content: text,
            providerUsed: provider,
            modelUsed: providerLabel,
            timestamp: new Date().toISOString(),
          };
          const next = [...messages, inserted];
          setMessages(next);
          saveSessionMessages(next, "Model Comparison Output");
        }}
      />

      <PromptLibraryModal
        open={promptLibraryOpen}
        onClose={() => setPromptLibraryOpen(false)}
        vault={vault}
        onUpdateVault={setVault}
        onInsertPrompt={(p) => {
          setInputText(p);
          setActivePage("chat");
        }}
        onRunPrompt={(p) => void sendMessage(p)}
      />

      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={handleNavigatePage}
        onAskMayra={(prompt) => void sendMessage(prompt)}
        sessions={sessions}
        projects={projects}
        onSelectSession={handleLoadSession}
        onCreateQuickTask={(title) => {
          const newTask: DailyRoutineTask = {
            id: `rt-${Date.now()}`,
            title,
            timeHHMM: "09:00",
            recurring: "once",
            priority: "medium",
            reminderEnabled: true,
            completionDates: [],
            streak: 0,
            createdAt: new Date().toISOString(),
          };
          setMyLife((prev) => ({ ...prev, routines: [newTask, ...prev.routines] }));
          pushInboxNotification("Quick task added", title, "task", "normal", "myday");
          pushEvent(`Quick task created: ${title}`);
        }}
        onLaunchDesktopApp={(appName) => {
          void desktopBridge.call("/open_app", { name: appName }, { skipConfirm: true });
          pushEvent(`Launched desktop app: ${appName}`);
        }}
      />
      <OfflineIndicator />
      {!hauntedMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div
            className="mayra-ambient-orb absolute -top-[18%] -right-[10%] w-[56vw] h-[56vw] max-w-[780px] max-h-[780px] rounded-full opacity-90"
            style={{ background: "var(--m-ambient-glow)" }}
          />
          <div
            className="mayra-ambient-orb absolute -bottom-[22%] -left-[12%] w-[48vw] h-[48vw] max-w-[680px] max-h-[680px] rounded-full opacity-60"
            style={{
              background: "var(--m-ambient-glow)",
              animationDelay: "-6s",
            }}
          />
        </div>
      )}
      <WeatherAtmosphere effect={weather.activeEffect} disabled={hauntedMode} />
      <HauntedAtmosphere
        active={hauntedMode}
        flashTrigger={hauntedFlashCount}
        jumpscareOff={hunterJumpscareOff}
        reduceFlashing={hunterReduceFlashing}
        volumeLimit={hunterVolumeLimitState}
        muted={voiceSpeakerMuted}
        isSpeaking={isSpeaking}
        effectsEnabled={hunterEffectsEnabledState}
        onToggleEffectsEnabled={() => {
          setHunterEffectsEnabledState((prev) => {
            const next = !prev;
            setHunterEffectsEnabled(next);
            try { localStorage.setItem("mayra_hunter_effects_enabled_v1", next ? "1" : "0"); } catch {}
            return next;
          });
        }}
        scareTrigger={hunterScareTrigger}
        scareImageIndex={hunterScareImgIdx}
        onToggleJumpscareOff={() => {
          setHunterJumpscareOff((prev) => {
            const next = !prev;
            try { localStorage.setItem("mayra_hunter_jumpscare_off_v1", next ? "1" : "0"); } catch {}
            return next;
          });
        }}
        onToggleReduceFlashing={() => {
          setHunterReduceFlashing((prev) => {
            const next = !prev;
            try { localStorage.setItem("mayra_hunter_reduce_flash_v1", next ? "1" : "0"); } catch {}
            return next;
          });
        }}
        onChangeVolumeLimit={(next) => {
          const clamped = Math.max(0.05, Math.min(1, next));
          setHunterVolumeLimitState(clamped);
          setHunterVolumeLimit(clamped);
          try { localStorage.setItem("mayra_hunter_volume_limit_v1", String(clamped)); } catch {}
        }}
        onExitHunter={exitHunterModeImmediately}
      />

      {hunterWarningOpen && (
        <div
          className="fixed inset-0 z-[190] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Hunter Mode Safety Warning"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-500/50 bg-[#0d0709] p-5 text-rose-50 shadow-[0_24px_80px_rgba(0,0,0,0.92)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-rose-300 font-bold text-base">
                <ShieldAlert className="w-5 h-5 shrink-0 text-rose-500" />
                <span>Hunter Mode Warning</span>
              </div>
              <button
                type="button"
                onClick={() => setHunterWarningOpen(false)}
                className="p-1 rounded hover:bg-white/10 text-rose-200 cursor-pointer"
                aria-label="Close warning"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-rose-100/85 leading-relaxed">
              Hunter Mode enables rotating dark horror scenes, atmospheric voices, and ducked ambient audio that quiets automatically while MAYRA speaks. All effects stay strictly isolated to Hunter Mode. Press <strong className="text-white">Esc</strong> or say <strong className="text-white">&quot;Hunter mode band karo&quot;</strong> anytime to exit and silence everything immediately.
            </p>
            <div className="space-y-3 rounded-xl border border-white/10 bg-black/40 p-3 text-xs">
              <label className="flex items-center justify-between gap-2">
                <span>Volume Limit ({Math.round(hunterVolumeLimitState * 100)}%)</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={hunterVolumeLimitState}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setHunterVolumeLimitState(v);
                    setHunterVolumeLimit(v);
                    try { localStorage.setItem("mayra_hunter_volume_limit_v1", String(v)); } catch {}
                  }}
                  className="w-32 accent-rose-500 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Jumpscare Off (no sudden scary image)</span>
                <input
                  type="checkbox"
                  checked={hunterJumpscareOff}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setHunterJumpscareOff(v);
                    try { localStorage.setItem("mayra_hunter_jumpscare_off_v1", v ? "1" : "0"); } catch {}
                  }}
                  className="accent-rose-500"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Reduce Flashing (disable flicker &amp; lightning)</span>
                <input
                  type="checkbox"
                  checked={hunterReduceFlashing}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setHunterReduceFlashing(v);
                    try { localStorage.setItem("mayra_hunter_reduce_flash_v1", v ? "1" : "0"); } catch {}
                  }}
                  className="accent-rose-500"
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setHunterWarningOpen(false)}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={enterHunterModeConfirmed}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
              >
                Enter Hunter Mode
              </button>
            </div>
          </div>
        </div>
      )}
      <FloatingVoiceOrb
        visible={inVoiceCall && activePage !== "voice"}
        aiName={profile.aiName}
        phase={voicePhase}
        audioLevel={liveAudioLevel}
        isMuted={voiceMuted}
        hauntedMode={hauntedMode}
        pipWindow={floatingPip.pipRef.current}
        onToggleMute={handleToggleMic}
        onInterrupt={handleInterruptCall}
        onOpenVoicePage={() => setActivePage("voice")}
        onTogglePip={async () => {
          if (floatingPip.isOpen()) {
            floatingPip.closePip();
            setPipOrbActive(false);
          } else {
            const ok = await floatingPip.openPip();
            setPipOrbActive(ok);
          }
        }}
        onEndCall={() => {
          floatingPip.closePip();
          setPipOrbActive(false);
          handleEndVoiceCall();
        }}
      />

      {/* Left Sidebar */}
      <Sidebar
        activePage={activePage}
        onSelectPage={handleNavigatePage}
        onNewChat={() => {
          handleNewChat();
        }}
        onOpenAvatarPreview={(url, label) => setAvatarPreview({ url, label })}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onUpdateStudio={setStudio}
        onAskMayra={(prompt) => void sendMessage(prompt)}
        profile={profile}
        studio={studio}
        mobileOpen={mobileMenuOpen}
        hiddenDesktop={sidebarHidden}
        onCloseMobile={() => setMobileMenuOpen(false)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        folders={folders}
        projects={projects}
        onSelectSession={handleLoadSession}
        onRenameSession={handleRenameSession}
        onTogglePinSession={handleTogglePinSession}
        onToggleArchiveSession={handleToggleArchiveSession}
        onDeleteSession={handleDeleteSession}
        onRestoreSession={handleRestoreSession}
        onEmptyTrash={handleEmptyTrash}
        onMoveSessionFolder={handleMoveSessionFolder}
        onAssignSessionProject={handleAssignSessionProject}
        onCreateFolder={handleCreateFolder}
        onDeleteFolder={handleDeleteFolder}
      />

      {/* Center Workspace */}
      <main className="relative z-10 flex-1 mayra-panel p-2.5 sm:p-5 flex flex-col justify-between overflow-hidden gap-2 sm:gap-3">
        {/* Active Platform Announcements Banner */}
        {announcements
          .filter((a) => a.active && !dismissedAnnouncementIds.includes(a.id))
          .slice(0, 1)
          .map((ann) => (
            <div
              key={ann.id}
              className="rounded-lg px-3 py-2 border flex items-center justify-between gap-3 text-xs shrink-0"
              style={{
                borderColor:
                  ann.level === "warning"
                    ? "rgba(245, 158, 11, 0.45)"
                    : ann.level === "success"
                      ? "rgba(16, 185, 129, 0.45)"
                      : "var(--m-accent)",
                backgroundColor: "rgba(255,255,255,0.03)",
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                <span className="font-bold shrink-0">{ann.title}:</span>
                <span className="truncate" style={{ color: "var(--m-muted)" }}>
                  {ann.body}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDismissedAnnouncementIds((prev) => [...prev, ann.id])}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                aria-label="Dismiss announcement"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

        {dbUnavailable && !dbBannerDismissed && (
          <div className="mx-3 mt-2 px-3 py-2 rounded-xl border border-amber-400/35 bg-amber-500/10 text-amber-100 text-xs flex items-center justify-between gap-3">
            <span>
              <strong>Database offline hai</strong> —{" "}
              {dbMessage ||
                "App Local Mode mein khul gaya hai. PostgreSQL check karne ke liye terminal mein 'mayra doctor' chalao."}
            </span>
            <button
              type="button"
              onClick={() => setDbBannerDismissed(true)}
              className="px-2 py-0.5 rounded bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 font-semibold shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        {appUpdateBanner && (
          <div className="mb-2 px-3 py-2 rounded-lg border border-sky-400/40 bg-sky-500/15 text-sky-100 text-xs flex items-center justify-between gap-2">
            <span>New MAYRA AI update ready — reloading browser automatically...</span>
          </div>
        )}

        <TopBar
          studio={studio}
          activePage={activePage}
          hauntedMode={hauntedMode}
          onToggleHauntedMode={handleToggleHauntedMode}
          onSelectTheme={handleSelectTheme}
          onSelectHackerAccent={handleSelectHackerAccent}
          onToggleLightDark={() => setStudio((s) => ({ ...s, isLight: !s.isLight }))}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={() => {
            if (!searchQuery.trim()) return;
            const q = searchQuery.trim();
            setSearchQuery("");
            sendMessage(q);
          }}
          searchInputRef={searchInputRef}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onDownloadZip={handleDownloadZip}
          recentEvents={recentEvents}
          onClearEvents={() => setRecentEvents([])}
          notificationsPrefs={notificationsPrefs}
          onUpdateNotificationsPrefs={setNotificationsPrefs}
          onTestNotification={fireCustomNotificationAlert}
          notificationInbox={notificationInbox}
          onMarkNotificationRead={(id, read = true) =>
            setNotificationInbox((prev) =>
              prev.map((n) => (n.id === id ? { ...n, read } : n))
            )
          }
          onMarkAllNotificationsRead={() =>
            setNotificationInbox((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onDismissNotification={(id) =>
            setNotificationInbox((prev) => prev.filter((n) => n.id !== id))
          }
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          account={account}
          onNavigate={handleNavigatePage}
          onOpenSettingsTab={(tab) => {
            setInitialSettingsTab(tab);
            handleNavigatePage("settings");
          }}
          onOpenAuthModal={(mode = "login") => {
            setAuthModalInitialMode(mode);
            setAuthModalOpen(true);
          }}
          onOpenScreenContext={() => {
            setScreenContextError(null);
            setScreenContextOpen(true);
            if (desktopBridgeSnap.status === "connected" && desktopBridgeSnap.health?.screen_context_enabled) {
              void handleCaptureScreenContext();
            }
          }}
          onOpenClipboardTools={() => setClipboardModalOpen(true)}
          onOpenAgentMode={() => setAgentModalOpen(true)}
          weatherControl={
            <WeatherPopoverButton
              mode={weather.mode}
              setMode={weather.setMode}
              live={weather.live}
              loading={weather.loading}
              cityQuery={weather.cityQuery}
              setCityQuery={weather.setCityQuery}
              onSearchCity={(city) => void weather.searchCity(city)}
              onDetectLocation={weather.detectLocation}
              activeEffect={weather.activeEffect}
            />
          }
        />

        {/* Visible Screen-Sharing Indicator (Phase 2 privacy rule: never invisible) */}
        {!isCapacitorNative() &&
          (Boolean(desktopBridgeSnap.health?.screen_context_enabled) || Boolean(screenContextCapture)) && (
            <div
              className="rounded-xl px-3 py-2 border flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
              style={{
                borderColor: "rgba(244, 63, 94, 0.55)",
                backgroundColor: "rgba(244, 63, 94, 0.12)",
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <span className="font-extrabold uppercase tracking-wider text-rose-300 shrink-0">
                  Screen Being Shared
                </span>
                <span className="truncate text-[11px]" style={{ color: "var(--m-text)" }}>
                  {screenContextCapture?.active_window_title
                    ? `Active: ${screenContextCapture.active_window_title}`
                    : "Screen Context mode is active"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={screenContextBusy}
                  onClick={() => {
                    setScreenContextOpen(true);
                    void handleCaptureScreenContext();
                  }}
                  className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Monitor className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                  <span>Capture Screen</span>
                </button>
                <button
                  type="button"
                  disabled={screenContextBusy}
                  onClick={() => void handleCaptureScreenRegion()}
                  className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                  <span>Select Region</span>
                </button>
                <button
                  type="button"
                  onClick={() => setClipboardModalOpen(true)}
                  className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                  <span>Clipboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleStopScreenSharing()}
                  className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <OctagonX className="w-3 h-3" />
                  <span>Stop Sharing</span>
                </button>
              </div>
            </div>
          )}

        {/* Active Viewport */}
        <div className="flex-1 overflow-hidden">
          <div key={activePage} className="h-full mayra-page-enter">
          {activePage === "dashboard" && (
            <DashboardView
              profile={profile}
              studio={studio}
              onUpdateStudio={setStudio}
              myLife={myLife}
              productivity={productivity}
              learningSubjects={learningSubjects}
              chatsCount={sessions.filter((s) => !s.deletedAt).length || messages.length}
              memoriesCount={memories.length}
              projectsCount={projects.length}
              provider={provider}
              sessions={sessions}
              projects={projects}
              notificationInbox={notificationInbox}
              onSelectSession={handleLoadSession}
              onQuickPrompt={(prompt, lang) => sendMessage(prompt, lang)}
              onNavigate={handleNavigatePage}
              onOpenAppearanceSettings={() => {
                setInitialSettingsTab("appearance");
                setActivePage("settings");
              }}
              onUploadCoverImage={(coverImage) => {
                setStudio((s) => ({ ...s, coverImage }));
                pushEvent("Updated hero banner cover image");
              }}
              inVoiceCall={inVoiceCall}
              wakeWordEnabled={wakeWordEnabled}
              onToggleWakeWord={() => setWakeWordEnabled((v) => !v)}
              clapConfig={clapConfig}
              clapLevel={clapLevel}
              clapStatus={clapStatus}
              clapError={clapError}
              lastClapAt={lastClapAt}
              onUpdateClapConfig={setClapConfig}
              onRetryClap={() => setClapRetryNonce((n) => n + 1)}
              onToggleVoiceMode={() => {
                if (inVoiceCallRef.current) {
                  playFridayChime("standby");
                  endVoiceCallRef.current();
                } else {
                  playFridayChime("activate");
                  startVoiceOrbRef.current();
                }
              }}
              onPushToTalkStart={() => {
                if (!inVoiceCallRef.current) {
                  startVoiceOrbRef.current();
                }
              }}
              onPushToTalkEnd={() => {
                if (inVoiceCallRef.current) {
                  endVoiceCallRef.current();
                }
              }}
              onSpeakBriefing={() => {
                void handleSpeakFridayBriefing();
              }}
            />
          )}

          {activePage === "chat" && (
            <ChatView
              messages={messages}
              isThinking={isThinking}
              profile={profile}
              studio={studio}
              provider={provider}
              language={language}
              enableYouTubeEmbed={integrations.enableYouTubeEmbed}
              activeSession={sessions.find((s) => s.id === activeSessionId) || null}
              responseMode={responseMode}
              onChangeResponseMode={setResponseMode}
              projects={projects}
              activeProjectId={activeProjectId}
              onChangeActiveProjectId={setActiveProjectId}
              sessionMemoryEnabled={sessionMemoryEnabled}
              onToggleSessionMemory={setSessionMemoryEnabled}
              includeProjectContext={includeProjectContext}
              onToggleIncludeProjectContext={setIncludeProjectContext}
              knowledgeDocs={knowledgeDocs}
              selectedKnowledgeDocIds={selectedKnowledgeDocIds}
              onToggleKnowledgeDocId={(docId) =>
                setSelectedKnowledgeDocIds((prev) =>
                  prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
                )
              }
              onClearContextControls={() => {
                setActiveProjectId(null);
                setSelectedKnowledgeDocIds([]);
              }}
              onOpenCompareModal={() => setCompareModalOpen(true)}
              onOpenPromptLibrary={() => setPromptLibraryOpen(true)}
              onEditMessage={(msgId, newContent, mode) =>
                void handleEditMessage(msgId, newContent, mode)
              }
              onContinueMessage={(msgId) => void handleContinueMessage(msgId)}
              onBranchFromMessage={handleBranchFromMessage}
              onDeleteMessage={handleDeleteMessage}
              onSubmitFeedback={handleSubmitFeedback}
              activeMediaCommand={activeMediaCommand}
              onSpeakMessage={(txt) => speakText(txt)}
              onRegenerateMessage={(msgId) => void handleRegenerateMessage(msgId)}
              onStopGeneration={handleStopGeneration}
              onBackToDashboard={() => setActivePage("dashboard")}
              onClearCurrentChat={() => {
                setActiveSessionId(null);
                setMessages([]);
              }}
              onNavigatePage={setActivePage}
              onRequestPermission={requestOfficialPermission}
              onTrustContact={handleTrustContact}
              onSaveDraftToFile={handleSaveDraftToFile}
              onOpenMapView={handleOpenMapView}
              onOpenJapan={() => setActivePage("japan_dream")}
            />
          )}

          {activePage === "voice" && (
            <VoiceModeView
              aiName={profile.aiName}
              phase={voicePhase}
              sessionState={voiceSessionState}
              statusText={callStatus}
              errorText={voiceError}
              liveTranscriptLine={callTranscript}
              turns={voiceTurns}
              audioLevel={liveAudioLevel}
              isMuted={voiceMuted}
              isSpeakerMuted={voiceSpeakerMuted}
              hauntedMode={hauntedMode}
              onToggleHauntedMode={handleToggleHauntedMode}
              micDiagnostics={micDiagnostics}
              selectedMicDeviceId={selectedMicDeviceId}
              onSelectMicDevice={(deviceId) => {
                setSelectedMicDeviceId(deviceId);
                try {
                  localStorage.setItem("mayra_selected_mic_id", JSON.stringify(deviceId));
                } catch {}
                if (inVoiceCallRef.current) {
                  connectGeminiLive(voiceModelRef.current, languageRef.current);
                }
              }}
              onToggleMute={handleToggleMic}
              onToggleSpeakerMute={() => {
                setVoiceSpeakerMuted((prev) => {
                  const next = !prev;
                  voiceSpeakerMutedRef.current = next;
                  if (next) {
                    liveClientRef.current?.setOutputVolume(0);
                    if (audioRef.current) audioRef.current.volume = 0;
                    setCallStatus("Speaker muted");
                  } else {
                    const vol = voiceVolumeRef.current;
                    liveClientRef.current?.setOutputVolume(vol);
                    if (audioRef.current) audioRef.current.volume = vol;
                    setCallStatus(voiceMutedRef.current ? "Microphone muted" : "Listening to you...");
                  }
                  return next;
                });
              }}
              onInterrupt={handleInterruptCall}
              onStartSession={handleStartVoiceOrb}
              onClearError={() => setVoiceError("")}
              onSendTextCue={(cue) => {
                setCallTranscript(`You: ${cue}`);
                setVoiceTurns((prev) => [
                  ...prev,
                  {
                    id: `vt-u-${Date.now()}`,
                    role: "user",
                    text: cue,
                    timestamp: new Date().toISOString(),
                  },
                ]);
                const isInstantAction =
                  /^(?:play|chalao|bajao|open|kholo|launch)\s+/i.test(cue) ||
                  /\b(?:flipkart|amazon|youtube|song|gaana)\b/i.test(cue);
                if (liveClientRef.current?.isConnected() && !isInstantAction) {
                  syncLiveTurnToChatHistory("user", cue);
                  liveClientRef.current.sendTextPrompt(cue);
                } else {
                  setVoiceSessionState("PROCESSING");
                  setVoicePhase("thinking");
                  void sendMessage(cue);
                }
              }}
              onReplayLast={() => {
                if (lastSpokenReplyRef.current) {
                  void speakText(lastSpokenReplyRef.current, undefined, { bypassMute: true });
                } else {
                  handleTestVoice();
                }
              }}
              onEndConversation={() => {
                floatingPip.closePip();
                setPipOrbActive(false);
                handleEndVoiceCall();
              }}
              onToggleFloatingPip={async () => {
                if (floatingPip.isOpen()) {
                  floatingPip.closePip();
                  setPipOrbActive(false);
                } else {
                  const ok = await floatingPip.openPip();
                  setPipOrbActive(ok);
                }
              }}
              pipActive={pipOrbActive}
              language={language}
              onSelectLanguage={handleSelectLanguage}
              voiceModel={voiceModel}
              onSelectVoiceModel={handleSelectVoiceModelSync}
              onPreviewVoice={handleTestVoice}
              voiceModels={voiceModels}
              voiceSpeed={voiceSpeed}
              onChangeVoiceSpeed={setVoiceSpeed}
              voicePitch={voicePitch}
              onChangeVoicePitch={setVoicePitch}
              voiceVolume={voiceVolume}
              onChangeVoiceVolume={setVoiceVolume}
              onSendVideoFrame={(base64Jpeg) =>
                Boolean(liveClientRef.current?.sendVideoFrame(base64Jpeg))
              }
              onEmergencyStop={() => {
                handleInterruptCall();
                stopSpeaking();
                setCallStatus("Stopped by emergency STOP.");
              }}
              ttsFallbackNotice={ttsFallbackNotice}
              onDismissTtsFallback={() => setTtsFallbackNotice(null)}
              allowHunterBrowserFallback={allowHunterBrowserFallback}
              onToggleAllowHunterBrowserFallback={(enabled) => {
                setAllowHunterBrowserFallback(enabled);
                try { localStorage.setItem("mayra_hunter_browser_fallback_v1", enabled ? "1" : "0"); } catch {}
              }}
            />
          )}

          {activePage === "japan_dream" && (
            <JapanDreamView
              onSpeakJapanese={(txt) =>
                void speakText(txt, undefined, { language: "Japanese", bypassMute: true })
              }
              onPlaySong={(q) => {
                setActivePage("chat");
                void sendMessage(`Play ${q} song on YouTube`);
              }}
              onAskMayra={(p) => {
                setActivePage("chat");
                void sendMessage(p);
              }}
            />
          )}

          {activePage === "yuvahi" && (
            <YuvahiView onSpeak={(txt) => void speakText(txt)} />
          )}

          {activePage === "social_mode" && (
            <div className="overflow-y-auto h-full pr-1">
              <SocialMediaModeView />
            </div>
          )}

          {activePage === "myday" && (
            <MyLifeView
              sectionMode="myday"
              myLife={myLife}
              onUpdateMyLife={setMyLife}
              onAskMayraReport={(_period, prompt) => void sendMessage(prompt)}
            />
          )}

          {activePage === "goals" && (
            <MyLifeView
              sectionMode="goals"
              myLife={myLife}
              onUpdateMyLife={setMyLife}
              onAskMayraReport={(_period, prompt) => void sendMessage(prompt)}
            />
          )}

          {activePage === "activity" && (
            <SmartActivityView
              activities={activities}
              sessions={sessions}
              onLoadSession={(s) => {
                setActiveSessionId(s.id);
                setMessages(s.messages);
                setActivePage("chat");
              }}
              onNavigate={setActivePage}
              onClearActivities={() => setActivities([])}
            />
          )}

          {activePage === "productivity" && (
            <ProductivityCenterView
              productivity={productivity}
              routines={myLife.routines}
              onUpdateProductivity={setProductivity}
              onAskMayra={(p) => void sendMessage(p)}
              vault={vault}
              onUpdateVault={setVault}
            />
          )}

          {activePage === "linux" && (
            <LinuxDesktopCenterView
              onLogActivity={(title, detail, status) =>
                logActivity("command", title, detail, status, "linux")
              }
            />
          )}

          {activePage === "learning" && (
            <LearningCenterView
              subjects={learningSubjects}
              onUpdateSubjects={setLearningSubjects}
              onAskMayra={(p) => void sendMessage(p)}
            />
          )}

          {activePage === "intelligence" && (
            <MayraIntelligenceView
              provider={provider}
              geminiModel={geminiModel}
              groqModel={groqModel}
              geminiConfigured={effectiveGeminiConfigured}
              groqConfigured={effectiveGroqConfigured}
              language={language}
              voiceModel={voiceModel}
              memories={memories}
              permissions={permissions}
              osCapabilities={osCapabilities}
              onRefreshModels={refreshModels}
              onTestVoice={handleTestVoice}
              onCaptureScreenVision={() => void handleCaptureScreenVision()}
              onNavigate={setActivePage}
              vault={vault}
              onUpdateVault={setVault}
              onAskMayra={(p) => void sendMessage(p)}
            />
          )}

          {activePage === "automation" && (
            <AutomationCenterView
              workflows={workflows}
              runLogs={runLogs}
              onUpdateWorkflows={setWorkflows}
              onAddRunLog={(log) => {
                setRunLogs((prev) => [log, ...prev].slice(0, 60));
                logActivity(
                  "automation",
                  log.workflowName,
                  log.summary,
                  log.status === "failed" ? "error" : "ok",
                  "automation"
                );
              }}
            />
          )}

          {activePage === "files" && (
            <FileKnowledgeCenterView
              memories={memories}
              onAskMayra={(p) => void sendMessage(p)}
              onLogActivity={(title, detail, status) =>
                logActivity("file", title, detail, status, "files")
              }
              vault={vault}
              onUpdateVault={setVault}
              onKnowledgeDocsChange={setKnowledgeDocs}
              onAttachDocToChat={(docId) => {
                setSelectedKnowledgeDocIds((prev) =>
                  prev.includes(docId) ? prev : [...prev, docId]
                );
                setActivePage("chat");
              }}
            />
          )}

          {activePage === "commands" && (
            <PersonalCommandCenterView
              shortcuts={shortcuts}
              onUpdateShortcuts={setShortcuts}
              onAskMayra={(p) => void sendMessage(p)}
              onNavigate={setActivePage}
              onLogActivity={(title, detail, status) =>
                logActivity("command", title, detail, status, "commands")
              }
              vault={vault}
              onUpdateVault={setVault}
            />
          )}

          {activePage === "map" && (
            <MapsView
              language={language}
              initialQuery={mapInitialQuery}
              initialGroundedPlaces={mapInitialPlaces}
              userLocation={userLocation}
              onUpdateUserLocation={setUserLocation}
              onLogEvent={pushEvent}
            />
          )}

          {activePage === "help" && (
            <HelpFeedbackView
              shortcuts={keyboardShortcuts}
              onOpenAuthModal={() => {
                setAuthModalInitialMode("login");
                setAuthModalOpen(true);
              }}
              onReplayOnboarding={() => setOnboardingOpen(true)}
              currentTheme={studio.theme}
              currentLanguage={language}
              currentProvider={provider}
              geminiConfigured={effectiveGeminiConfigured}
              groqConfigured={effectiveGroqConfigured}
            />
          )}

          {activePage === "g_gmail" && (
            <GmailPage
              onAskMayra={(p) => void sendMessage(p)}
              onRunAiText={async (promptText) => {
                const devSettings = getMobileDeviceSettings();
                const hasAnyDeviceKey = Boolean(
                  devSettings.geminiApiKey.trim() || devSettings.groqApiKey.trim()
                );
                if (!hasConfiguredServer() || (!account && hasAnyDeviceKey)) {
                  const directRes = await streamDirectAiChat({
                    message: promptText,
                    provider,
                    geminiModel,
                    groqModel,
                    geminiApiKey: devSettings.geminiApiKey,
                    groqApiKey: devSettings.groqApiKey,
                    autoFailover,
                    language,
                    memories: [],
                    contacts: [],
                    history: [],
                    profile,
                  });
                  return directRes.response.trim();
                }

                const headers = await getAuthHeaders();
                const resp = await fetch("/api/chat", {
                  method: "POST",
                  credentials: "include",
                  headers: { ...headers, "Content-Type": "application/json" },
                  body: JSON.stringify({
                    message: promptText,
                    provider,
                    geminiModel,
                    groqModel,
                    language,
                    memories: [],
                    history: [],
                    profile,
                    contacts: [],
                    enableWebGrounding: false,
                    autoFailover,
                    desktopClientAvailable: false,
                  }),
                });
                const payload = (await resp.json().catch(() => ({}))) as {
                  response?: string;
                  error?: string;
                };
                if (!resp.ok || !payload.response) {
                  throw new Error(payload.error || `AI request failed (HTTP ${resp.status})`);
                }
                return payload.response.trim();
              }}
            />
          )}

          {activePage === "g_calendar" && (
            <CalendarPage onAskMayra={(p) => void sendMessage(p)} />
          )}

          {activePage === "g_drive" && (
            <DrivePage onAskMayra={(p) => void sendMessage(p)} />
          )}

          {activePage === "g_tasks" && (
            <TasksPage
              productivity={productivity}
              onUpdateProductivity={setProductivity}
              onAskMayra={(p) => void sendMessage(p)}
            />
          )}

          {activePage === "plugins" && (
            <PluginsPage
              onNavigate={handleNavigatePage}
              onAskMayraInChat={(promptWithMention) => void sendMessage(promptWithMention)}
              onRunScopedPluginPrompt={async (pluginId, promptText) => {
                const scopedTools = getSerializedPluginAiTools({ forcedPluginId: pluginId });
                const enabledDesk =
                  pluginId === "desktop" ? getEnabledDesktopToolNames() : [];
                const devSettings = getMobileDeviceSettings();
                const hasAnyDeviceKey = Boolean(
                  devSettings.geminiApiKey.trim() || devSettings.groqApiKey.trim()
                );
                if (!hasConfiguredServer() || (!account && hasAnyDeviceKey)) {
                  const directRes = await streamDirectAiChat({
                    message: promptText,
                    provider,
                    geminiModel,
                    groqModel,
                    geminiApiKey: devSettings.geminiApiKey,
                    groqApiKey: devSettings.groqApiKey,
                    autoFailover,
                    language,
                    memories: [],
                    contacts: [],
                    history: [],
                    profile,
                    forcedPluginId: pluginId,
                  });
                  return directRes.response.trim();
                }

                const authHeaders = await getAuthHeaders();
                const runScopedStream = async (
                  res: Response,
                  depth = 0
                ): Promise<string> => {
                  if (!res.body) return "";
                  const reader = res.body.getReader();
                  const decoder = new TextDecoder();
                  let buf = "";
                  let textAcc = "";
                  let finalResp = "";
                  let pendingCalls: {
                    sessionId: string;
                    calls: Array<{ id: string; name: string; args?: Record<string, unknown> }>;
                  } | null = null;

                  while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buf += decoder.decode(value, { stream: true });
                    let sep = buf.indexOf("\n\n");
                    while (sep !== -1) {
                      const raw = buf.slice(0, sep);
                      buf = buf.slice(sep + 2);
                      sep = buf.indexOf("\n\n");
                      let ev = "message";
                      let dl = "";
                      for (const line of raw.split("\n")) {
                        if (line.startsWith("event:")) ev = line.slice(6).trim();
                        if (line.startsWith("data:")) dl += line.slice(5).trim();
                      }
                      if (!dl) continue;
                      const parsed = JSON.parse(dl) as Record<string, unknown>;
                      if (ev === "delta" && typeof parsed.delta === "string") {
                        textAcc += parsed.delta;
                      } else if (
                        ev === "desktop_tool_calls" &&
                        typeof parsed.sessionId === "string" &&
                        Array.isArray(parsed.calls)
                      ) {
                        pendingCalls = {
                          sessionId: parsed.sessionId,
                          calls: parsed.calls as Array<{
                            id: string;
                            name: string;
                            args?: Record<string, unknown>;
                          }>,
                        };
                      } else if (ev === "done" && typeof parsed.response === "string") {
                        finalResp = parsed.response;
                      } else if (ev === "error") {
                        throw new Error(String(parsed.error || "Plugin command failed"));
                      }
                    }
                  }

                  if (pendingCalls && depth < 4) {
                    const results = [];
                    for (const call of pendingCalls.calls) {
                      const execOut = await executePluginToolCall(call.name, call.args || {});
                      results.push({
                        id: call.id,
                        name: call.name,
                        toolResponse: execOut.toolResponse,
                        action: execOut.action || {
                          type: "desktop_action",
                          title: call.name,
                          subtitle: execOut.summary || "Plugin tool executed",
                        },
                        screenshotBase64: execOut.screenshotBase64,
                        screenshotMime: execOut.screenshotMime,
                      });
                    }
                    const contRes = await fetch("/api/chat/desktop-continue", {
                      method: "POST",
                      credentials: "include",
                      headers: { ...authHeaders, "Content-Type": "application/json" },
                      body: JSON.stringify({ sessionId: pendingCalls.sessionId, results }),
                    });
                    if (!contRes.ok) throw new Error(`HTTP ${contRes.status}`);
                    return runScopedStream(contRes, depth + 1);
                  }
                  return (finalResp || textAcc).trim();
                };

                const streamRes = await fetch("/api/chat/stream", {
                  method: "POST",
                  credentials: "include",
                  headers: { ...authHeaders, "Content-Type": "application/json" },
                  body: JSON.stringify({
                    message: promptText,
                    provider,
                    geminiModel,
                    groqModel,
                    language,
                    memories: [],
                    history: [],
                    profile,
                    contacts: [],
                    enableWebGrounding: false,
                    autoFailover,
                    desktopClientAvailable: !isCapacitorAndroid(),
                    desktopHelperStatus: getDesktopHelperSnapshot().status,
                    forcedPluginId: pluginId,
                    activeClientTools: scopedTools,
                    enabledDesktopTools: enabledDesk,
                  }),
                });
                if (!streamRes.ok) {
                  throw new Error(`Plugin AI request failed (HTTP ${streamRes.status})`);
                }
                return runScopedStream(streamRes);
              }}
            />
          )}

          {activePage === "mission_control" && (
            <MissionControlView
              profile={profile}
              provider={provider}
              geminiModel={geminiModel}
              groqModel={groqModel}
              language={language}
              inVoiceCall={inVoiceCall}
              isSpeaking={isSpeaking}
              isStreaming={isThinking}
              audioLevel={clapLevel}
              helperConnected={desktopBridgeSnap.status === "connected"}
              geminiConfigured={geminiConfigured}
              groqConfigured={groqConfigured}
              projects={projects}
              memories={memories}
              myLife={myLife}
              sessions={sessions}
              accentColor={studio.customAccent || undefined}
              onNavigate={handleNavigatePage}
              onOpenScreenContext={() => setScreenContextOpen(true)}
              onAddMemory={(key, text, category, projectId) =>
                setMemories((prev) => [
                  {
                    id: `mem-${Date.now()}`,
                    key,
                    text,
                    category,
                    source: "manual",
                    projectId,
                    createdAt: new Date().toISOString().slice(0, 10),
                  },
                  ...prev,
                ])
              }
              onUpdateMemory={(id, patch) =>
                setMemories((prev) =>
                  prev.map((m) =>
                    m.id === id
                      ? { ...m, ...patch, updatedAt: new Date().toISOString().slice(0, 10) }
                      : m
                  )
                )
              }
              onDeleteMemory={(id) =>
                setMemories((prev) => prev.filter((m) => m.id !== id))
              }
              onFailoverProvider={() => {
                setProvider((prev) => (prev === "gemini" && groqConfigured ? "groq" : "gemini"));
                pushEvent("Switched active provider via Self-Healing failover");
              }}
              onResetVoiceSession={() => {
                stopSpeaking();
                endVoiceCallRef.current();
                pushEvent("Voice session reset via Self-Healing");
              }}
            />
          )}

          {activePage === "power_50" && (
            <PowerDeck50View
              hauntedMode={hauntedMode}
              onToggleHauntedMode={handleToggleHauntedMode}
              onExecuteFeature500={executePowerFeature500}
              onSpeakText={(txt) => void speakText(txt)}
              onRunPrompt={(prompt) => {
                setActivePage("chat");
                void sendMessage(prompt);
              }}
            />
          )}

          {activePage === "brain" && (
            <MayraBrainView
              aiName={profile.aiName}
              onNotify={(msg) => pushEvent(msg)}
              onOpenVoiceMode={() => handleStartVoiceOrb()}
            />
          )}

          {activePage === "agents_hub" && (
            <div className="space-y-4 overflow-y-auto h-full pr-1">
              <div className="mayra-card p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold flex items-center gap-2" style={{ color: "var(--m-text)" }}>
                    <Crown className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
                    <span>Multi-Agent Hub — Led by MAYRA</span>
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
                    Aap sirf MAYRA ko command do — wo automatic sahi specialist agent (HANA, ARIA, VAULT, SENTINEL, SAKURA, TITAN) ko kaam delegate karegi.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAgentsHubTab("agents")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      agentsHubTab === "agents" ? "mayra-accent-btn" : "mayra-panel"
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>MAYRA Leader &amp; Specialists</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentsHubTab("orchestrator")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      agentsHubTab === "orchestrator" ? "mayra-accent-btn" : "mayra-panel"
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    <span>Multi-Agent Orchestrator</span>
                  </button>
                </div>
              </div>
              <MultiAgentOrchestratorPanel
                mode={agentsHubTab}
                activeProvider={provider}
                geminiModel={geminiModel}
                groqModel={groqModel}
                language={language}
                profile={profile}
              />
            </div>
          )}

          {activePage === "docs_hub" && (
            <DocumentationHubView
              onNavigate={handleNavigatePage}
              onRunCommand={(cmd) => {
                setActivePage("chat");
                void sendMessage(cmd);
              }}
            />
          )}

          {activePage === "system_center" && (
            <SystemCenterView
              runLogs={runLogs}
              onNavigate={handleNavigatePage}
              onOpenSettingsTab={(tab) => {
                setInitialSettingsTab(tab);
                handleNavigatePage("settings");
              }}
              onNotify={(title, msg, priority) =>
                pushInboxNotification(title, msg, "system", priority || "normal", "system_center")
              }
            />
          )}

          {activePage === "admin" && <AdminCenterView />}

          {(activePage === "history" ||
            activePage === "memory" ||
            activePage === "projects" ||
            activePage === "profile" ||
            activePage === "settings" ||
            activePage === "integrations") && (
            <SubPages
              activePage={activePage}
              sessions={sessions}
              folders={folders}
              onLoadSession={handleLoadSession}
              onTogglePinSession={handleTogglePinSession}
              onToggleArchiveSession={handleToggleArchiveSession}
              onRenameSession={handleRenameSession}
              onMoveSessionFolder={handleMoveSessionFolder}
              onAssignSessionProject={handleAssignSessionProject}
              onDeleteSession={handleDeleteSession}
              onRestoreSession={handleRestoreSession}
              onEmptyTrash={handleEmptyTrash}
              onClearAllSessions={() => {
                setSessions([]);
                setActiveSessionId(null);
                setMessages([]);
              }}
              memories={memories}
              memoryEnabled={memoryEnabled}
              onToggleMemoryEnabled={setMemoryEnabled}
              onAddMemory={(key, text, category) =>
                setMemories((prev) => [
                  {
                    id: `mem-${Date.now()}`,
                    key,
                    text,
                    category,
                    source: "manual",
                    createdAt: new Date().toISOString().slice(0, 10),
                  },
                  ...prev,
                ])
              }
              onUpdateMemory={(id, key, text, category) =>
                setMemories((prev) =>
                  prev.map((m) => (m.id === id ? { ...m, key, text, category } : m))
                )
              }
              onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
              onImportMemoryJson={(items) => {
                const normalized: MemoryItem[] = items.map((m, idx) => ({
                  id: m.id || `mem-imp-${Date.now()}-${idx}`,
                  key: m.key || "imported_fact",
                  text: String(m.text || ""),
                  category: m.category || "Personal",
                  source: m.source || "manual",
                  createdAt: m.createdAt || new Date().toISOString().slice(0, 10),
                }));
                setMemories(normalized);
                pushEvent(`Imported ${normalized.length} JSON memory entries`);
              }}
              projects={projects}
              onAddProject={(title, description, stack) =>
                setProjects((prev) => [
                  {
                    id: `proj-${Date.now()}`,
                    title,
                    description: description || "Custom MAYRA workspace",
                    stack: stack || "Full-Stack",
                    status: "Active",
                  },
                  ...prev,
                ])
              }
              onDeleteProject={(id) => setProjects((prev) => prev.filter((p) => p.id !== id))}
              onUpdateProjects={setProjects}
              onStartChatInProject={handleStartChatInProject}
              learningSubjects={learningSubjects}
              onUpdateLearningSubjects={setLearningSubjects}
              onUpdateMyLife={setMyLife}
              onDownloadZip={handleDownloadZip}
              profile={profile}
              onUpdateProfile={setProfile}
              onOpenAvatarPreview={(url, label) => setAvatarPreview({ url, label })}
              initialSettingsTab={initialSettingsTab}
              startupPage={startupPage}
              onChangeStartupPage={setStartupPage}
              notificationsPrefs={notificationsPrefs}
              onUpdateNotificationsPrefs={setNotificationsPrefs}
              onTestNotification={fireCustomNotificationAlert}
              myLife={myLife}
              onResetStudio={() => {
                setStudio(DEFAULT_STUDIO_CONFIG);
                pushEvent("Reset Studio to Obsidian Gold defaults");
              }}
              provider={provider}
              onSelectProvider={setProvider}
              geminiModel={geminiModel}
              onSelectGeminiModel={setGeminiModel}
              groqModel={groqModel}
              onSelectGroqModel={setGroqModel}
              geminiModels={geminiModels}
              groqModels={groqModels}
              geminiConfigured={effectiveGeminiConfigured}
              groqConfigured={effectiveGroqConfigured}
              autoFailover={autoFailover}
              onToggleAutoFailover={setAutoFailover}
              onRefreshModels={refreshModels}
              language={language}
              onSelectLanguage={handleSelectLanguage}
              voiceModel={voiceModel}
              onSelectVoiceModel={handleSelectVoiceModelSync}
              voiceModels={voiceModels}
              voiceVolume={voiceVolume}
              onChangeVoiceVolume={setVoiceVolume}
              voiceSpeed={voiceSpeed}
              onChangeVoiceSpeed={setVoiceSpeed}
              voicePitch={voicePitch}
              onChangeVoicePitch={setVoicePitch}
              onTestVoice={handleTestVoice}
              onOpenVoiceMode={handleStartVoiceOrb}
              autoSpeak={autoSpeak}
              onToggleAutoSpeak={() => setAutoSpeak((prev) => !prev)}
              allowHunterBrowserFallback={allowHunterBrowserFallback}
              onToggleAllowHunterBrowserFallback={(enabled) => {
                setAllowHunterBrowserFallback(enabled);
                try { localStorage.setItem("mayra_hunter_browser_fallback_v1", enabled ? "1" : "0"); } catch {}
              }}
              wakeWordEnabled={wakeWordEnabled}
              onToggleWakeWord={setWakeWordEnabled}
              voicePersonality={voicePersonality}
              onUpdateVoicePersonality={setVoicePersonality}
              onSpeakSample={handleSpeakSample}
              onTestStartupVoice={handleTestStartupVoice}
              onTestSpokenNotification={handleTestSpokenNotification}
              gfMode={gfMode}
              onUpdateGfMode={(next) => {
                setGfMode(next);
                if (next.enabled && next.preferredVoice) {
                  setVoiceModel(next.preferredVoice);
                }
                pushEvent(next.enabled ? "Friendly Companion Mode enabled" : "Friendly Companion Mode disabled");
              }}
              integrations={integrations}
              onUpdateIntegrations={setIntegrations}
              onRunIntegrationTestPrompt={(p) => sendMessage(p)}
              permissions={permissions}
              osCapabilities={osCapabilities}
              onRequestPermission={requestOfficialPermission}
              onSetPermissionStatus={setPermissionStatus}
              studio={studio}
              onUpdateStudio={setStudio}
              voicePhase={voicePhase}
              onSelectTheme={handleSelectTheme}
              onSelectHackerAccent={handleSelectHackerAccent}
              onNavigate={handleNavigatePage}
              onOpenSettingsTab={(tab) => {
                setInitialSettingsTab(tab);
                handleNavigatePage("settings");
              }}
              keyboardShortcuts={keyboardShortcuts}
              onUpdateKeyboardShortcuts={setKeyboardShortcuts}
              onOpenAuthModal={() => setAuthModalOpen(true)}
              onReplayOnboarding={() => setOnboardingOpen(true)}
              visualSettings={visualSettings}
              onUpdateVisualSettings={handleUpdateVisualSettings}
              onTriggerVisualDemo={handleTriggerVisualDemo}
              onClearVisualOverlay={handleClearVisualOverlay}
              onRunVisualCommand={handleRunVisualCommand}
            />
          )}
          </div>
        </div>

        {/* Bottom Audio Waveform + Chat/Voice Input Dock (hidden inside full-workspace Voice Mode) */}
        {activePage !== "voice" && (
          <InputDock
            value={inputText}
            onChange={setInputText}
            onSend={() => sendMessage()}
            isThinking={isThinking}
            onStopGeneration={handleStopGeneration}
            isListening={isListening}
            isSpeaking={isSpeaking}
            wakeWordEnabled={wakeWordEnabled}
            onToggleWakeWord={() => setWakeWordEnabled((v) => !v)}
            onToggleMic={handleToggleMic}
            onStartVoiceOrb={handleStartVoiceOrb}
            transcribeStatus={transcribeStatus}
            transcribeSeconds={transcribeSeconds}
            lastTranscript={lastTranscript}
            transcribeError={transcribeError}
            onToggleTranscribeMic={handleToggleTranscribeMic}
            onCancelTranscribeMic={handleCancelTranscribeMic}
            onTranscribeAudioFile={handleTranscribeAudioFile}
            onClearTranscriptBanner={() => {
              setLastTranscript(null);
              setTranscribeError(null);
            }}
            attachedImagePreview={attachedImagePreview}
            attachedAttachmentName={attachedAttachmentName}
            attachedAttachmentMime={attachedImageMime}
            onAttachImage={handleAttachImage}
            onClearImage={() => {
              setAttachedImageBase64(null);
              setAttachedImageMime(null);
              setAttachedImagePreview(null);
              setAttachedAttachmentName(null);
            }}
            aiName={profile.aiName}
            inputStyle={studio.inputStyle}
            composerPaddingPx={studio.composerPaddingPx}
          />
        )}

        {activePage !== "voice" && (
          <MobileBottomNav
            activePage={activePage}
            onSelectPage={handleNavigatePage}
            onOpenDrawer={() => setMobileMenuOpen(true)}
          />
        )}
      </main>
      {/* DO.er-inspired floating desktop quick rail (real actions, non-overlapping on xl+) */}
      <aside
        aria-label="Quick Studio Actions"
        className="hidden xl:flex fixed right-3.5 top-1/2 -translate-y-1/2 z-30 flex-col gap-1.5 p-1.5 border shadow-xl backdrop-blur-md"
        style={{
          borderRadius: "calc(var(--m-radius) + 4px)",
          backgroundColor: "var(--m-surface-2)",
          borderColor: "var(--m-border)",
        }}
      >
        <button
          type="button"
          onClick={() => handleNavigatePage("yuvahi")}
          title="Open Yuvahi Gallery"
          aria-label="Open Yuvahi Gallery"
          className="w-9 h-9 flex items-center justify-center cursor-pointer transition-colors"
          style={{
            borderRadius: "var(--m-radius)",
            backgroundColor: activePage === "yuvahi" ? "var(--m-accent-soft)" : "transparent",
            color: activePage === "yuvahi" ? "var(--m-accent)" : "var(--m-text)",
          }}
        >
          <ImageIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setInitialSettingsTab("permissions");
            handleNavigatePage("settings");
          }}
          title="Automation Permissions"
          aria-label="Automation Permissions"
          className="w-9 h-9 flex items-center justify-center cursor-pointer transition-colors hover:opacity-100 opacity-85"
          style={{
            borderRadius: "var(--m-radius)",
            color: "var(--m-text)",
          }}
        >
          <ShieldCheck className="w-4 h-4" />
        </button>
        {desktopBridgeSnap.emergencyStopped ? (
          <button
            type="button"
            onClick={() => void desktopBridge.resume()}
            title="Resume Automation"
            aria-label="Resume Automation"
            className="w-9 h-9 flex items-center justify-center cursor-pointer text-emerald-400 hover:bg-emerald-500/15 transition-colors"
            style={{ borderRadius: "var(--m-radius)" }}
          >
            <Play className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => emergencyStopDesktopBridge("button")}
            title="Emergency Stop Automation"
            aria-label="Emergency Stop Automation"
            className="w-9 h-9 flex items-center justify-center cursor-pointer text-rose-400 hover:bg-rose-500/15 transition-colors"
            style={{ borderRadius: "var(--m-radius)" }}
          >
            <OctagonX className="w-4 h-4" />
          </button>
        )}
      </aside>
      <VisualOverlayPreview
        cursorEnabled={visualSettings.visual_cursor}
        cursorAnimation={visualSettings.cursor_animation}
        overlayEnabled={visualSettings.screen_overlay}
        explanationEnabled={visualSettings.visual_explanation}
        cursor={visualCursorState}
        shapes={visualShapes}
        card={visualCard}
        onDismissCard={handleClearVisualOverlay}
      />
      <MayraHudWidget
        visible={visualSettings.mini_hud}
        onToggleVisible={(next) => handleToggleVisualFeature("mini_hud", next)}
        settings={visualSettings}
        onToggleFeature={handleToggleVisualFeature}
        onTriggerDemoCursor={handleTriggerVisualDemo}
      />
      <MayraVirtualKeyboard
        visible={virtualKeyboardOpen}
        onClose={() => setVirtualKeyboardOpen(false)}
        onSendToChat={(txt) => void sendMessage(txt)}
        onCursorMove={(x, y, label) => {
          setVisualSettings((prev) => ({ ...prev, visual_cursor: true, cursor_animation: true }));
          setVisualCursorState({ visible: true, x, y, label });
        }}
      />
      <PhoneVisionModal
        open={phoneVisionOpen}
        onClose={() => setPhoneVisionOpen(false)}
        language={language}
        onAnalysisResult={(q, analysis, spoken) => {
          setMessages((prev) => [
            ...prev,
            { id: `u-cam-${Date.now()}`, role: "user", content: `[Phone Vision] ${q}`, timestamp: new Date().toISOString() },
            { id: `a-cam-${Date.now() + 1}`, role: "assistant", content: analysis, timestamp: new Date().toISOString() },
          ]);
          void speakText(spoken || analysis);
        }}
      />
      <FeatureGuideAndDoctor
        open={guideDoctorState.open}
        initialTab={guideDoctorState.tab}
        onClose={() => setGuideDoctorState((s) => ({ ...s, open: false }))}
        onTryCursor={handleTriggerVisualDemo}
        onOpenKeyboard={() => setVirtualKeyboardOpen(true)}
        onOpenVision={() => setPhoneVisionOpen(true)}
        onOpenVoices={() => setActivePage("voice")}
        onTryImageAnswer={() => {
          setActivePage("chat");
          void sendMessage("Taj Mahal kya hai aur photos dikhao");
        }}
      />
      <SmartWebShowcase
        state={smartShowcase}
        onClose={() => setSmartShowcase(null)}
        onSpeak={(text) => {
          void speakText(text);
        }}
        onChangeQuery={(nextQuery, mode) =>
          setSmartShowcase({ open: true, query: nextQuery, mode })
        }
      />
      {ttsFallbackNotice && activePage !== "voice" && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-[110] max-w-sm px-3 py-2 rounded-xl border border-amber-400/45 bg-amber-950/90 text-amber-100 text-[11px] flex items-center gap-2 shadow-xl"
        >
          <span className="truncate">{ttsFallbackNotice}</span>
          <button
            type="button"
            onClick={() => setTtsFallbackNotice(null)}
            className="text-amber-200 hover:text-white font-bold cursor-pointer shrink-0"
            aria-label="Dismiss voice notice"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
