import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  AudioLines,
  BarChart3,
  Bell,
  Blocks,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  Download,
  Ear,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  Folder,
  FolderOpen,
  GitBranch,
  Globe,
  Hand,
  Heart,
  KeyRound,
  Keyboard,
  Laptop,
  Lock,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Moon,
  Palette,
  Pencil,
  PictureInPicture2,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Smartphone,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import {
  ChatSession,
  CompanionPairing,
  ConversationFolder,
  CustomNotificationAlert,
  GeminiModelInfo,
  GfModeConfig,
  GroqModelInfo,
  HackerAccentId,
  IntegrationSettings,
  KeyboardShortcutMap,
  LanguageId,
  LearningSubject,
  MemoryItem,
  MobileDeviceSettings,
  MobilePerformancePreset,
  MyLifeState,
  NotificationSettings,
  OsCapabilities,
  PageId,
  PermissionEntry,
  PermissionKey,
  PermissionStatus,
  ProjectItem,
  ProviderId,
  ResponseStyleMode,
  SavedContact,
  SettingsCategoryId,
  StudioConfig,
  ThemeId,
  UsageSummary,
  UserKeysSummary,
  UserProfile,
  VoiceModelId,
  VoiceModelInfo,
  VoicePersonalitySettings,
  VoicePhase,
  WelcomeLanguage,
} from "../types/mayra";
import { DEFAULT_STUDIO_CONFIG, THEME_DEFINITIONS } from "../styles/themes";
import { CustomizationStudio } from "./CustomizationStudio";
import { JsonImportExportModal, JsonImportTarget } from "./JsonImportExportModal";
import { useAuth } from "../lib/authContext";
import {
  DEFAULT_HOSTED_SERVER_URL,
  getMobileDeviceSettings,
  hasConfiguredServer,
  isCapacitorNative,
  resolveApiUrl,
  saveMobileDeviceSettings,
  subscribeMobileDeviceSettings,
} from "../lib/mobileRuntime";
import { testDirectProviderConnection } from "../lib/directProviderClient";
import { DesktopHelperCard } from "./DesktopHelperCard";
import { GoogleWorkspacePanel } from "./GoogleWorkspacePanel";
import { CustomNotificationsPanel } from "./CustomNotificationsPanel";
import { ProviderManagerPanel } from "./ProviderManagerPanel";
import { VoicePersonalityPanel } from "./VoicePersonalityPanel";
import { VisualIntelligenceSettings } from "./VisualIntelligenceSettings";
import type { VisualFeatureFlags } from "../types/visualIntelligence";
import { exportChatSession, highlightMatchText } from "../lib/chatExport";

const DEFAULT_SHORTCUT_DEFAULTS: KeyboardShortcutMap = {
  newChat: "Ctrl+N",
  voiceMode: "Alt+V",
  openSettings: "Alt+S",
  commandPalette: "Ctrl+K",
  focusInput: "/",
  searchChats: "Ctrl+Shift+F",
  toggleSidebar: "Ctrl+B",
  toggleTheme: "Alt+T",
};

interface SubPagesProps {
  activePage: PageId;
  // History
  sessions: ChatSession[];
  folders?: ConversationFolder[];
  onLoadSession: (s: ChatSession) => void;
  onTogglePinSession: (id: string) => void;
  onToggleArchiveSession?: (id: string) => void;
  onRenameSession?: (id: string, title: string) => void;
  onMoveSessionFolder?: (id: string, folderId: string | null) => void;
  onAssignSessionProject?: (id: string, projectId: string | null) => void;
  onDeleteSession: (id: string, permanent?: boolean) => void;
  onRestoreSession?: (id: string) => void;
  onEmptyTrash?: () => void;
  onClearAllSessions: () => void;
  // Memory (JSON)
  memories: MemoryItem[];
  memoryEnabled: boolean;
  onToggleMemoryEnabled: (v: boolean) => void;
  onAddMemory: (key: string, text: string, cat: MemoryItem["category"]) => void;
  onUpdateMemory?: (id: string, key: string, text: string, cat: MemoryItem["category"]) => void;
  onDeleteMemory: (id: string) => void;
  onImportMemoryJson: (items: MemoryItem[]) => void;
  // Projects
  projects: ProjectItem[];
  onAddProject: (title: string, description: string, stack: string) => void;
  onDeleteProject: (id: string) => void;
  onUpdateProjects?: (next: ProjectItem[]) => void;
  onStartChatInProject?: (projectId: string) => void;
  onDownloadZip: () => void;
  // Learning & MyLife for JSON Import/Export
  learningSubjects?: LearningSubject[];
  onUpdateLearningSubjects?: (next: LearningSubject[]) => void;
  onUpdateMyLife?: (next: MyLifeState) => void;
  // Profile
  profile: UserProfile;
  onUpdateProfile: (p: UserProfile) => void;
  onOpenAvatarPreview: (url: string, label: string) => void;
  // Settings Categories & State
  initialSettingsTab?: SettingsCategoryId;
  startupPage: "dashboard" | "chat" | "myday";
  onChangeStartupPage: (page: "dashboard" | "chat" | "myday") => void;
  notificationsPrefs: NotificationSettings;
  onUpdateNotificationsPrefs: (next: NotificationSettings) => void;
  onTestNotification?: (alert: CustomNotificationAlert) => void;
  myLife: MyLifeState;
  onResetStudio: () => void;
  // Providers & Models
  provider: ProviderId;
  onSelectProvider: (p: ProviderId) => void;
  geminiModel: string;
  onSelectGeminiModel: (m: string) => void;
  groqModel: string;
  onSelectGroqModel: (m: string) => void;
  geminiModels: GeminiModelInfo[];
  groqModels: GroqModelInfo[];
  geminiConfigured: boolean;
  groqConfigured: boolean;
  autoFailover: boolean;
  onToggleAutoFailover: (v: boolean) => void;
  onRefreshModels?: () => void;
  // Voice & Language
  language: LanguageId;
  onSelectLanguage: (l: LanguageId) => void;
  voiceModel: VoiceModelId;
  onSelectVoiceModel: (v: VoiceModelId) => void;
  voiceModels: VoiceModelInfo[];
  voiceVolume: number;
  onChangeVoiceVolume: (v: number) => void;
  voiceSpeed: number;
  onChangeVoiceSpeed: (n: number) => void;
  voicePitch: number;
  onChangeVoicePitch: (n: number) => void;
  onTestVoice: (overrideVoiceId?: VoiceModelId) => void;
  onOpenVoiceMode: () => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  allowHunterBrowserFallback?: boolean;
  onToggleAllowHunterBrowserFallback?: (enabled: boolean) => void;
  wakeWordEnabled?: boolean;
  onToggleWakeWord?: (enabled: boolean) => void;
  voicePersonality?: VoicePersonalitySettings;
  onUpdateVoicePersonality?: (next: VoicePersonalitySettings) => void;
  onSpeakSample?: (text: string, sentenceLanguage?: WelcomeLanguage) => void;
  onTestStartupVoice?: () => void;
  onTestSpokenNotification?: () => void;
  gfMode?: GfModeConfig;
  onUpdateGfMode?: (next: GfModeConfig) => void;
  // Integrations & Permissions
  integrations: IntegrationSettings;
  onUpdateIntegrations: (next: IntegrationSettings) => void;
  onRunIntegrationTestPrompt: (prompt: string) => void;
  permissions?: PermissionEntry[];
  osCapabilities?: OsCapabilities | null;
  onRequestPermission?: (key: PermissionKey) => Promise<void> | void;
  onSetPermissionStatus?: (key: PermissionKey, status: PermissionStatus) => Promise<void> | void;
  // Studio / Appearance
  studio?: StudioConfig;
  onUpdateStudio?: (next: StudioConfig) => void;
  voicePhase?: VoicePhase;
  onSelectTheme?: (theme: ThemeId) => void;
  onSelectHackerAccent?: (accent: HackerAccentId) => void;
  onNavigate?: (page: PageId) => void;
  onOpenSettingsTab?: (tab: SettingsCategoryId) => void;
  // Platform Account & Shortcuts
  keyboardShortcuts?: KeyboardShortcutMap;
  onUpdateKeyboardShortcuts?: (next: KeyboardShortcutMap) => void;
  onOpenAuthModal?: () => void;
  onReplayOnboarding?: () => void;
  // Optional Visual Desktop Intelligence Settings
  visualSettings?: VisualFeatureFlags;
  onUpdateVisualSettings?: (next: VisualFeatureFlags) => void;
  onTriggerVisualDemo?: () => void;
  onClearVisualOverlay?: () => void;
  onRunVisualCommand?: (command: string) => string;
}

const SETTINGS_CATEGORIES: Array<{
  id: SettingsCategoryId;
  label: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: "general", label: "General", keywords: "language style startup models onboarding tour", icon: Settings },
  { id: "personalization", label: "Personalization", keywords: "name avatar logo greeting personality companion instructions", icon: Sparkles },
  { id: "appearance", label: "Design & Appearance", keywords: "theme dark light font density studio widgets layout colors banner", icon: Palette },
  { id: "providers", label: "AI Providers", keywords: "gemini groq api key byok failover model android apk mobile performance server", icon: Cpu },
  { id: "voice", label: "Voice & Speech", keywords: "voice volume speed pitch tts wake word orb", icon: AudioLines },
  { id: "voice_personality", label: "Voice Personality", keywords: "startup welcome greeting sentences 50 hindi hinglish english speed pitch", icon: Sparkles },
  { id: "memory", label: "Memory", keywords: "json auto-save context facts", icon: Brain },
  { id: "permissions", label: "Permissions", keywords: "os microphone camera screen accessibility binaries", icon: ShieldCheck },
  { id: "desktop_automation", label: "Desktop Automation", keywords: "companion python pairing token linux agent visual cursor overlay ocr hud screen vision", icon: Laptop },
  { id: "integrations", label: "Integrations", keywords: "web search youtube whatsapp contacts", icon: Blocks },
  { id: "notifications", label: "Notifications", keywords: "desktop reminders alert sound", icon: Bell },
  { id: "security", label: "Privacy & Security", keywords: "sessions password email verification delete account", icon: Lock },
  { id: "data", label: "Data Import & Export", keywords: "json backup restore zip clear reset", icon: Database },
  { id: "shortcuts", label: "Keyboard Shortcuts", keywords: "hotkeys keybindings ctrl alt", icon: Keyboard },
  { id: "usage", label: "Usage & Quotas", keywords: "tokens latency rate limit telemetry requests", icon: BarChart3 },
  { id: "diagnostics", label: "Diagnostics", keywords: "health test connectivity status check", icon: Activity },
];

const THEME_IDS: ThemeId[] = [
  "obsidian-luxe",
  "dark-dev",
  "ethical-hacker",
  "sakura",
  "enterprise",
];

export const SubPages: React.FC<SubPagesProps> = (props) => {
  const { activePage } = props;
  const { account, getAuthHeaders, refreshSession, signOutUser, emailDeliveryMode } = useAuth();
  const [historyFilter, setHistoryFilter] = useState("");
  const [historyTab, setHistoryTab] = useState<"all" | "pinned" | "archived" | "trash">("all");
  const [historyFolderFilter, setHistoryFolderFilter] = useState<string>("");
  const [renamingHistoryId, setRenamingHistoryId] = useState<string | null>(null);
  const [renameHistoryDraft, setRenameHistoryDraft] = useState("");
  const [memoryKey, setMemoryKey] = useState("");
  const [memoryText, setMemoryText] = useState("");
  const [memoryCategory, setMemoryCategory] = useState<MemoryItem["category"]>("Personal");
  const [showJsonView, setShowJsonView] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editMemoryKey, setEditMemoryKey] = useState("");
  const [editMemoryText, setEditMemoryText] = useState("");
  const [editMemoryCategory, setEditMemoryCategory] = useState<MemoryItem["category"]>("Personal");

  const [projectTitle, setProjectTitle] = useState("");
  const [projectDesc, setProjectDesc] = useState("");
  const [projectStack, setProjectStack] = useState("TypeScript + Python");
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [projectFileInputName, setProjectFileInputName] = useState("");
  const [jsonModalTarget, setJsonModalTarget] = useState<JsonImportTarget | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  // Profile View / Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState<UserProfile>(props.profile);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  // Settings Category, Search & Backend Panel State
  const [settingsTab, setSettingsTab] = useState<SettingsCategoryId>(
    props.initialSettingsTab || "general"
  );
  const [settingsSearch, setSettingsSearch] = useState("");
  const [lastNonZeroVolume, setLastNonZeroVolume] = useState<number>(
    props.voiceVolume > 0 ? props.voiceVolume : 1.0
  );
  const [confirmAction, setConfirmAction] = useState<"clear_chats" | "reset_studio" | null>(null);
  const [dataMsg, setDataMsg] = useState<string | null>(null);

  // Encrypted BYOK & On-Device Mobile API Keys
  const [keysSummary, setKeysSummary] = useState<UserKeysSummary | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [groqKeyInput, setGroqKeyInput] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showGroqKey, setShowGroqKey] = useState(false);
  const [keysStatusMsg, setKeysStatusMsg] = useState<string | null>(null);
  const [savingKeys, setSavingKeys] = useState(false);
  const [mobileSettings, setMobileSettings] = useState<MobileDeviceSettings>(() =>
    getMobileDeviceSettings()
  );
  const [serverUrlInput, setServerUrlInput] = useState<string>(
    () => getMobileDeviceSettings().serverBaseUrl
  );
  const [serverTestMsg, setServerTestMsg] = useState<string | null>(null);
  const [apkStatus, setApkStatus] = useState<{
    available: boolean;
    filename: string;
    sizeBytes: number;
    updatedAt: string | null;
  } | null>(null);

  // Desktop Companion Pairings
  const [pairings, setPairings] = useState<CompanionPairing[]>([]);
  const [pairingDeviceName, setPairingDeviceName] = useState("Kali Linux Desktop");
  const [newPairingToken, setNewPairingToken] = useState<string | null>(null);
  const [pairingMsg, setPairingMsg] = useState<string | null>(null);

  // Security Sessions, Password & Deletion
  const [authSessionsList, setAuthSessionsList] = useState<
    Array<{ id: number; userAgent: string; ip: string; lastActiveAt: string; current: boolean }>
  >([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletionReasonInput, setDeletionReasonInput] = useState("");

  // Usage & Diagnostics
  const [usageSummary, setUsageSummary] = useState<UsageSummary | null>(null);
  const [diagResults, setDiagResults] = useState<
    Array<{ name: string; ok: boolean; detail: string; latencyMs?: number }>
  >([]);
  const [diagRunning, setDiagRunning] = useState(false);
  const [shortcutFilter, setShortcutFilter] = useState("");
  const [updateStatus, setUpdateStatus] = useState<{
    appVersion: string;
    gitBranch: string;
    gitCommit: string;
    gitClean: boolean;
    backups: string[];
  } | null>(null);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  // Contacts state for Integrations page
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactNotes, setContactNotes] = useState("");
  const [contactTrusted, setContactTrusted] = useState(false);

  // Allowed Directories (File Access Scope)
  const [allowedDirs, setAllowedDirs] = useState<string[]>([]);
  const [defaultAllowedRoots, setDefaultAllowedRoots] = useState<string[]>([]);
  const [newAllowedDir, setNewAllowedDir] = useState("");
  const [allowedDirMsg, setAllowedDirMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadingAllowedDirs, setLoadingAllowedDirs] = useState(false);

  useEffect(() => {
    if (props.initialSettingsTab) {
      setSettingsTab(props.initialSettingsTab);
    }
  }, [props.initialSettingsTab]);

  useEffect(() => {
    if (!isEditingProfile) {
      setProfileDraft(props.profile);
    }
  }, [props.profile, isEditingProfile]);

  useEffect(() => {
    return subscribeMobileDeviceSettings((s) => {
      setMobileSettings(s);
      setServerUrlInput(s.serverBaseUrl);
    });
  }, []);

  const filteredSettingsCategories = useMemo(() => {
    const q = settingsSearch.trim().toLowerCase();
    if (!q) return SETTINGS_CATEGORIES;
    return SETTINGS_CATEGORIES.filter(
      (c) => c.label.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q)
    );
  }, [settingsSearch]);

  const fetchKeysSummary = useCallback(async () => {
    if (!account) {
      setKeysSummary(null);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/keys", { credentials: "include", headers });
      if (res.ok) {
        setKeysSummary((await res.json()) as UserKeysSummary);
      }
    } catch {}
  }, [account, getAuthHeaders]);

  const fetchPairings = useCallback(async () => {
    if (!account) {
      setPairings([]);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/companion/pairing", { credentials: "include", headers });
      if (res.ok) {
        const data = (await res.json()) as { pairings?: CompanionPairing[] };
        setPairings(data.pairings || []);
      }
    } catch {}
  }, [account, getAuthHeaders]);

  const fetchAllowedDirs = useCallback(async () => {
    setLoadingAllowedDirs(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(resolveApiUrl("/api/files/allowed-dirs"), {
        credentials: "include",
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          directories?: string[];
          defaultRoots?: string[];
        };
        setAllowedDirs(Array.isArray(data.directories) ? data.directories : []);
        setDefaultAllowedRoots(Array.isArray(data.defaultRoots) ? data.defaultRoots : []);
      }
    } catch {
      // Ignore transient offline error
    } finally {
      setLoadingAllowedDirs(false);
    }
  }, [getAuthHeaders]);

  const saveAllowedDirsList = async (nextDirs: string[], label: string) => {
    setAllowedDirMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(resolveApiUrl("/api/files/allowed-dirs"), {
        method: "PUT",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ directories: nextDirs }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        directories?: string[];
        rejected?: Array<{ path: string; reason: string }>;
      };
      if (!res.ok) {
        setAllowedDirMsg({ ok: false, text: data.error || `HTTP ${res.status}` });
        return;
      }
      setAllowedDirs(Array.isArray(data.directories) ? data.directories : []);
      if (Array.isArray(data.rejected) && data.rejected.length > 0) {
        setAllowedDirMsg({
          ok: false,
          text: data.rejected.map((r) => `${r.path}: ${r.reason}`).join(" | "),
        });
      } else {
        setAllowedDirMsg({ ok: true, text: label });
      }
    } catch (err) {
      setAllowedDirMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to save allowed directories.",
      });
    }
  };

  useEffect(() => {
    if (props.activePage === "settings" && settingsTab === "permissions") {
      void fetchAllowedDirs();
    }
  }, [props.activePage, settingsTab, fetchAllowedDirs]);

  const fetchAuthSessions = useCallback(async () => {
    if (!account) {
      setAuthSessionsList([]);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/auth/sessions", { credentials: "include", headers });
      if (res.ok) {
        const data = (await res.json()) as {
          sessions?: Array<{
            id: number;
            userAgent: string;
            ip: string;
            lastActiveAt: string;
            current: boolean;
          }>;
        };
        setAuthSessionsList(data.sessions || []);
      }
    } catch {}
  }, [account, getAuthHeaders]);

  const fetchUsageSummary = useCallback(async () => {
    if (!account) {
      setUsageSummary(null);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/usage", { credentials: "include", headers });
      if (res.ok) {
        setUsageSummary((await res.json()) as UsageSummary);
      }
    } catch {}
  }, [account, getAuthHeaders]);

  const fetchApkStatus = useCallback(async () => {
    try {
      const res = await fetch(resolveApiUrl("/api/android/apk-status"));
      if (res.ok) {
        setApkStatus(
          (await res.json()) as {
            available: boolean;
            filename: string;
            sizeBytes: number;
            updatedAt: string | null;
          }
        );
      }
    } catch {
      // Ignore standalone offline check error
    }
  }, []);

  const fetchUpdateStatus = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/system/update-status", { credentials: "include", headers });
      if (res.ok) {
        setUpdateStatus(await res.json());
      }
    } catch {
      // Ignore offline check
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    if (activePage !== "settings") return;
    if (settingsTab === "providers") {
      void fetchKeysSummary();
      void fetchApkStatus();
    }
    if (settingsTab === "desktop_automation") void fetchPairings();
    if (settingsTab === "security") void fetchAuthSessions();
    if (settingsTab === "usage") void fetchUsageSummary();
    if (settingsTab === "diagnostics") void fetchUpdateStatus();
  }, [
    activePage,
    settingsTab,
    fetchKeysSummary,
    fetchApkStatus,
    fetchPairings,
    fetchAuthSessions,
    fetchUsageSummary,
    fetchUpdateStatus,
  ]);

  const maskKeyPreview = (raw: string) => {
    const k = raw.trim();
    if (!k) return "";
    if (k.length <= 8) return "••••••••";
    return `${k.slice(0, 4)}•••••${k.slice(-4)}`;
  };

  const runConnectivityTest = async (prov: ProviderId) => {
    setTestResult(`Testing ${prov.toUpperCase()}...`);
    const devKey =
      prov === "gemini"
        ? geminiKeyInput.trim() || mobileSettings.geminiApiKey.trim()
        : groqKeyInput.trim() || mobileSettings.groqApiKey.trim();
    const targetModel = prov === "gemini" ? props.geminiModel : props.groqModel;

    if (devKey && (!hasConfiguredServer() || !account)) {
      const res = await testDirectProviderConnection({
        provider: prov,
        model: targetModel,
        apiKey: devKey,
      });
      if (res.ok) {
        setTestResult(
          `${prov.toUpperCase()} (${res.model}) connected directly (${res.latencyMs}ms · device key).`
        );
      } else {
        setTestResult(`${prov.toUpperCase()} error: ${res.error}`);
      }
      return;
    }

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/test-provider", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: prov,
          model: targetModel,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setTestResult(
          `${prov.toUpperCase()} (${data.model}) connected (${data.latencyMs ?? "--"}ms · ${data.source || "env"}).`
        );
      } else if (devKey) {
        const direct = await testDirectProviderConnection({
          provider: prov,
          model: targetModel,
          apiKey: devKey,
        });
        setTestResult(
          direct.ok
            ? `${prov.toUpperCase()} (${direct.model}) connected directly (${direct.latencyMs}ms · device key).`
            : `${prov.toUpperCase()} error: ${direct.error}`
        );
      } else {
        setTestResult(`${prov.toUpperCase()} error: ${data.error}`);
      }
    } catch {
      if (devKey) {
        const direct = await testDirectProviderConnection({
          provider: prov,
          model: targetModel,
          apiKey: devKey,
        });
        setTestResult(
          direct.ok
            ? `${prov.toUpperCase()} (${direct.model}) connected directly (${direct.latencyMs}ms · device key).`
            : `${prov.toUpperCase()} error: ${direct.error}`
        );
      } else {
        setTestResult(`Server unreachable for ${prov.toUpperCase()}.`);
      }
    }
  };

  const handleSaveByokKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    const gKey = geminiKeyInput.trim();
    const qKey = groqKeyInput.trim();
    if (!gKey && !qKey) return;
    setSavingKeys(true);
    setKeysStatusMsg(null);
    try {
      await saveMobileDeviceSettings({
        ...(gKey ? { geminiApiKey: gKey } : {}),
        ...(qKey ? { groqApiKey: qKey } : {}),
      });

      let cloudSynced = false;
      if (account && hasConfiguredServer()) {
        try {
          const authHeaders = await getAuthHeaders();
          const res = await fetch("/api/keys", {
            method: "PUT",
            credentials: "include",
            headers: { ...authHeaders, "Content-Type": "application/json" },
            body: JSON.stringify({
              geminiKey: gKey || undefined,
              groqKey: qKey || undefined,
            }),
          });
          if (res.ok) {
            cloudSynced = true;
            await fetchKeysSummary();
          }
        } catch {
          // Device save already succeeded
        }
      }

      setGeminiKeyInput("");
      setGroqKeyInput("");
      setKeysStatusMsg(
        cloudSynced
          ? "Keys saved on this device AND encrypted in your MAYRA Cloud vault."
          : "API key(s) saved on this device for direct Gemini / Groq calls."
      );
      props.onRefreshModels?.();
    } catch (err: unknown) {
      setKeysStatusMsg(err instanceof Error ? err.message : "Failed to save API keys.");
    } finally {
      setSavingKeys(false);
    }
  };

  const handleDeleteByokKey = async (prov: ProviderId) => {
    try {
      await saveMobileDeviceSettings(
        prov === "gemini" ? { geminiApiKey: "" } : { groqApiKey: "" }
      );
      if (account && hasConfiguredServer()) {
        const authHeaders = await getAuthHeaders();
        await fetch(`/api/keys/${prov}`, {
          method: "DELETE",
          credentials: "include",
          headers: authHeaders,
        }).catch(() => {});
        await fetchKeysSummary();
      }
      setKeysStatusMsg(`Removed ${prov.toUpperCase()} key.`);
      props.onRefreshModels?.();
    } catch {}
  };

  const handleSaveServerUrl = async (customUrl?: string) => {
    const nextUrl = customUrl !== undefined ? customUrl : serverUrlInput;
    const saved = await saveMobileDeviceSettings({ serverBaseUrl: nextUrl });
    setServerUrlInput(saved.serverBaseUrl);
    setServerTestMsg(
      saved.serverBaseUrl
        ? `Connected server URL set to ${saved.serverBaseUrl}`
        : "Standalone mode active (runs directly with pasted API keys)."
    );
    props.onRefreshModels?.();
  };

  const handleTestServerConnection = async () => {
    const candidate = serverUrlInput.trim().replace(/\/+$/, "");
    if (!candidate && isCapacitorNative()) {
      setServerTestMsg("Standalone mode: no server URL configured.");
      return;
    }
    setServerTestMsg("Testing server health...");
    try {
      const target = candidate
        ? `${/^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`}/api/health`
        : resolveApiUrl("/api/health");
      const res = await fetch(target);
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; db?: string };
      if (res.ok && data.ok) {
        setServerTestMsg(`Server online (DB: ${data.db || "ok"}).`);
      } else {
        setServerTestMsg(`Server responded with HTTP ${res.status}.`);
      }
    } catch {
      setServerTestMsg("Could not reach server URL. Standalone device keys still work offline from backend.");
    }
  };

  const handleDownloadAndroidBundle = () => {
    const url = resolveApiUrl("/api/android/download-bundle");
    const link = document.createElement("a");
    link.href = url;
    link.download = "mayra-ai-android-studio.zip";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCreatePairing = async (e: React.FormEvent) => {
    e.preventDefault();
    setPairingMsg(null);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/companion/pairing", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceName: pairingDeviceName.trim() || "Linux Desktop",
          platform: "linux",
        }),
      });
      const data = (await res.json()) as { pairingToken?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to create pairing");
      setNewPairingToken(data.pairingToken || null);
      setPairingMsg("Pairing token generated. Copy it once to launch your Python companion.");
      await fetchPairings();
    } catch (err: unknown) {
      setPairingMsg(err instanceof Error ? err.message : "Failed to create pairing.");
    }
  };

  const handleRevokePairing = async (id: number) => {
    try {
      const authHeaders = await getAuthHeaders();
      await fetch(`/api/companion/pairing/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: authHeaders,
      });
      await fetchPairings();
    } catch {}
  };

  const handleRunDiagnostics = async () => {
    setDiagRunning(true);
    const out: Array<{ name: string; ok: boolean; detail: string; latencyMs?: number }> = [];
    const authHeaders = await getAuthHeaders();
    const checkGet = async (label: string, url: string) => {
      const t0 = performance.now();
      try {
        const res = await fetch(url, { credentials: "include", headers: authHeaders });
        const ms = Math.round(performance.now() - t0);
        out.push({
          name: label,
          ok: res.ok,
          detail: res.ok ? `HTTP ${res.status} OK` : `HTTP ${res.status}`,
          latencyMs: ms,
        });
      } catch (err: unknown) {
        out.push({
          name: label,
          ok: false,
          detail: err instanceof Error ? err.message : "Network error",
        });
      }
    };

    await checkGet("System & Database Health (/api/health)", "/api/health");
    await checkGet("Auth & Announcements (/api/auth/me)", "/api/auth/me");
    await checkGet("Models Catalog (/api/models)", "/api/models");
    out.push({
      name: "Email Delivery Mode (SMTP)",
      ok: true,
      detail:
        emailDeliveryMode === "production_smtp"
          ? "Production SMTP Active"
          : "Development Preview Mode (SMTP_HOST unset)",
    });
    if (account) {
      await checkGet("Encrypted Key Vault (/api/keys)", "/api/keys");
      await checkGet("Usage Analytics (/api/usage)", "/api/usage");
      await checkGet("Companion Pairings (/api/companion/pairing)", "/api/companion/pairing");
    }
    for (const prov of ["gemini", "groq"] as ProviderId[]) {
      const devKey =
        prov === "gemini" ? mobileSettings.geminiApiKey.trim() : mobileSettings.groqApiKey.trim();
      const targetModel = prov === "gemini" ? props.geminiModel : props.groqModel;
      if (devKey && !hasConfiguredServer()) {
        const direct = await testDirectProviderConnection({
          provider: prov,
          model: targetModel,
          apiKey: devKey,
        });
        out.push({
          name: `${prov.toUpperCase()} Direct Device Inference`,
          ok: direct.ok,
          detail: direct.ok ? `${direct.model} (device key)` : String(direct.error || "Failed"),
          latencyMs: direct.latencyMs,
        });
        continue;
      }
      const t0 = performance.now();
      try {
        const res = await fetch("/api/test-provider", {
          method: "POST",
          credentials: "include",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: prov,
            model: targetModel,
          }),
        });
        const data = await res.json();
        out.push({
          name: `${prov.toUpperCase()} Inference`,
          ok: Boolean(data.ok),
          detail: data.ok
            ? `${data.model} (${data.source || "env"})`
            : String(data.error || "Check failed"),
          latencyMs: Number(data.latencyMs || Math.round(performance.now() - t0)),
        });
      } catch {
        out.push({ name: `${prov.toUpperCase()} Inference`, ok: false, detail: "Unreachable" });
      }
    }
    setDiagResults(out);
    setDiagRunning(false);
  };

  // ==================== CHAT HISTORY ====================
  if (activePage === "history") {
    const foldersList = props.folders || [];
    const sorted = [...props.sessions].sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    const q = historyFilter.trim().toLowerCase();
    const trashCount = props.sessions.filter((s) => Boolean(s.deletedAt)).length;
    const feedbackCounts = props.sessions.reduce(
      (acc, s) => {
        for (const m of s.messages) {
          if (m.feedback?.rating === "helpful") acc.helpful += 1;
          if (m.feedback?.rating === "not_helpful") acc.notHelpful += 1;
        }
        return acc;
      },
      { helpful: 0, notHelpful: 0 }
    );

    const filtered = sorted
      .map((s) => {
        const isTrashed = Boolean(s.deletedAt);
        if (historyTab === "trash") {
          if (!isTrashed) return null;
        } else {
          if (isTrashed) return null;
          if (historyTab === "archived" && !s.archived) return null;
          if (historyTab === "pinned" && (!s.pinned || s.archived)) return null;
          if (historyTab === "all" && s.archived) return null;
        }
        if (historyFolderFilter && s.folderId !== historyFolderFilter) return null;
        if (!q) return { session: s, snippet: "" };
        const titleHit = s.title.toLowerCase().includes(q);
        let snippet = "";
        for (const m of s.messages) {
          const idx = m.content.toLowerCase().indexOf(q);
          if (idx >= 0) {
            const start = Math.max(0, idx - 32);
            const end = Math.min(m.content.length, idx + q.length + 68);
            snippet = (start > 0 ? "..." : "") + m.content.slice(start, end) + (end < m.content.length ? "..." : "");
            break;
          }
        }
        if (!titleHit && !snippet) return null;
        return { session: s, snippet };
      })
      .filter((x): x is { session: ChatSession; snippet: string } => Boolean(x));

    return (
      <div className="space-y-4 overflow-y-auto h-full pr-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Chat History &amp; Archive</h2>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Search across messages, organize with folders, export transcripts, or restore from trash · Feedback: {feedbackCounts.helpful} helpful · {feedbackCounts.notHelpful} needs work
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              placeholder="Search titles & message text..."
              className="mayra-input px-3 py-2 text-xs min-w-[200px]"
            />
            {foldersList.length > 0 && (
              <select
                value={historyFolderFilter}
                onChange={(e) => setHistoryFolderFilter(e.target.value)}
                className="mayra-input px-3 py-2 text-xs"
              >
                <option value="">All Folders</option>
                {foldersList.map((f) => (
                  <option key={f.id} value={f.id}>
                    Folder: {f.name}
                  </option>
                ))}
              </select>
            )}
            {historyTab === "trash" && trashCount > 0 && props.onEmptyTrash && (
              <button
                type="button"
                onClick={props.onEmptyTrash}
                className="mayra-card px-3 py-2 text-xs font-semibold text-rose-400 cursor-pointer"
              >
                Empty Trash ({trashCount})
              </button>
            )}
            {props.sessions.length > 0 && (
              <button
                type="button"
                onClick={props.onClearAllSessions}
                className="mayra-card px-3 py-2 text-xs font-semibold text-rose-400 cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: "all", label: "Active" },
              { id: "pinned", label: "Pinned" },
              { id: "archived", label: "Archived" },
              { id: "trash", label: `Trash (${trashCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setHistoryTab(t.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                historyTab === t.id ? "mayra-accent-btn" : "mayra-card opacity-80 hover:opacity-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="mayra-card p-5">
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              No conversations match this filter. Start chatting or adjust your search query.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map(({ session: s, snippet }) => {
              const titleParts = highlightMatchText(s.title, historyFilter);
              const snippetParts = snippet ? highlightMatchText(snippet, historyFilter) : [];
              const folderObj = foldersList.find((f) => f.id === s.folderId);
              const projObj = props.projects.find((p) => p.id === s.projectId);

              return (
                <div key={s.id} className="mayra-card p-4 flex flex-wrap items-center justify-between gap-3">
                  {renamingHistoryId === s.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (renameHistoryDraft.trim()) props.onRenameSession?.(s.id, renameHistoryDraft.trim());
                        setRenamingHistoryId(null);
                      }}
                      className="flex-1 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameHistoryDraft}
                        onChange={(e) => setRenameHistoryDraft(e.target.value)}
                        className="mayra-input flex-1 px-3 py-1.5 text-xs"
                      />
                      <button type="submit" className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingHistoryId(null)}
                        className="mayra-panel px-2.5 py-1.5 text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => props.onLoadSession(s)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div
                        className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular"
                        style={{ color: "var(--m-accent)" }}
                      >
                        <span>{new Date(s.updatedAt).toLocaleString()}</span>
                        <span>·</span>
                        <span>{s.messages.length} msgs</span>
                        {folderObj && <span>· Folder: {folderObj.name}</span>}
                        {projObj && <span>· Project: {projObj.title}</span>}
                        {s.parentConversationId && (
                          <span className="inline-flex items-center gap-1">
                            · <GitBranch className="w-3 h-3" /> {s.branchLabel || "Branch"}
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-sm truncate mt-0.5">
                        {titleParts.map((part, i) =>
                          part.hit ? (
                            <mark key={i} className="bg-amber-400/35 text-inherit rounded px-0.5">
                              {part.text}
                            </mark>
                          ) : (
                            <React.Fragment key={i}>{part.text}</React.Fragment>
                          )
                        )}
                      </div>
                      {snippetParts.length > 0 && (
                        <div className="text-xs mt-1 truncate" style={{ color: "var(--m-muted)" }}>
                          {snippetParts.map((part, i) =>
                            part.hit ? (
                              <mark key={i} className="bg-amber-400/35 text-inherit rounded px-0.5">
                                {part.text}
                              </mark>
                            ) : (
                              <React.Fragment key={i}>{part.text}</React.Fragment>
                            )
                          )}
                        </div>
                      )}
                    </button>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {!s.deletedAt ? (
                      <>
                        {props.onRenameSession && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingHistoryId(s.id);
                              setRenameHistoryDraft(s.title);
                            }}
                            className="p-2 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                            title="Rename"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => props.onTogglePinSession(s.id)}
                          className={`p-2 rounded-lg cursor-pointer ${
                            s.pinned ? "text-amber-400" : "opacity-60 hover:opacity-100"
                          }`}
                          title="Pin session"
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        {props.onToggleArchiveSession && (
                          <button
                            type="button"
                            onClick={() => props.onToggleArchiveSession?.(s.id)}
                            className="p-2 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
                            title={s.archived ? "Unarchive" : "Archive"}
                          >
                            {s.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                          </button>
                        )}
                        {foldersList.length > 0 && props.onMoveSessionFolder && (
                          <select
                            value={s.folderId || ""}
                            onChange={(e) => props.onMoveSessionFolder?.(s.id, e.target.value || null)}
                            className="mayra-input px-2 py-1 text-[11px]"
                            aria-label="Move session to folder"
                          >
                            <option value="">No Folder</option>
                            {foldersList.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => exportChatSession(s, "md")}
                          className="mayra-panel px-2 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          title="Export Markdown"
                        >
                          <Download className="w-3 h-3" />
                          <span>MD</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportChatSession(s, "pdf")}
                          className="mayra-panel px-2 py-1 text-[11px] font-semibold cursor-pointer"
                          title="Print / PDF"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onDeleteSession(s.id, false)}
                          className="p-2 rounded-lg opacity-60 hover:text-rose-400 cursor-pointer"
                          title="Move to trash"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        {props.onRestoreSession && (
                          <button
                            type="button"
                            onClick={() => props.onRestoreSession?.(s.id)}
                            className="mayra-panel px-2.5 py-1 text-xs font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => props.onDeleteSession(s.id, true)}
                          className="mayra-panel px-2.5 py-1 text-xs font-semibold text-rose-300 cursor-pointer"
                        >
                          Delete Forever
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ==================== MEMORY ====================
  if (activePage === "memory") {
    const exportJson = () => {
      const blob = new Blob([JSON.stringify(props.memories, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mayra-memory.json";
      a.click();
      URL.revokeObjectURL(url);
    };

    const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.target?.result || "[]"));
          if (Array.isArray(parsed)) {
            props.onImportMemoryJson(parsed);
          }
        } catch {}
      };
      reader.readAsText(file);
      e.target.value = "";
    };

    return (
      <div className="space-y-4 overflow-y-auto h-full pr-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Auto-Saving JSON Memory</h2>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Facts you share in chat or voice are stored here as structured JSON ({props.memoryEnabled ? "Auto-capture active" : "Auto-capture paused in Settings"}).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowJsonView((v) => !v)}
              className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>{showJsonView ? "Card View" : "JSON View"}</span>
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <label className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
              <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!memoryText.trim()) return;
            props.onAddMemory(memoryKey.trim() || "custom_fact", memoryText.trim(), memoryCategory);
            setMemoryKey("");
            setMemoryText("");
          }}
          className="mayra-card p-3 flex flex-wrap gap-2"
        >
          <select
            value={memoryCategory}
            onChange={(e) => setMemoryCategory(e.target.value as MemoryItem["category"])}
            className="mayra-input px-3 py-2 text-xs"
          >
            <option value="Personal">Personal</option>
            <option value="Coding">Coding</option>
            <option value="Preferences">Preferences</option>
            <option value="Work">Work</option>
          </select>
          <input
            type="text"
            value={memoryKey}
            onChange={(e) => setMemoryKey(e.target.value)}
            placeholder="Key (e.g. favorite_lang)"
            className="mayra-input w-40 px-3 py-2 text-xs font-mono-tabular"
          />
          <input
            type="text"
            value={memoryText}
            onChange={(e) => setMemoryText(e.target.value)}
            placeholder="Fact to store in JSON memory..."
            className="mayra-input flex-1 min-w-[200px] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>

        {showJsonView ? (
          <pre className="mayra-card p-4 text-xs font-mono-tabular overflow-x-auto leading-5">
            {JSON.stringify(props.memories, null, 2)}
          </pre>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {props.memories.map((m) => {
              const isEditing = editingMemoryId === m.id;
              return (
                <div key={m.id} className="mayra-card p-4 flex items-start justify-between gap-3">
                  {isEditing ? (
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={editMemoryCategory}
                          onChange={(e) =>
                            setEditMemoryCategory(e.target.value as MemoryItem["category"])
                          }
                          className="mayra-input px-2 py-1 text-xs"
                        >
                          <option value="Personal">Personal</option>
                          <option value="Coding">Coding</option>
                          <option value="Preferences">Preferences</option>
                          <option value="Work">Work</option>
                        </select>
                        <input
                          type="text"
                          value={editMemoryKey}
                          onChange={(e) => setEditMemoryKey(e.target.value)}
                          className="mayra-input flex-1 px-2 py-1 text-xs font-mono-tabular"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={editMemoryText}
                        onChange={(e) => setEditMemoryText(e.target.value)}
                        className="mayra-input w-full px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            props.onUpdateMemory?.(
                              m.id,
                              editMemoryKey.trim() || m.key,
                              editMemoryText.trim() || m.text,
                              editMemoryCategory
                            );
                            setEditingMemoryId(null);
                          }}
                          className="mayra-accent-btn px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMemoryId(null)}
                          className="mayra-panel px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
                          <span>{m.category}</span>
                          <span>·</span>
                          <span className="font-mono-tabular">{m.key}</span>
                          <span>·</span>
                          <span className={m.source === "auto" ? "text-emerald-400" : ""}>
                            {m.source === "auto" ? "Auto-Saved" : "Manual"}
                          </span>
                        </div>
                        <p className="text-xs mt-1 leading-relaxed">{m.text}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {props.onUpdateMemory && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemoryId(m.id);
                              setEditMemoryKey(m.key);
                              setEditMemoryText(m.text);
                              setEditMemoryCategory(m.category);
                            }}
                            className="opacity-60 hover:opacity-100 p-1 cursor-pointer"
                            title="Edit memory"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => props.onDeleteMemory(m.id)}
                          className="opacity-60 hover:text-rose-400 p-1 cursor-pointer"
                          title="Delete memory"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ==================== PROJECTS (ChatGPT-Style Workspaces) ====================
  if (activePage === "projects") {
    const updateSingleProject = (id: string, patch: Partial<ProjectItem>) => {
      if (!props.onUpdateProjects) return;
      props.onUpdateProjects(props.projects.map((proj) => (proj.id === id ? { ...proj, ...patch } : proj)));
    };

    return (
      <div className="space-y-4 overflow-y-auto h-full pr-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Projects &amp; AI Workspaces</h2>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Give each project custom instructions, project memory notes, attached files, and linked conversations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {props.onUpdateProjects && (
              <button
                type="button"
                onClick={() => setJsonModalTarget("projects")}
                className="mayra-card px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <span>Import / Export JSON</span>
              </button>
            )}
            <button
              type="button"
              onClick={props.onDownloadZip}
              className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Complete ZIP</span>
            </button>
          </div>
        </div>
        <JsonImportExportModal
          open={jsonModalTarget === "projects"}
          target="projects"
          onClose={() => setJsonModalTarget(null)}
          projects={props.projects}
          onCommitProjects={props.onUpdateProjects}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!projectTitle.trim()) return;
            props.onAddProject(projectTitle.trim(), projectDesc.trim(), projectStack.trim());
            setProjectTitle("");
            setProjectDesc("");
          }}
          className="mayra-card p-3 grid grid-cols-1 md:grid-cols-4 gap-2"
        >
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="Project Title"
            className="mayra-input px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={projectDesc}
            onChange={(e) => setProjectDesc(e.target.value)}
            placeholder="Short description"
            className="mayra-input px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={projectStack}
            onChange={(e) => setProjectStack(e.target.value)}
            placeholder="Stack"
            className="mayra-input px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Add Project
          </button>
        </form>

        <div className="grid grid-cols-1 gap-3">
          {props.projects.map((p) => {
            const isExpanded = expandedProjectId === p.id;
            const linkedChats = props.sessions.filter((s) => !s.deletedAt && s.projectId === p.id);
            const projFiles = p.files || [];

            return (
              <div key={p.id} className="mayra-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-bold text-sm" style={{ color: "var(--m-accent)" }}>
                      <FolderOpen className="w-4 h-4 shrink-0" />
                      <span className="truncate">{p.title}</span>
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--m-muted)" }}>
                      {p.description}
                    </p>
                    <div className="text-[11px] mt-1.5 font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                      {p.stack} · {p.status} · {linkedChats.length} chats · {projFiles.length} files
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {props.onStartChatInProject && (
                      <button
                        type="button"
                        onClick={() => props.onStartChatInProject?.(p.id)}
                        className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>New Chat in Project</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedProjectId(isExpanded ? null : p.id)}
                      className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      {isExpanded ? "Collapse Workspace" : "Instructions & Files"}
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onDeleteProject(p.id)}
                      className="opacity-60 hover:text-rose-400 p-1.5 cursor-pointer"
                      title="Delete project"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isExpanded && props.onUpdateProjects && (
                  <div className="pt-3 border-t space-y-3" style={{ borderColor: "var(--m-border)" }}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--m-muted)" }}>
                          Project System Instructions (injected into project chats)
                        </label>
                        <textarea
                          rows={3}
                          value={p.instructions || ""}
                          onChange={(e) => updateSingleProject(p.id, { instructions: e.target.value })}
                          placeholder="e.g. Always write production TypeScript with strict Drizzle queries..."
                          className="mayra-input w-full px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--m-muted)" }}>
                          Project Memory &amp; Key Decisions
                        </label>
                        <textarea
                          rows={3}
                          value={p.memoryNotes || ""}
                          onChange={(e) => updateSingleProject(p.id, { memoryNotes: e.target.value })}
                          placeholder="Architecture notes, conventions, milestones..."
                          className="mayra-input w-full px-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="mayra-panel p-3 space-y-2">
                        <div className="text-xs font-bold">Project Files ({projFiles.length})</div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={projectFileInputName}
                            onChange={(e) => setProjectFileInputName(e.target.value)}
                            placeholder="Reference file name (e.g. architecture.md)"
                            className="mayra-input flex-1 px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!projectFileInputName.trim()) return;
                              updateSingleProject(p.id, {
                                files: [
                                  ...projFiles,
                                  { id: `pf-${Date.now()}`, name: projectFileInputName.trim() },
                                ],
                              });
                              setProjectFileInputName("");
                            }}
                            className="mayra-accent-btn px-2.5 py-1 text-xs font-bold cursor-pointer"
                          >
                            Add File
                          </button>
                        </div>
                        {projFiles.length > 0 && (
                          <div className="space-y-1 max-h-28 overflow-y-auto">
                            {projFiles.map((f) => (
                              <div key={f.id} className="flex items-center justify-between gap-2 text-xs px-2 py-1 mayra-card">
                                <span className="flex items-center gap-1.5 truncate">
                                  <FileText className="w-3 h-3 shrink-0" style={{ color: "var(--m-accent)" }} />
                                  <span className="truncate">{f.name}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSingleProject(p.id, {
                                      files: projFiles.filter((x) => x.id !== f.id),
                                    })
                                  }
                                  className="text-rose-400 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mayra-panel p-3 space-y-2">
                        <div className="text-xs font-bold">Linked Conversations ({linkedChats.length})</div>
                        {linkedChats.length === 0 ? (
                          <div className="text-xs" style={{ color: "var(--m-muted)" }}>
                            No conversations linked yet. Click &ldquo;New Chat in Project&rdquo; above.
                          </div>
                        ) : (
                          <div className="space-y-1 max-h-28 overflow-y-auto">
                            {linkedChats.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => props.onLoadSession(c)}
                                className="w-full text-left px-2.5 py-1.5 rounded mayra-card text-xs flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                              >
                                <span className="truncate font-semibold">{c.title}</span>
                                <span className="text-[10px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                                  {c.messages.length} msgs
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== PROFILE (ChatGPT-Style View & Edit/Save/Cancel) ====================
  if (activePage === "profile") {
    const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const url = String(ev.target?.result || "");
        if (url) {
          setProfileDraft((prev) => ({ ...prev, avatarUrl: url }));
        }
      };
      reader.readAsDataURL(file);
    };

    const handleStartEdit = () => {
      setProfileDraft(props.profile);
      setProfileError(null);
      setIsEditingProfile(true);
    };

    const handleCancelEdit = () => {
      setProfileDraft(props.profile);
      setProfileError(null);
      setIsEditingProfile(false);
    };

    const handleSaveProfile = () => {
      if (!profileDraft.name.trim()) {
        setProfileError("Display Name cannot be empty.");
        return;
      }
      if (!profileDraft.username.trim()) {
        setProfileError("Username cannot be empty.");
        return;
      }
      props.onUpdateProfile({
        ...profileDraft,
        name: profileDraft.name.trim(),
        username: profileDraft.username.trim().replace(/^@/, ""),
      });
      setProfileError(null);
      setIsEditingProfile(false);
      setProfileSavedMsg(true);
      window.setTimeout(() => setProfileSavedMsg(false), 2400);
    };

    return (
      <div className="space-y-5 overflow-y-auto h-full pr-1 max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <User className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
              <span>Profile</span>
            </h2>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Manage your personal identity, preferences, and links shared with MAYRA.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {profileSavedMsg && (
              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Saved</span>
              </span>
            )}
            {!isEditingProfile ? (
              <button
                type="button"
                onClick={handleStartEdit}
                className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="mayra-card px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Identity Card */}
        <div className="mayra-card p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-5 pb-5 border-b" style={{ borderColor: "var(--m-border)" }}>
            <button
              type="button"
              onClick={() => props.onOpenAvatarPreview(profileDraft.avatarUrl, profileDraft.name)}
              className="relative group cursor-zoom-in shrink-0"
              title="Click to preview full photo"
            >
              <img
                src={profileDraft.avatarUrl}
                alt={profileDraft.name}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-full object-cover border-2"
                style={{ borderColor: "var(--m-accent)" }}
              />
              <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-black/80 text-white flex items-center justify-center">
                <Maximize2 className="w-3 h-3" />
              </span>
            </button>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-lg font-extrabold truncate">{profileDraft.name}</div>
                {account ? (
                  <>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 border ${
                        account.emailVerified ? "text-emerald-400" : "text-amber-400"
                      }`}
                      style={{ borderColor: "var(--m-border)", borderRadius: "var(--m-radius)" }}
                    >
                      {account.emailVerified ? "Verified" : "Unverified"} · {account.email}
                    </span>
                    {account.role === "admin" && (
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 border"
                        style={{
                          borderColor: "var(--m-accent)",
                          color: "var(--m-accent)",
                          borderRadius: "var(--m-radius)",
                        }}
                      >
                        Admin
                      </span>
                    )}
                  </>
                ) : (
                  props.onOpenAuthModal && (
                    <button
                      type="button"
                      onClick={props.onOpenAuthModal}
                      className="mayra-panel px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      Sign In / Sync Account
                    </button>
                  )
                )}
              </div>
              <div className="text-xs font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                @{profileDraft.username}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>
                {profileDraft.bio || "No bio set yet."}
              </p>

              {isEditingProfile && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <label className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      props.onOpenAvatarPreview(profileDraft.avatarUrl, profileDraft.name)
                    }
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Preview
                  </button>
                </div>
              )}
            </div>
          </div>

          {profileError && (
            <div className="mayra-panel px-3 py-2 text-xs text-rose-400 font-medium">
              {profileError}
            </div>
          )}

          {!isEditingProfile ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="mayra-panel p-4 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--m-accent)" }}>
                  Personal Information
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Career / Role</div>
                  <div className="font-semibold mt-0.5">{props.profile.career || "Not specified"}</div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Mobile Number</div>
                  <div className="font-mono-tabular font-semibold mt-0.5">
                    {props.profile.mobileNumber || "Not specified"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Goals Summary</div>
                  <div className="mt-0.5 leading-relaxed">
                    {props.profile.goalsSummary || "No goals summary added yet."}
                  </div>
                </div>
              </div>

              <div className="mayra-panel p-4 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--m-accent)" }}>
                  Interests, Preferences &amp; Social Links
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Interests &amp; Hobbies</div>
                  <div className="mt-0.5">
                    {[props.profile.interests, props.profile.hobbies].filter(Boolean).join(" · ") ||
                      "Not specified"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Personal Preferences</div>
                  <div className="mt-0.5 leading-relaxed">
                    {props.profile.preferencesNote || "No preference notes added yet."}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Instagram</div>
                    <div className="font-medium truncate mt-0.5">
                      {props.profile.instagramHandle || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Facebook</div>
                    <div className="font-medium truncate mt-0.5">
                      {props.profile.facebookHandle || "—"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={profileDraft.name}
                    onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                    className="mayra-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Username
                  </label>
                  <input
                    type="text"
                    value={profileDraft.username}
                    onChange={(e) => setProfileDraft({ ...profileDraft, username: e.target.value })}
                    className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                  Bio
                </label>
                <input
                  type="text"
                  value={profileDraft.bio}
                  onChange={(e) => setProfileDraft({ ...profileDraft, bio: e.target.value })}
                  className="mayra-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Career / Role
                  </label>
                  <input
                    type="text"
                    value={profileDraft.career || ""}
                    onChange={(e) => setProfileDraft({ ...profileDraft, career: e.target.value })}
                    placeholder="e.g. Cybersecurity & AI Engineer"
                    className="mayra-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    value={profileDraft.mobileNumber || ""}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, mobileNumber: e.target.value })
                    }
                    placeholder="+91 98XXXXXXXX"
                    className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Instagram Handle
                  </label>
                  <input
                    type="text"
                    value={profileDraft.instagramHandle || ""}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, instagramHandle: e.target.value })
                    }
                    placeholder="@your.instagram"
                    className="mayra-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Facebook Link / Handle
                  </label>
                  <input
                    type="text"
                    value={profileDraft.facebookHandle || ""}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, facebookHandle: e.target.value })
                    }
                    placeholder="fb.com/your.profile"
                    className="mayra-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Interests
                  </label>
                  <input
                    type="text"
                    value={profileDraft.interests || ""}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, interests: e.target.value })
                    }
                    placeholder="AI agents, Kali Linux, anime, music"
                    className="mayra-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                    Hobbies
                  </label>
                  <input
                    type="text"
                    value={profileDraft.hobbies || ""}
                    onChange={(e) => setProfileDraft({ ...profileDraft, hobbies: e.target.value })}
                    placeholder="Coding, gaming, reading, Japanese study"
                    className="mayra-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                  Personal &amp; Career Goals Summary
                </label>
                <input
                  type="text"
                  value={profileDraft.goalsSummary || ""}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, goalsSummary: e.target.value })
                  }
                  placeholder="Long-term ambitions MAYRA should remember"
                  className="mayra-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                  Personal Preferences
                </label>
                <textarea
                  rows={2}
                  value={profileDraft.preferencesNote || ""}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, preferencesNote: e.target.value })
                  }
                  placeholder="Communication preferences, favorite foods/music, schedule habits..."
                  className="mayra-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="mayra-card px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="mayra-accent-btn px-5 py-2 text-xs font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== SETTINGS (ChatGPT-Style 10 Categories) ====================
  if (activePage === "settings") {
    const notifPermission =
      typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default";

    const exportWorkspaceBackup = () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        profile: props.profile,
        studio: props.studio,
        memories: props.memories,
        myLife: props.myLife,
        voiceVolume: props.voiceVolume,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mayra-workspace-backup.json";
      a.click();
      URL.revokeObjectURL(url);
      setDataMsg("Exported complete workspace backup JSON.");
      window.setTimeout(() => setDataMsg(null), 2600);
    };

    return (
      <div className="h-full flex flex-col gap-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-lg font-bold">Settings</h2>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              All system, AI, voice, appearance, and privacy preferences saved persistently.
            </p>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-4 overflow-hidden">
          {/* Search + Category Rail */}
          <aside className="md:w-60 shrink-0 flex flex-col gap-2 min-h-0">
            <div className="relative shrink-0">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                style={{ color: "var(--m-muted)" }}
              />
              <input
                type="text"
                value={settingsSearch}
                onChange={(e) => setSettingsSearch(e.target.value)}
                placeholder="Search settings..."
                aria-label="Search settings"
                className="mayra-input w-full pl-8 pr-2.5 py-1.5 text-xs"
              />
            </div>

            <nav
              aria-label="Settings Categories"
              className="flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto pb-1 md:pb-0 md:pr-1"
            >
              {filteredSettingsCategories.map((cat) => {
                const Icon = cat.icon;
                const active = settingsTab === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSettingsTab(cat.id)}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer border transition-colors text-left"
                    style={{
                      borderRadius: "var(--m-radius)",
                      backgroundColor: active ? "var(--m-accent-soft)" : "transparent",
                      borderColor: active ? "var(--m-accent)" : "transparent",
                      color: active ? "var(--m-text)" : "var(--m-muted)",
                    }}
                  >
                    <Icon
                      className="w-4 h-4 shrink-0"
                      style={{ color: active ? "var(--m-accent)" : "var(--m-muted)" }}
                    />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Active Category Content */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
            {/* 1. GENERAL */}
            {settingsTab === "general" && (
              <div className="mayra-card p-5 space-y-4">
                <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                  General Workspace Preferences
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                      Default Language
                    </label>
                    <select
                      value={props.language}
                      onChange={(e) => props.onSelectLanguage(e.target.value as LanguageId)}
                      className="mayra-input w-full px-3 py-2 text-xs"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Japanese">Japanese</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                      AI Response Style
                    </label>
                    <select
                      value={props.profile.responseStyle}
                      onChange={(e) =>
                        props.onUpdateProfile({
                          ...props.profile,
                          responseStyle: e.target.value as ResponseStyleMode,
                        })
                      }
                      className="mayra-input w-full px-3 py-2 text-xs"
                    >
                      <option value="adaptive">Adaptive (Context-aware)</option>
                      <option value="concise">Concise (Direct answers)</option>
                      <option value="detailed">Detailed (Step-by-step)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                      Startup Landing Page
                    </label>
                    <select
                      value={props.startupPage}
                      onChange={(e) =>
                        props.onChangeStartupPage(
                          e.target.value as "dashboard" | "chat" | "myday"
                        )
                      }
                      className="mayra-input w-full px-3 py-2 text-xs"
                    >
                      <option value="dashboard">Dashboard</option>
                      <option value="chat">Active Chat</option>
                      <option value="myday">01. My Day</option>
                    </select>
                  </div>

                  <div className="flex items-end gap-2">
                    {props.onRefreshModels && (
                      <button
                        type="button"
                        onClick={() => {
                          props.onRefreshModels?.();
                          setTestResult("Refreshed live available models from backend.");
                        }}
                        className="mayra-panel flex-1 px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Sync Live Models
                      </button>
                    )}
                    {props.onReplayOnboarding && (
                      <button
                        type="button"
                        onClick={props.onReplayOnboarding}
                        className="mayra-accent-btn px-3 py-2 text-xs font-bold cursor-pointer"
                      >
                        Replay Tour
                      </button>
                    )}
                  </div>
                </div>
                {testResult && (
                  <div className="mayra-panel px-3 py-2 text-xs">{testResult}</div>
                )}
                <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: "var(--m-border)" }}>
                  <span style={{ color: "var(--m-muted)" }}>
                    Want to create a backup, check app version, or run diagnostics?
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsTab("diagnostics")}
                    className="mayra-panel px-3 py-1.5 font-semibold cursor-pointer"
                  >
                    Open Update &amp; Backup Center
                  </button>
                </div>
              </div>
            )}

            {/* 2. PERSONALIZATION */}
            {settingsTab === "personalization" && (
              <div className="space-y-4">
                <div className="mayra-card p-5 space-y-4">
                  <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                    Assistant Identity &amp; Custom Instructions
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                        AI Assistant Name
                      </label>
                      <input
                        type="text"
                        value={props.profile.aiName}
                        onChange={(e) =>
                          props.onUpdateProfile({ ...props.profile, aiName: e.target.value })
                        }
                        className="mayra-input w-full px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                        Brand Mark Text
                      </label>
                      <input
                        type="text"
                        maxLength={3}
                        value={props.profile.aiLogoText}
                        onChange={(e) =>
                          props.onUpdateProfile({ ...props.profile, aiLogoText: e.target.value })
                        }
                        className="mayra-input w-full px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                        Dashboard Greeting
                      </label>
                      <input
                        type="text"
                        value={props.profile.greeting}
                        onChange={(e) =>
                          props.onUpdateProfile({ ...props.profile, greeting: e.target.value })
                        }
                        className="mayra-input w-full px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="mayra-panel p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          props.onOpenAvatarPreview(props.profile.aiAvatarUrl, props.profile.aiName)
                        }
                        className="cursor-zoom-in"
                      >
                        <img
                          src={props.profile.aiAvatarUrl}
                          alt={props.profile.aiName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border"
                          style={{ borderColor: "var(--m-accent)" }}
                        />
                      </button>
                      <div>
                        <div className="text-xs font-bold">Assistant Avatar &amp; Logo</div>
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                          Customize MAYRA&apos;s orb avatar and sidebar logo icon.
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="mayra-card px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer">
                        Upload AI Avatar
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const r = new FileReader();
                            r.onload = (ev) => {
                              const url = String(ev.target?.result || "");
                              if (url) props.onUpdateProfile({ ...props.profile, aiAvatarUrl: url });
                            };
                            r.readAsDataURL(f);
                          }}
                        />
                      </label>
                      <label className="mayra-card px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer">
                        Upload Logo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const r = new FileReader();
                            r.onload = (ev) => {
                              const url = String(ev.target?.result || "");
                              if (url) props.onUpdateProfile({ ...props.profile, aiLogoUrl: url });
                            };
                            r.readAsDataURL(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                      Assistant Personality
                    </label>
                    <input
                      type="text"
                      value={props.profile.personality}
                      onChange={(e) =>
                        props.onUpdateProfile({ ...props.profile, personality: e.target.value })
                      }
                      className="mayra-input w-full px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                      Custom System Instructions
                    </label>
                    <textarea
                      rows={3}
                      value={props.profile.systemInstructions}
                      onChange={(e) =>
                        props.onUpdateProfile({
                          ...props.profile,
                          systemInstructions: e.target.value,
                        })
                      }
                      placeholder="How MAYRA should format code, tone, or daily reminders..."
                      className="mayra-input w-full px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Friendly Companion Mode */}
                {props.gfMode && props.onUpdateGfMode && (
                  <div className="mayra-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm flex items-center gap-2 text-rose-400">
                          <Heart className="w-4 h-4" />
                          <span>Friendly Companion Mode · Warm AI Personality</span>
                        </div>
                        <p className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                          Optional warm, supportive companion persona clearly disclosed as an AI assistant.
                        </p>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-bold cursor-pointer mayra-panel px-3 py-1.5">
                        <input
                          type="checkbox"
                          checked={props.gfMode.enabled}
                          onChange={(e) =>
                            props.onUpdateGfMode?.({ ...props.gfMode!, enabled: e.target.checked })
                          }
                          style={{ accentColor: "#f43f5e" }}
                        />
                        <span>{props.gfMode.enabled ? "Enabled" : "Disabled"}</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                          Speaking Style
                        </label>
                        <select
                          value={props.gfMode.speakingStyle}
                          onChange={(e) =>
                            props.onUpdateGfMode?.({
                              ...props.gfMode!,
                              speakingStyle: e.target.value as GfModeConfig["speakingStyle"],
                            })
                          }
                          className="mayra-input w-full px-3 py-2 text-xs"
                        >
                          <option value="warm_playful">Warm &amp; Playful</option>
                          <option value="caring_calm">Caring &amp; Calm</option>
                          <option value="cheerful_cute">Cheerful &amp; Cute</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                          Language Blend
                        </label>
                        <select
                          value={props.gfMode.languageMix}
                          onChange={(e) =>
                            props.onUpdateGfMode?.({
                              ...props.gfMode!,
                              languageMix: e.target.value as GfModeConfig["languageMix"],
                            })
                          }
                          className="mayra-input w-full px-3 py-2 text-xs"
                        >
                          <option value="Hinglish">Natural Hinglish</option>
                          <option value="Hindi">Hindi</option>
                          <option value="English">English</option>
                          <option value="Japanese">Japanese</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                          Preferred Feminine Voice
                        </label>
                        <select
                          value={props.gfMode.preferredVoice}
                          onChange={(e) =>
                            props.onUpdateGfMode?.({
                              ...props.gfMode!,
                              preferredVoice: e.target.value as VoiceModelId,
                            })
                          }
                          className="mayra-input w-full px-3 py-2 text-xs"
                        >
                          {props.voiceModels.map((vm) => (
                            <option key={vm.id} value={vm.id}>
                              {vm.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span style={{ color: "var(--m-muted)" }}>Warmth</span>
                          <span className="font-mono-tabular font-bold text-rose-400">
                            {props.gfMode.affectionLevel}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          step="5"
                          value={props.gfMode.affectionLevel}
                          onChange={(e) =>
                            props.onUpdateGfMode?.({
                              ...props.gfMode!,
                              affectionLevel: Number(e.target.value),
                            })
                          }
                          className="w-full"
                          style={{ accentColor: "#f43f5e" }}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                        Companion Style Notes
                      </label>
                      <input
                        type="text"
                        value={props.gfMode.customNotes}
                        onChange={(e) =>
                          props.onUpdateGfMode?.({ ...props.gfMode!, customNotes: e.target.value })
                        }
                        placeholder="e.g. Cheer me on during Python study sprints..."
                        className="mayra-input w-full px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. APPEARANCE (Themes, Light/Dark, Typography + Link to Customization Studio) */}
            {settingsTab === "appearance" && props.studio && props.onUpdateStudio && (
              <div className="space-y-4">
                <div className="mayra-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                        Themes &amp; Color Mode
                      </h3>
                      <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Switch between all 5 curated MAYRA AI themes and light/dark contrast.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        props.onUpdateStudio?.({ ...props.studio!, isLight: !props.studio!.isLight })
                      }
                      className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {props.studio.isLight ? (
                        <>
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                          <span>Light Mode</span>
                        </>
                      ) : (
                        <>
                          <Moon className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                          <span>Dark Mode</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {THEME_IDS.map((tid) => {
                      const def = THEME_DEFINITIONS[tid];
                      const active = props.studio!.theme === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() =>
                            props.onSelectTheme
                              ? props.onSelectTheme(tid)
                              : props.onUpdateStudio?.({ ...props.studio!, theme: tid })
                          }
                          className="mayra-panel p-3 text-left cursor-pointer border transition-all"
                          style={{
                            borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                            backgroundColor: active ? "var(--m-accent-soft)" : undefined,
                          }}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span
                              className="w-4 h-4 rounded-full border border-white/20"
                              style={{ backgroundColor: def.badgeColor }}
                            />
                            {active && (
                              <Check className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                            )}
                          </div>
                          <div className="text-xs font-bold">{def.name}</div>
                          <div className="text-[10px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                            {def.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {props.studio.theme === "ethical-hacker" && (
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-xs font-semibold" style={{ color: "var(--m-muted)" }}>
                        Hacker Accent Pair:
                      </span>
                      {(["red-green", "blue-red"] as HackerAccentId[]).map((pair) => (
                        <button
                          key={pair}
                          type="button"
                          onClick={() =>
                            props.onSelectHackerAccent
                              ? props.onSelectHackerAccent(pair)
                              : props.onUpdateStudio?.({ ...props.studio!, hackerAccent: pair })
                          }
                          className={`px-3 py-1 text-xs font-semibold cursor-pointer border ${
                            props.studio!.hackerAccent === pair ? "mayra-accent-btn" : "mayra-panel"
                          }`}
                          style={{ borderColor: "var(--m-border)" }}
                        >
                          {pair === "red-green" ? "Red + Green" : "Blue + Red"}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                        Font Family
                      </label>
                      <select
                        value={props.studio.fontFamily}
                        onChange={(e) =>
                          props.onUpdateStudio?.({
                            ...props.studio!,
                            fontFamily: e.target.value as StudioConfig["fontFamily"],
                          })
                        }
                        className="mayra-input w-full px-3 py-2 text-xs"
                      >
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="Outfit">Outfit</option>
                        <option value="DM Sans">DM Sans</option>
                        <option value="Manrope">Manrope</option>
                        <option value="Playfair Display">Playfair Display</option>
                        <option value="JetBrains Mono">JetBrains Mono</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
                        Layout Density
                      </label>
                      <select
                        value={props.studio.density}
                        onChange={(e) =>
                          props.onUpdateStudio?.({
                            ...props.studio!,
                            density: e.target.value as StudioConfig["density"],
                            compactMode: e.target.value === "compact",
                          })
                        }
                        className="mayra-input w-full px-3 py-2 text-xs"
                      >
                        <option value="compact">Compact</option>
                        <option value="balanced">Balanced</option>
                        <option value="spacious">Spacious</option>
                      </select>
                    </div>

                    <label className="mayra-panel px-3 py-2 flex items-center justify-between text-xs cursor-pointer">
                      <span>Motion &amp; Transitions</span>
                      <input
                        type="checkbox"
                        checked={props.studio.animationsEnabled}
                        onChange={(e) =>
                          props.onUpdateStudio?.({
                            ...props.studio!,
                            animationsEnabled: e.target.checked,
                          })
                        }
                        style={{ accentColor: "var(--m-accent)" }}
                      />
                    </label>

                    <div className="flex items-center text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Full widget grid, spacing &amp; banner editor embedded below.
                    </div>
                  </div>
                </div>

                {/* Embedded Customization Studio */}
                <CustomizationStudio
                  embedded
                  studio={props.studio}
                  onApplyStudio={props.onUpdateStudio}
                  onSaveStudio={(nextStudio) => props.onUpdateStudio?.(nextStudio)}
                  onResetStudio={props.onResetStudio}
                  onNavigate={(p) => props.onNavigate?.(p)}
                />
              </div>
            )}

            {/* 4. AI PROVIDERS (Modular Multi-Provider Manager + AES-256-GCM BYOK Vault) */}
            {settingsTab === "providers" && (
              <div className="space-y-4">
                <ProviderManagerPanel
                  provider={props.provider}
                  onSelectProvider={props.onSelectProvider}
                  geminiModel={props.geminiModel}
                  onSelectGeminiModel={props.onSelectGeminiModel}
                  groqModel={props.groqModel}
                  onSelectGroqModel={props.onSelectGroqModel}
                  geminiModels={props.geminiModels}
                  groqModels={props.groqModels}
                  geminiConfigured={
                    Boolean(keysSummary?.gemini?.effectiveConfigured) ||
                    Boolean(mobileSettings.geminiApiKey.trim()) ||
                    props.geminiConfigured
                  }
                  groqConfigured={
                    Boolean(keysSummary?.groq?.effectiveConfigured) ||
                    Boolean(mobileSettings.groqApiKey.trim()) ||
                    props.groqConfigured
                  }
                  autoFailover={props.autoFailover}
                  onToggleAutoFailover={props.onToggleAutoFailover}
                  onTestBuiltInProvider={(prov) => void runConnectivityTest(prov)}
                  testResult={testResult}
                  onRefreshModels={props.onRefreshModels}
                />

                {/* Personal API Keys — Always works on Device (Android/Browser) + Optional Encrypted Cloud Sync */}
                <div className="mayra-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold flex items-center gap-1.5" style={{ color: "var(--m-accent)" }}>
                        <KeyRound className="w-4 h-4" />
                        <span>Personal Gemini &amp; Groq API Keys (Device + BYOK)</span>
                      </h4>
                      <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Paste your keys here to run MAYRA directly on Android/phone without any backend login. If signed in, keys also sync encrypted to PostgreSQL.
                      </p>
                    </div>
                    {!account && props.onOpenAuthModal && hasConfiguredServer() && (
                      <button
                        type="button"
                        onClick={props.onOpenAuthModal}
                        className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Optional Cloud Sign-In
                      </button>
                    )}
                  </div>

                  <form onSubmit={handleSaveByokKeys} className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="mayra-panel p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">Gemini API Key</span>
                          {(mobileSettings.geminiApiKey.trim() || keysSummary?.gemini?.configured) && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteByokKey("gemini")}
                              className="text-[11px] text-rose-400 cursor-pointer"
                            >
                              Remove Key
                            </button>
                          )}
                        </div>
                        {mobileSettings.geminiApiKey.trim() && (
                          <div className="text-[11px] font-mono-tabular text-emerald-400">
                            Saved on device: {maskKeyPreview(mobileSettings.geminiApiKey)}
                          </div>
                        )}
                        {!mobileSettings.geminiApiKey.trim() && keysSummary?.gemini?.masked && (
                          <div className="text-[11px] font-mono-tabular text-emerald-400">
                            Cloud vault: {keysSummary.gemini.masked}
                          </div>
                        )}
                        <div className="relative flex items-center">
                          <input
                            type={showGeminiKey ? "text" : "password"}
                            value={geminiKeyInput}
                            onChange={(e) => setGeminiKeyInput(e.target.value)}
                            placeholder="Paste AIzaSy... Gemini key"
                            className="mayra-input w-full pl-3 pr-9 py-2 text-xs font-mono-tabular"
                          />
                          <button
                            type="button"
                            onClick={() => setShowGeminiKey((v) => !v)}
                            className="absolute right-2.5 opacity-70 hover:opacity-100 cursor-pointer"
                            aria-label={showGeminiKey ? "Hide Gemini key" : "Show Gemini key"}
                          >
                            {showGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div className="mayra-panel p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">Groq API Key</span>
                          {(mobileSettings.groqApiKey.trim() || keysSummary?.groq?.configured) && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteByokKey("groq")}
                              className="text-[11px] text-rose-400 cursor-pointer"
                            >
                              Remove Key
                            </button>
                          )}
                        </div>
                        {mobileSettings.groqApiKey.trim() && (
                          <div className="text-[11px] font-mono-tabular text-emerald-400">
                            Saved on device: {maskKeyPreview(mobileSettings.groqApiKey)}
                          </div>
                        )}
                        {!mobileSettings.groqApiKey.trim() && keysSummary?.groq?.masked && (
                          <div className="text-[11px] font-mono-tabular text-emerald-400">
                            Cloud vault: {keysSummary.groq.masked}
                          </div>
                        )}
                        <div className="relative flex items-center">
                          <input
                            type={showGroqKey ? "text" : "password"}
                            value={groqKeyInput}
                            onChange={(e) => setGroqKeyInput(e.target.value)}
                            placeholder="Paste gsk_... Groq key"
                            className="mayra-input w-full pl-3 pr-9 py-2 text-xs font-mono-tabular"
                          />
                          <button
                            type="button"
                            onClick={() => setShowGroqKey((v) => !v)}
                            className="absolute right-2.5 opacity-70 hover:opacity-100 cursor-pointer"
                            aria-label={showGroqKey ? "Hide Groq key" : "Show Groq key"}
                          >
                            {showGroqKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-emerald-400">{keysStatusMsg || ""}</span>
                      <button
                        type="submit"
                        disabled={savingKeys || (!geminiKeyInput.trim() && !groqKeyInput.trim())}
                        className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {savingKeys ? "Saving..." : "Save API Keys"}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Kali Desktop Helper Quick Token & Status */}
                <DesktopHelperCard
                  compact
                  onOpenFullSettings={() => setSettingsTab("desktop_automation")}
                />

                {/* Android APK, Mobile Smooth Performance & Optional Server Sync */}
                <div className="mayra-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold flex items-center gap-1.5" style={{ color: "var(--m-accent)" }}>
                        <Smartphone className="w-4 h-4" />
                        <span>Android App, Smooth FPS &amp; Server Sync</span>
                      </h4>
                      <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Tune mobile performance so scrolling and the 3D VRM avatar stay smooth on Android, optionally sync with a MAYRA server, or export the Android Studio APK project.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadAndroidBundle}
                        className="mayra-card px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Project (.zip)</span>
                      </button>
                    </div>
                  </div>

                  {/* Mobile Performance Mode */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Zap className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                      <span>Mobile Performance Mode</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: "auto", title: "Auto Smooth", desc: "60fps UI + 24/30fps VRM" },
                          { id: "balanced", title: "Balanced", desc: "Low blur + capped DPR" },
                          { id: "high", title: "High Quality", desc: "Full blur + crisp 3D" },
                          { id: "battery_2d", title: "Battery 2D", desc: "2D avatar, zero 3D GPU" },
                        ] as Array<{ id: MobilePerformancePreset; title: string; desc: string }>
                      ).map((preset) => {
                        const active = mobileSettings.performancePreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => void saveMobileDeviceSettings({ performancePreset: preset.id })}
                            className="mayra-panel p-2.5 text-left border cursor-pointer transition-colors"
                            style={{
                              borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                              backgroundColor: active ? "var(--m-accent-soft)" : undefined,
                            }}
                          >
                            <div className="text-xs font-bold">{preset.title}</div>
                            <div className="text-[10px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                              {preset.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Hosted MAYRA Server Sync URL */}
                  <div className="mayra-panel p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <Server className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                        <span>Optional MAYRA Server URL (Sync &amp; Live Audio)</span>
                      </span>
                      <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        {mobileSettings.serverBaseUrl ? "Hybrid Sync Active" : "Standalone On-Device"}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={serverUrlInput}
                        onChange={(e) => setServerUrlInput(e.target.value)}
                        placeholder="Leave blank for standalone or enter https://your-mayra-server"
                        className="mayra-input flex-1 px-3 py-2 text-xs font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveServerUrl()}
                        className="mayra-accent-btn px-3 py-2 text-xs font-bold cursor-pointer shrink-0"
                      >
                        Save URL
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveServerUrl(DEFAULT_HOSTED_SERVER_URL)}
                        className="mayra-card px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                      >
                        Use Hosted Cloud
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveServerUrl("")}
                        className="mayra-card px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                      >
                        Standalone Only
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTestServerConnection()}
                        className="mayra-card px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                      >
                        Test Server
                      </button>
                      {serverTestMsg && (
                        <span className="text-[11px] text-emerald-400">{serverTestMsg}</span>
                      )}
                    </div>
                  </div>

                  <div className="mayra-panel px-3 py-2 text-[11px] space-y-1" style={{ color: "var(--m-muted)" }}>
                    <div className="font-semibold text-[var(--m-text)]">Build APK in Android Studio / Terminal:</div>
                    <div className="font-mono-tabular">
                      1) <span className="text-[var(--m-text)]">npm install --legacy-peer-deps</span> · 2){" "}
                      <span className="text-[var(--m-text)]">npm run android:sync</span> · 3){" "}
                      <span className="text-[var(--m-text)]">cd android &amp;&amp; ./gradlew assembleDebug</span> (or open <span className="text-[var(--m-text)]">android/</span> in Android Studio)
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 5. VOICE */}
            {settingsTab === "voice" && (
              <div className="mayra-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm" style={{ color: "var(--m-accent)" }}>
                    Voice Models, Output Volume &amp; Hands-Free Mode
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => props.onTestVoice()}
                      className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                      <span>Test Voice</span>
                    </button>
                    <button
                      type="button"
                      onClick={props.onOpenVoiceMode}
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <AudioLines className="w-3.5 h-3.5" />
                      <span>Launch Voice Mode</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold" style={{ color: "var(--m-muted)" }}>
                    Select Voice (15 Voices: 3 Hindi · 3 Japanese · 3 English Girls · 6 Boys + ☠ Hunter Mode)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {props.voiceModels.map((vm) => {
                      const selected = props.voiceModel === vm.id;
                      const isHorror = vm.gender === "horror" || vm.id === "bhoot_hunter";
                      const badge = isHorror ? "☠ Bhoot" : vm.gender === "male" ? "Boy" : "Girl";
                      return (
                        <div
                          key={vm.id}
                          className="mayra-panel p-3 text-left border transition-all flex flex-col justify-between gap-2"
                          style={{
                            borderColor: isHorror
                              ? "rgba(255, 30, 66, 0.72)"
                              : selected
                                ? "var(--m-accent)"
                                : "var(--m-border)",
                            backgroundColor: isHorror
                              ? selected
                                ? "rgba(255, 30, 66, 0.28)"
                                : "rgba(120, 4, 24, 0.16)"
                              : selected
                                ? "var(--m-accent-soft)"
                                : undefined,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              props.onSelectLanguage(vm.language);
                              props.onTestVoice(vm.id);
                            }}
                            className="text-left cursor-pointer space-y-1"
                            title={`Click to select & preview ${vm.label}`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-xs truncate">
                                {vm.label.split("·")[0].trim()}
                              </span>
                              <span
                                className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
                                style={{
                                  backgroundColor: isHorror ? "rgba(255,30,66,0.35)" : "rgba(255,255,255,0.08)",
                                  color: isHorror ? "#fecdd3" : "var(--m-muted)",
                                }}
                              >
                                {badge}
                              </span>
                            </div>
                            <div className="text-[10px]" style={{ color: isHorror ? "#fda4af" : "var(--m-accent)" }}>
                              {vm.language}
                            </div>
                            {vm.desc && (
                              <div className="text-[10px] leading-snug line-clamp-2" style={{ color: "var(--m-muted)" }}>
                                {vm.desc}
                              </div>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              props.onSelectLanguage(vm.language);
                              props.onTestVoice(vm.id);
                            }}
                            className="text-[10px] font-semibold px-2.5 py-1 rounded-md border border-white/20 bg-white/10 hover:bg-white/20 cursor-pointer self-start"
                          >
                            {selected ? "Replay Preview" : "Hear Voice"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Global Voice Output Volume */}
                <div className="mayra-panel p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (props.voiceVolume > 0) {
                          setLastNonZeroVolume(props.voiceVolume);
                          props.onChangeVoiceVolume(0);
                        } else {
                          props.onChangeVoiceVolume(lastNonZeroVolume || 1.0);
                        }
                      }}
                      className="mayra-card w-8 h-8 flex items-center justify-center shrink-0 cursor-pointer"
                      style={{ color: props.voiceVolume > 0 ? "var(--m-accent)" : "var(--m-muted)" }}
                    >
                      {props.voiceVolume > 0 ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )}
                    </button>
                    <div>
                      <div className="text-xs font-bold">Global Voice Output Volume</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Controls MAYRA AI spoken responses &amp; Live voice playback (saved in localStorage).
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:min-w-[240px]">
                    <input
                      type="range"
                      aria-label="Global Voice Output Volume"
                      min="0"
                      max="1"
                      step="0.01"
                      value={props.voiceVolume}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        if (next > 0) setLastNonZeroVolume(next);
                        props.onChangeVoiceVolume(next);
                      }}
                      className="flex-1 cursor-pointer"
                      style={{ accentColor: "var(--m-accent)" }}
                    />
                    <span className="text-xs font-mono-tabular font-semibold w-10 text-right">
                      {Math.round(props.voiceVolume * 100)}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span>Speech Speed</span>
                      <span className="font-mono-tabular">{props.voiceSpeed.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.75"
                      max="1.5"
                      step="0.05"
                      value={props.voiceSpeed}
                      onChange={(e) => props.onChangeVoiceSpeed(Number(e.target.value))}
                      className="w-full"
                      style={{ accentColor: "var(--m-accent)" }}
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span>Voice Pitch (Fallback)</span>
                      <span className="font-mono-tabular">{props.voicePitch.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.85"
                      max="1.3"
                      step="0.05"
                      value={props.voicePitch}
                      onChange={(e) => props.onChangeVoicePitch(Number(e.target.value))}
                      className="w-full"
                      style={{ accentColor: "var(--m-accent)" }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs cursor-pointer">
                    <div>
                      <div className="font-bold">Auto-Speak AI Replies</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Speak chat answers aloud automatically.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={props.autoSpeak}
                      onChange={props.onToggleAutoSpeak}
                      className="w-4 h-4 cursor-pointer"
                      style={{ accentColor: "var(--m-accent)" }}
                    />
                  </label>

                  {props.onToggleAllowHunterBrowserFallback && (
                    <label className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs cursor-pointer">
                      <div>
                        <div className="font-bold">Hunter Browser Fallback</div>
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                          Off keeps one consistent voice (shows error instead of robotic OS voice).
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(props.allowHunterBrowserFallback)}
                        onChange={(e) => props.onToggleAllowHunterBrowserFallback?.(e.target.checked)}
                        className="w-4 h-4 cursor-pointer"
                        style={{ accentColor: "var(--m-accent)" }}
                      />
                    </label>
                  )}

                  {props.onToggleWakeWord && (
                    <label className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs cursor-pointer">
                      <div className="flex items-center gap-2">
                        <Ear className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                        <div>
                          <div className="font-bold">Wake Word (&quot;Hey MAYRA&quot;)</div>
                          <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                            Always listen for &quot;Hey MAYRA&quot; &amp; &quot;Stop speaking&quot;.
                          </div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(props.wakeWordEnabled)}
                        onChange={(e) => props.onToggleWakeWord?.(e.target.checked)}
                        className="w-4 h-4 cursor-pointer"
                        style={{ accentColor: "var(--m-accent)" }}
                      />
                    </label>
                  )}
                </div>

                {props.voicePersonality && (
                  <div className="mayra-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">Startup Welcome Voice ({props.voicePersonality.sentences.filter((s) => s.enabled).length} active lines)</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Manage all 50 Hindi, Hinglish &amp; English startup greetings or add custom welcome phrases.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettingsTab("voice_personality")}
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Open Voice Personality</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 5b. VOICE PERSONALITY */}
            {settingsTab === "voice_personality" &&
              props.voicePersonality &&
              props.onUpdateVoicePersonality && (
                <VoicePersonalityPanel
                  userName={props.profile.name}
                  voicePersonality={props.voicePersonality}
                  onUpdateVoicePersonality={props.onUpdateVoicePersonality}
                  onSpeakSample={(txt, lang) =>
                    props.onSpeakSample
                      ? props.onSpeakSample(txt, lang)
                      : props.onTestVoice()
                  }
                  onTestStartupVoice={() =>
                    props.onTestStartupVoice
                      ? props.onTestStartupVoice()
                      : props.onTestVoice()
                  }
                  language={props.language}
                  onSelectLanguage={props.onSelectLanguage}
                  voiceModel={props.voiceModel}
                  onSelectVoiceModel={props.onSelectVoiceModel}
                  voiceModels={props.voiceModels}
                  voiceSpeed={props.voiceSpeed}
                  onChangeVoiceSpeed={props.onChangeVoiceSpeed}
                  voicePitch={props.voicePitch}
                  onChangeVoicePitch={props.onChangeVoicePitch}
                  voiceVolume={props.voiceVolume}
                  onChangeVoiceVolume={props.onChangeVoiceVolume}
                />
              )}

            {/* 6. MEMORY */}
            {settingsTab === "memory" && (
              <div className="mayra-card p-5 space-y-4">
                <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                  Memory &amp; Personal Context
                </h3>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold">Include Saved Memory in Prompts</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Share {props.memories.length} stored JSON facts as personal context for MAYRA replies.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={props.memoryEnabled}
                    onChange={(e) => props.onToggleMemoryEnabled(e.target.checked)}
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold">Auto-Save Conversation Memory</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Automatically extract preferences and personal facts mentioned in chat or voice.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={props.integrations.enableAutoMemory}
                    onChange={(e) =>
                      props.onUpdateIntegrations({
                        ...props.integrations,
                        enableAutoMemory: e.target.checked,
                      })
                    }
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>

                {props.onNavigate && (
                  <button
                    type="button"
                    onClick={() => props.onNavigate?.("memory")}
                    className="mayra-accent-btn px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Brain className="w-3.5 h-3.5" />
                    <span>Manage Saved Memories ({props.memories.length})</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* 7. PERMISSIONS */}
            {settingsTab === "permissions" && (
              <div className="mayra-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
                      <Shield className="w-4 h-4" />
                      <span>OS &amp; Browser Permissions</span>
                    </h3>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                      Grant or revoke explicit browser and desktop automation capabilities per feature.
                    </p>
                  </div>
                  {props.osCapabilities && (
                    <div className="mayra-panel px-3 py-1.5 text-[11px] flex items-center gap-2">
                      <Cpu className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                      <span>
                        {props.osCapabilities.platform} ·{" "}
                        {props.osCapabilities.hasGuiDisplay ? "Desktop GUI Ready" : "Headless Server"}
                      </span>
                    </div>
                  )}
                </div>

                {props.permissions && props.permissions.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {props.permissions.map((perm) => {
                      const statusColor =
                        perm.status === "granted"
                          ? "text-emerald-400"
                          : perm.status === "denied"
                            ? "text-rose-400"
                            : "text-amber-400";
                      return (
                        <div key={perm.key} className="mayra-panel p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold">{perm.label}</span>
                            <span className={`text-[10px] font-bold uppercase ${statusColor}`}>
                              {perm.status === "prompt" ? "Needs Approval" : perm.status}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                            {perm.description}
                          </p>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => props.onRequestPermission?.(perm.key)}
                              className="mayra-accent-btn px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <ShieldCheck className="w-3 h-3" />
                              <span>{perm.status === "granted" ? "Re-verify" : "Grant"}</span>
                            </button>
                            {perm.status !== "denied" && (
                              <button
                                type="button"
                                onClick={() => props.onSetPermissionStatus?.(perm.key, "denied")}
                                className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:text-rose-400"
                              >
                                <ShieldX className="w-3 h-3" />
                                <span>Revoke</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {props.osCapabilities && (
                  <div className="mayra-panel p-3 space-y-1.5">
                    <div className="text-[11px] font-bold">Detected Host Automation Binaries</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(props.osCapabilities.tools).map(([tool, available]) => (
                        <span
                          key={tool}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular border ${
                            available ? "text-emerald-400" : "opacity-50"
                          }`}
                          style={{ borderColor: "var(--m-border)" }}
                        >
                          {tool}: {available ? "installed" : "missing"}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mayra-panel p-4 space-y-3 border" style={{ borderColor: "var(--m-border)" }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--m-accent)" }}>
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Allowed Directories (File Access Scope)</span>
                      </div>
                      <p className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                        Extend file access beyond your default Home folders. System roots (/etc, /usr, /) and credential folders (.ssh, .gnupg, .env) are always blocked.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchAllowedDirs()}
                      className="mayra-card px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingAllowedDirs ? "animate-spin" : ""}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {defaultAllowedRoots.length > 0 && (
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Default roots: <span className="font-mono-tabular">{defaultAllowedRoots.join(", ")}</span>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const candidate = newAllowedDir.trim();
                      if (!candidate) return;
                      setNewAllowedDir("");
                      void saveAllowedDirsList([...allowedDirs, candidate], `Updated allowed directories (${candidate}).`);
                    }}
                    className="flex flex-wrap gap-2"
                  >
                    <input
                      type="text"
                      value={newAllowedDir}
                      onChange={(e) => setNewAllowedDir(e.target.value)}
                      placeholder="~/projects or /home/user/workspace"
                      className="mayra-input flex-1 min-w-[220px] px-3 py-1.5 text-xs font-mono-tabular"
                    />
                    <button
                      type="submit"
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Allow Directory</span>
                    </button>
                  </form>

                  {allowedDirMsg && (
                    <div className={`text-[11px] ${allowedDirMsg.ok ? "text-emerald-400" : "text-rose-400"}`}>
                      {allowedDirMsg.text}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {allowedDirs.length === 0 ? (
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        No custom directories added (using safe default Home folders &amp; project workspace only).
                      </div>
                    ) : (
                      allowedDirs.map((dir) => (
                        <div
                          key={dir}
                          className="mayra-card px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-mono-tabular truncate">{dir}</span>
                          <button
                            type="button"
                            onClick={() =>
                              void saveAllowedDirsList(
                                allowedDirs.filter((d) => d !== dir),
                                `Removed ${dir} from custom allowed directories.`
                              )
                            }
                            className="text-rose-400 hover:underline text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 8. DESKTOP AUTOMATION (Kali HTTP Desktop Helper + WebSocket Companion Pairing) */}
            {settingsTab === "desktop_automation" && (
              <div className="space-y-4">
                <VisualIntelligenceSettings
                  settings={props.visualSettings}
                  onChange={props.onUpdateVisualSettings}
                  onTriggerDemoCursor={props.onTriggerVisualDemo}
                  onClearOverlay={props.onClearVisualOverlay}
                  onRunVisualCommand={props.onRunVisualCommand}
                />
                <DesktopHelperCard />

                <div className="mayra-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
                        <Laptop className="w-4 h-4" />
                        <span>WebSocket Companion Pairing (Optional)</span>
                      </h3>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                      Pair your own local Kali Linux / desktop Python agent over WebSocket (/ws/companion) with user-isolated sandbox permissions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={props.onDownloadZip}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>Download Python Bundle</span>
                  </button>
                </div>

                {!account ? (
                  <div className="mayra-panel p-4 flex items-center justify-between gap-3">
                    <span className="text-xs">Sign in to generate personal companion pairing tokens.</span>
                    {props.onOpenAuthModal && (
                      <button
                        type="button"
                        onClick={props.onOpenAuthModal}
                        className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        Sign In
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleCreatePairing} className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={pairingDeviceName}
                        onChange={(e) => setPairingDeviceName(e.target.value)}
                        placeholder="Device name (e.g. Kali Laptop)"
                        className="mayra-input flex-1 min-w-[200px] px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer"
                      >
                        Generate Pairing Token
                      </button>
                    </form>

                    {pairingMsg && (
                      <div className="text-xs text-emerald-400">{pairingMsg}</div>
                    )}

                    {newPairingToken && (
                      <div className="mayra-panel p-3 space-y-2 border" style={{ borderColor: "var(--m-accent)" }}>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>One-Time Companion Launch Command</span>
                          <button
                            type="button"
                            onClick={() => {
                              const cmd = `python3 -m backend.companion_agent --url ${window.location.origin.replace(/^http/, "ws")}/ws/companion --token ${newPairingToken}`;
                              void navigator.clipboard.writeText(cmd);
                              setPairingMsg("Copied companion launch command to clipboard.");
                            }}
                            className="mayra-card px-2 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                        </div>
                        <pre className="text-[11px] font-mono-tabular overflow-x-auto whitespace-pre-wrap">
                          {`python3 -m backend.companion_agent --url ${window.location.origin.replace(/^http/, "ws")}/ws/companion --token ${newPairingToken}`}
                        </pre>
                      </div>
                    )}

                    <div className="space-y-2">
                      {pairings.length === 0 ? (
                        <div className="text-xs" style={{ color: "var(--m-muted)" }}>
                          No companion devices paired yet.
                        </div>
                      ) : (
                        pairings.map((p) => (
                          <div key={p.id} className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs">
                            <div>
                              <div className="font-bold">{p.deviceName}</div>
                              <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                                {p.platform} · Status: {p.status}
                                {p.lastSeenAt ? ` · Last seen ${new Date(p.lastSeenAt).toLocaleString()}` : ""}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleRevokePairing(p.id)}
                              className="mayra-card px-2.5 py-1 text-[11px] text-rose-400 cursor-pointer"
                            >
                              Revoke
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
                </div>
              </div>
            )}

            {/* 9. INTEGRATIONS */}
            {settingsTab === "integrations" && (
              <div className="mayra-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                    Connected Tools &amp; Automation Switches
                  </h3>
                  {props.onNavigate && (
                    <button
                      type="button"
                      onClick={() => props.onNavigate?.("integrations")}
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open Contacts &amp; Launchers</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                    <div>
                      <div className="text-xs font-bold">Real-Time Web Search &amp; World Clock</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Enable live Google Search grounding and real-time clock queries.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={props.integrations.enableWebGrounding}
                    onChange={(e) =>
                      props.onUpdateIntegrations({
                        ...props.integrations,
                        enableWebGrounding: e.target.checked,
                      })
                    }
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-4 h-4 shrink-0 text-rose-400" />
                    <div>
                      <div className="text-xs font-bold">YouTube Inline Video &amp; Music Player</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Embed requested YouTube tracks directly in chat responses.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={props.integrations.enableYouTubeEmbed}
                    onChange={(e) =>
                      props.onUpdateIntegrations({
                        ...props.integrations,
                        enableYouTubeEmbed: e.target.checked,
                      })
                    }
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-3">
                    <MessageCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                    <div>
                      <div className="text-xs font-bold">WhatsApp Automation</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Allow WhatsApp Web automation for {props.integrations.contacts.length} saved contact(s).
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={props.integrations.enableWhatsApp}
                    onChange={(e) =>
                      props.onUpdateIntegrations({
                        ...props.integrations,
                        enableWhatsApp: e.target.checked,
                      })
                    }
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>
              </div>
            )}

            {/* 10. NOTIFICATIONS */}
            {settingsTab === "notifications" && (
              <div className="mayra-card p-5 space-y-4">
                <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                  Notifications &amp; Routine Reminders
                </h3>

                <div className="mayra-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">Browser Notification Permission</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Current browser status:{" "}
                      <span className="font-mono-tabular font-semibold uppercase">
                        {notifPermission}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onRequestPermission?.("notifications")}
                    className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {notifPermission === "granted" ? "Re-verify Permission" : "Enable Notifications"}
                  </button>
                </div>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold">Desktop Notification Popups</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Display native system notifications when scheduled routines trigger.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={props.notificationsPrefs.desktopEnabled}
                    onChange={(e) =>
                      props.onUpdateNotificationsPrefs({
                        ...props.notificationsPrefs,
                        desktopEnabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold">Daily Routine Reminder Scheduler</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Monitor My Day scheduled times every 20 seconds and log reminders.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={props.notificationsPrefs.routineReminders}
                    onChange={(e) =>
                      props.onUpdateNotificationsPrefs({
                        ...props.notificationsPrefs,
                        routineReminders: e.target.checked,
                      })
                    }
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>

                <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold">Spoken Voice Notifications</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      MAYRA announces due tasks, routines, projects, and custom alerts naturally aloud (queued if in a voice call).
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={
                      props.notificationsPrefs.voiceNotificationsEnabled !== false &&
                      props.notificationsPrefs.reminderSound
                    }
                    onChange={(e) =>
                      props.onUpdateNotificationsPrefs({
                        ...props.notificationsPrefs,
                        voiceNotificationsEnabled: e.target.checked,
                        reminderSound: e.target.checked,
                      })
                    }
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>

                {/* Notification Categories, Quiet Hours & Dedicated Audio Controls */}
                <div className="mayra-panel p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold">Notification Categories &amp; Voice Cadence</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Choose which items MAYRA announces aloud and set dedicated notification volume &amp; speed.
                      </div>
                    </div>
                    {props.onTestSpokenNotification && (
                      <button
                        type="button"
                        onClick={props.onTestSpokenNotification}
                        className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Test Spoken Alert</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { key: "tasks", label: "Tasks" },
                        { key: "routines", label: "Routines & Reminders" },
                        { key: "projects", label: "Projects" },
                        { key: "custom", label: "Custom Alerts" },
                      ] as const
                    ).map((cat) => {
                      const cats = props.notificationsPrefs.spokenCategories || {
                        tasks: true,
                        routines: true,
                        projects: true,
                        custom: true,
                      };
                      const checked = cats[cat.key] !== false;
                      return (
                        <label
                          key={cat.key}
                          className="mayra-card px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer"
                        >
                          <span className="font-semibold">{cat.label}</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              props.onUpdateNotificationsPrefs({
                                ...props.notificationsPrefs,
                                spokenCategories: {
                                  ...cats,
                                  [cat.key]: e.target.checked,
                                },
                              })
                            }
                            style={{ accentColor: "var(--m-accent)" }}
                          />
                        </label>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Notification Volume</span>
                        <span className="font-mono-tabular">
                          {Math.round(
                            (props.notificationsPrefs.notificationVolume ?? 0.9) * 100
                          )}
                          %
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={props.notificationsPrefs.notificationVolume ?? 0.9}
                        onChange={(e) =>
                          props.onUpdateNotificationsPrefs({
                            ...props.notificationsPrefs,
                            notificationVolume: Number(e.target.value),
                          })
                        }
                        className="w-full cursor-pointer"
                        style={{ accentColor: "var(--m-accent)" }}
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Notification Speed</span>
                        <span className="font-mono-tabular">
                          {(props.notificationsPrefs.notificationSpeed ?? 1.12).toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.75"
                        max="1.5"
                        step="0.05"
                        value={props.notificationsPrefs.notificationSpeed ?? 1.12}
                        onChange={(e) =>
                          props.onUpdateNotificationsPrefs({
                            ...props.notificationsPrefs,
                            notificationSpeed: Number(e.target.value),
                          })
                        }
                        className="w-full cursor-pointer"
                        style={{ accentColor: "var(--m-accent)" }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: "var(--m-border)" }}>
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(props.notificationsPrefs.quietHoursEnabled)}
                        onChange={(e) =>
                          props.onUpdateNotificationsPrefs({
                            ...props.notificationsPrefs,
                            quietHoursEnabled: e.target.checked,
                          })
                        }
                        style={{ accentColor: "var(--m-accent)" }}
                      />
                      <span>Quiet Hours (mute non-urgent voice alerts)</span>
                    </label>
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        type="time"
                        value={props.notificationsPrefs.quietStartHHMM || "23:00"}
                        onChange={(e) =>
                          props.onUpdateNotificationsPrefs({
                            ...props.notificationsPrefs,
                            quietStartHHMM: e.target.value,
                          })
                        }
                        className="mayra-input px-2 py-1 text-xs font-mono-tabular"
                      />
                      <span style={{ color: "var(--m-muted)" }}>to</span>
                      <input
                        type="time"
                        value={props.notificationsPrefs.quietEndHHMM || "07:00"}
                        onChange={(e) =>
                          props.onUpdateNotificationsPrefs({
                            ...props.notificationsPrefs,
                            quietEndHHMM: e.target.value,
                          })
                        }
                        className="mayra-input px-2 py-1 text-xs font-mono-tabular"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t" style={{ borderColor: "var(--m-border)" }}>
                  <CustomNotificationsPanel
                    notificationsPrefs={props.notificationsPrefs}
                    onUpdateNotificationsPrefs={props.onUpdateNotificationsPrefs}
                    onTestNotification={props.onTestNotification}
                  />
                </div>
              </div>
            )}

            {/* 11. PRIVACY & SECURITY (Sessions, Verification, Password, Account Deletion) */}
            {settingsTab === "security" && (
              <div className="space-y-4">
                {!account ? (
                  <div className="mayra-card p-5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold">Account Security</div>
                      <div className="text-xs" style={{ color: "var(--m-muted)" }}>
                        Sign in to manage active sessions, password, email verification, and account deletion.
                      </div>
                    </div>
                    {props.onOpenAuthModal && (
                      <button
                        type="button"
                        onClick={props.onOpenAuthModal}
                        className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer"
                      >
                        Sign In
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="mayra-card p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                            Email Verification &amp; Password
                          </h3>
                          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                            {account.email} · {account.emailVerified ? "Verified" : "Verification pending"}
                          </p>
                        </div>
                        {!account.emailVerified && (
                          <button
                            type="button"
                            onClick={async () => {
                              const headers = await getAuthHeaders();
                              const res = await fetch("/api/auth/resend-verification", {
                                method: "POST",
                                credentials: "include",
                                headers,
                              });
                              const data = await res.json();
                              setSecurityMsg(
                                data.emailDelivered
                                  ? "Verification code sent to your email."
                                  : "Verification requested, but SMTP is not configured on this server."
                              );
                            }}
                            className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer"
                          >
                            Send Verification Code
                          </button>
                        )}
                      </div>

                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setSecurityMsg(null);
                          const headers = await getAuthHeaders();
                          const res = await fetch("/api/auth/change-password", {
                            method: "POST",
                            credentials: "include",
                            headers: { ...headers, "Content-Type": "application/json" },
                            body: JSON.stringify({ currentPassword, newPassword }),
                          });
                          const data = await res.json();
                          if (res.ok) {
                            setCurrentPassword("");
                            setNewPassword("");
                            setSecurityMsg("Password updated securely.");
                          } else {
                            setSecurityMsg(data.error || "Password update failed.");
                          }
                        }}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2"
                      >
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Current password (if set)"
                          className="mayra-input px-3 py-2 text-xs"
                        />
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password (8+ chars)"
                          className="mayra-input px-3 py-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer"
                        >
                          Update Password
                        </button>
                      </form>
                      {securityMsg && <div className="text-xs text-emerald-400">{securityMsg}</div>}
                    </div>

                    <div className="mayra-card p-5 space-y-3">
                      <h4 className="text-sm font-bold">Active Sessions ({authSessionsList.length})</h4>
                      <div className="space-y-2">
                        {authSessionsList.map((s) => (
                          <div key={s.id} className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-semibold truncate">
                                {s.userAgent} {s.current ? "(Current Session)" : ""}
                              </div>
                              <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                                IP: {s.ip} · Active {new Date(s.lastActiveAt).toLocaleString()}
                              </div>
                            </div>
                            {!s.current && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const headers = await getAuthHeaders();
                                  await fetch(`/api/auth/sessions/${s.id}`, {
                                    method: "DELETE",
                                    credentials: "include",
                                    headers,
                                  });
                                  await fetchAuthSessions();
                                }}
                                className="mayra-card px-2.5 py-1 text-[11px] text-rose-400 cursor-pointer"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mayra-card p-5 space-y-3 border border-amber-500/35">
                      <div className="text-sm font-bold text-amber-400">
                        Request Admin Account Deletion Review
                      </div>
                      <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                        Submit a formal deletion request to platform administrators or cancel a pending request.
                      </p>
                      {account.deletionRequestedAt ? (
                        <div className="mayra-panel p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-bold text-amber-300">Deletion Request Pending Review</div>
                            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                              Requested {new Date(account.deletionRequestedAt).toLocaleString()}
                              {account.deletionReason ? ` · ${account.deletionReason}` : ""}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              const headers = await getAuthHeaders();
                              const res = await fetch("/api/auth/cancel-deletion", {
                                method: "POST",
                                credentials: "include",
                                headers,
                              });
                              if (res.ok) {
                                await refreshSession();
                                setSecurityMsg("Account deletion request cancelled.");
                              }
                            }}
                            className="mayra-card px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Cancel Request
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={deletionReasonInput}
                            onChange={(e) => setDeletionReasonInput(e.target.value)}
                            placeholder="Optional reason for deletion request..."
                            className="mayra-input flex-1 min-w-[220px] px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const headers = await getAuthHeaders();
                              const res = await fetch("/api/auth/request-deletion", {
                                method: "POST",
                                credentials: "include",
                                headers: { ...headers, "Content-Type": "application/json" },
                                body: JSON.stringify({ reason: deletionReasonInput }),
                              });
                              if (res.ok) {
                                setDeletionReasonInput("");
                                await refreshSession();
                                setSecurityMsg("Deletion request submitted for administrator review.");
                              }
                            }}
                            className="mayra-card px-4 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Request Deletion
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mayra-card p-5 space-y-3 border border-rose-500/40">
                      <div className="text-sm font-bold text-rose-400 flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4" />
                        <span>Delete Account Permanently</span>
                      </div>
                      <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                        Type <strong>DELETE</strong> to permanently remove your account, encrypted BYOK keys, and workspace data immediately.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={deleteConfirmText}
                          onChange={(e) => setDeleteConfirmText(e.target.value)}
                          placeholder='Type "DELETE" to confirm'
                          className="mayra-input px-3 py-2 text-xs font-mono-tabular w-56"
                        />
                        <button
                          type="button"
                          disabled={deleteConfirmText !== "DELETE"}
                          onClick={async () => {
                            const headers = await getAuthHeaders();
                            const res = await fetch("/api/auth/account", {
                              method: "DELETE",
                              credentials: "include",
                              headers: { ...headers, "Content-Type": "application/json" },
                              body: JSON.stringify({ confirm: "DELETE" }),
                            });
                            if (res.ok) {
                              setDeleteConfirmText("");
                              await signOutUser();
                              await refreshSession();
                            }
                          }}
                          className="px-4 py-2 text-xs font-bold bg-rose-600 text-white rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          Delete Account
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 12. DATA IMPORT & EXPORT */}
            {settingsTab === "data" && (
              <div className="mayra-card p-5 space-y-4">
                <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                  Data Portability, JSON Import/Export &amp; Backups
                </h3>

                {dataMsg && (
                  <div className="mayra-panel px-3 py-2 text-xs text-emerald-400 font-medium">
                    {dataMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setJsonModalTarget("myday")}
                    className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold">01. My Day Routines JSON</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Validate, preview, import &amp; export daily tasks
                      </div>
                    </div>
                    <FileJson className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setJsonModalTarget("goals")}
                    className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold">02. Goals &amp; Roadmap JSON</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Import &amp; export goals and milestones
                      </div>
                    </div>
                    <FileJson className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setJsonModalTarget("learning")}
                    className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold">06. Learning Center JSON</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Import &amp; export subjects, topics &amp; study logs
                      </div>
                    </div>
                    <FileJson className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setJsonModalTarget("projects")}
                    className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold">Projects JSON</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Import &amp; export {props.projects.length} project records
                      </div>
                    </div>
                    <FileJson className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      if (account) {
                        const headers = await getAuthHeaders();
                        const res = await fetch("/api/account/export", { credentials: "include", headers });
                        if (res.ok) {
                          const data = await res.json();
                          const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = "mayra-cloud-backup.json";
                          a.click();
                          URL.revokeObjectURL(url);
                          setDataMsg("Downloaded validated cloud workspace backup.");
                          return;
                        }
                      }
                      exportWorkspaceBackup();
                    }}
                    className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                  >
                    <div>
                      <div className="text-xs font-bold">Export Full Account Backup</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Complete workspace JSON archive
                      </div>
                    </div>
                    <Download className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  </button>

                  {account && (
                    <label className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer hover:opacity-90">
                      <div>
                        <div className="text-xs font-bold">Restore Account Backup</div>
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                          Upload a mayra-cloud-backup.json file
                        </div>
                      </div>
                      <Upload className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                      <input
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const reader = new FileReader();
                          reader.onload = async (ev) => {
                            try {
                              const parsed = JSON.parse(String(ev.target?.result || "{}"));
                              const headers = await getAuthHeaders();
                              const res = await fetch("/api/account/restore", {
                                method: "POST",
                                credentials: "include",
                                headers: { ...headers, "Content-Type": "application/json" },
                                body: JSON.stringify(parsed),
                              });
                              setDataMsg(
                                res.ok
                                  ? "Cloud backup restored! Reloading workspace..."
                                  : "Backup restore rejected."
                              );
                            } catch {
                              setDataMsg("Invalid JSON backup file.");
                            }
                          };
                          reader.readAsText(f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={props.onDownloadZip}
                    className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                  >
                    <div>
                      <div className="text-xs font-bold">Download Complete Project ZIP</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Web app + Python Kali Linux automation agent
                      </div>
                    </div>
                    <Download className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => props.onNavigate?.("memory")}
                    className="mayra-panel p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                  >
                    <div>
                      <div className="text-xs font-bold">Memory JSON Store</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Import, export &amp; inspect {props.memories.length} memories
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  </button>
                </div>

                {jsonModalTarget && jsonModalTarget !== "projects" && (
                  <JsonImportExportModal
                    open
                    target={jsonModalTarget}
                    onClose={() => setJsonModalTarget(null)}
                    myLife={props.myLife}
                    learningSubjects={props.learningSubjects}
                    projects={props.projects}
                    onCommitMyLife={props.onUpdateMyLife}
                    onCommitLearning={props.onUpdateLearningSubjects}
                    onCommitProjects={props.onUpdateProjects}
                  />
                )}

                {/* Safeguarded Destructive Controls */}
                <div className="pt-3 border-t space-y-2.5" style={{ borderColor: "var(--m-border)" }}>
                  <div className="mayra-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">Clear All Chat History</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Permanently removes {props.sessions.length} saved chat sessions.
                      </div>
                    </div>
                    {confirmAction === "clear_chats" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            props.onClearAllSessions();
                            setConfirmAction(null);
                            setDataMsg("Cleared all saved chat sessions.");
                          }}
                          className="px-3 py-1.5 text-xs font-bold bg-rose-600 text-white rounded-lg cursor-pointer"
                        >
                          Confirm Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmAction("clear_chats")}
                        className="mayra-card px-3 py-1.5 text-xs font-semibold text-rose-400 cursor-pointer flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear History</span>
                      </button>
                    )}
                  </div>

                  <div className="mayra-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">Reset Visual Studio Defaults</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Restores {DEFAULT_STUDIO_CONFIG.theme} layout, widgets, and chrome defaults.
                      </div>
                    </div>
                    {confirmAction === "reset_studio" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            props.onResetStudio();
                            setConfirmAction(null);
                            setDataMsg("Reset layout and studio defaults.");
                          }}
                          className="px-3 py-1.5 text-xs font-bold bg-rose-600 text-white rounded-lg cursor-pointer"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmAction("reset_studio")}
                        className="mayra-card px-3 py-1.5 text-xs font-semibold text-rose-400 cursor-pointer flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Studio</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 13. KEYBOARD SHORTCUTS */}
            {settingsTab === "shortcuts" && (
              <div className="mayra-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                      Keyboard Shortcuts Manager
                    </h3>
                    <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Customize global navigation, chat search, sidebar toggle, theme cycling, and quick-command hotkeys.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={shortcutFilter}
                      onChange={(e) => setShortcutFilter(e.target.value)}
                      placeholder="Filter shortcuts..."
                      className="mayra-input px-2.5 py-1.5 text-xs w-40"
                    />
                    {props.onUpdateKeyboardShortcuts && (
                      <button
                        type="button"
                        onClick={() => props.onUpdateKeyboardShortcuts?.(DEFAULT_SHORTCUT_DEFAULTS)}
                        className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Reset Defaults
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ["newChat", "Start New Chat", "Opens a fresh conversation"],
                      ["voiceMode", "Hands-Free Voice Mode", "Launches full-screen voice orb"],
                      ["openSettings", "Open Settings", "Jumps to MAYRA Settings"],
                      ["commandPalette", "Command Palette (Ctrl+K)", "Search chats, plugins, tasks & apps"],
                      ["focusInput", "Focus Chat Composer", "Focuses the bottom message box"],
                      ["searchChats", "Search Chats in Sidebar", "Switches sidebar to Chats & focuses search"],
                      ["toggleSidebar", "Toggle Left Sidebar", "Shows/hides the navigation drawer"],
                      ["toggleTheme", "Cycle Theme Preset", "Switches between the 5 workspace themes"],
                    ] as Array<[keyof KeyboardShortcutMap, string, string]>
                  )
                    .filter(([, label, desc]) => {
                      const q = shortcutFilter.trim().toLowerCase();
                      return !q || label.toLowerCase().includes(q) || desc.toLowerCase().includes(q);
                    })
                    .map(([keyName, label, desc]) => {
                      const current = {
                        ...DEFAULT_SHORTCUT_DEFAULTS,
                        ...(props.keyboardShortcuts || {}),
                      };
                      return (
                        <div key={keyName} className="mayra-panel p-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{label}</div>
                            <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                              {desc}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={current[keyName] || ""}
                            onChange={(e) =>
                              props.onUpdateKeyboardShortcuts?.({
                                ...current,
                                [keyName]: e.target.value,
                              })
                            }
                            className="mayra-input w-32 px-2.5 py-1 text-xs font-mono-tabular text-center shrink-0"
                            aria-label={`Shortcut for ${label}`}
                          />
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 14. USAGE & QUOTAS */}
            {settingsTab === "usage" && (
              <div className="mayra-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                      Usage &amp; Quota Manager
                    </h3>
                    <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Live Gemini vs Groq telemetry, daily &amp; monthly quota enforcement, model breakdown, and error tracking.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {usageSummary && (
                      <span className="mayra-panel px-2.5 py-1 text-[10px] font-bold">
                        {usageSummary.usingCustomByok ? "BYOK Key Active" : "Platform Key Mode"}
                      </span>
                    )}
                    {account && (
                      <button
                        type="button"
                        onClick={() => void fetchUsageSummary()}
                        className="mayra-panel px-2.5 py-1 text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Refresh</span>
                      </button>
                    )}
                  </div>
                </div>

                {!account ? (
                  <div className="mayra-panel p-4 flex items-center justify-between gap-3 text-xs">
                    <span>Sign in to inspect your per-account token usage, quotas, and model telemetry.</span>
                    {props.onOpenAuthModal && (
                      <button
                        type="button"
                        onClick={props.onOpenAuthModal}
                        className="mayra-accent-btn px-3 py-1.5 font-bold cursor-pointer"
                      >
                        Sign In
                      </button>
                    )}
                  </div>
                ) : usageSummary ? (
                  (() => {
                    const dailyPct = Math.round(
                      (usageSummary.dailyRequests / Math.max(1, usageSummary.dailyLimit)) * 100
                    );
                    const monthlyPct = Math.round(
                      (usageSummary.monthlyRequests / Math.max(1, usageSummary.monthlyLimit)) * 100
                    );
                    const maxHistoryReq = Math.max(
                      1,
                      ...(usageSummary.dailyHistory || []).map((d) => d.requests)
                    );
                    const geminiStats = usageSummary.byProvider?.gemini || { requests: 0, tokens: 0, errors: 0 };
                    const groqStats = usageSummary.byProvider?.groq || { requests: 0, tokens: 0, errors: 0 };

                    return (
                      <>
                        {/* Quota Warnings */}
                        {(dailyPct >= 80 || monthlyPct >= 80) && (
                          <div
                            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                              dailyPct >= 100 || monthlyPct >= 100
                                ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                                : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                            }`}
                          >
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {dailyPct >= 100 || monthlyPct >= 100
                                ? "Quota exhausted: Additional AI requests are blocked until quota resets or an admin increases your limit."
                                : `Quota warning: You have used ${Math.max(dailyPct, monthlyPct)}% of your allocated API quota.`}
                            </span>
                          </div>
                        )}

                        {/* Daily & Monthly Progress Bars */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="mayra-panel p-3.5 space-y-2">
                            <div className="flex justify-between text-xs">
                              <span className="font-semibold">Daily Quota (24h)</span>
                              <span className="font-mono-tabular font-bold" style={{ color: "var(--m-accent)" }}>
                                {usageSummary.dailyRequests} / {usageSummary.dailyLimit} ({usageSummary.remainingDaily} left)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-black/30 overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${Math.min(100, dailyPct)}%`,
                                  background:
                                    dailyPct >= 100
                                      ? "#f43f5e"
                                      : "linear-gradient(90deg, var(--m-accent), var(--m-accent-2))",
                                }}
                              />
                            </div>
                          </div>

                          <div className="mayra-panel p-3.5 space-y-2">
                            <div className="flex justify-between text-xs">
                              <span className="font-semibold">Monthly Quota (30d)</span>
                              <span className="font-mono-tabular font-bold" style={{ color: "var(--m-accent)" }}>
                                {usageSummary.monthlyRequests} / {usageSummary.monthlyLimit} ({usageSummary.remainingMonthly} left)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-black/30 overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${Math.min(100, monthlyPct)}%`,
                                  background:
                                    monthlyPct >= 100
                                      ? "#f43f5e"
                                      : "linear-gradient(90deg, var(--m-accent), var(--m-accent-2))",
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Core Totals + Gemini vs Groq Split */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="mayra-panel p-3">
                            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Gemini Requests</div>
                            <div className="text-lg font-extrabold font-mono-tabular">{geminiStats.requests}</div>
                            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                              {geminiStats.tokens.toLocaleString()} tok
                            </div>
                          </div>
                          <div className="mayra-panel p-3">
                            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Groq Requests</div>
                            <div className="text-lg font-extrabold font-mono-tabular">{groqStats.requests}</div>
                            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                              {groqStats.tokens.toLocaleString()} tok
                            </div>
                          </div>
                          <div className="mayra-panel p-3">
                            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Total Tokens</div>
                            <div className="text-lg font-extrabold font-mono-tabular">
                              {usageSummary.totalTokens.toLocaleString()}
                            </div>
                            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                              Avg {usageSummary.avgLatencyMs} ms
                            </div>
                          </div>
                          <div className="mayra-panel p-3">
                            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Failed Requests</div>
                            <div
                              className={`text-lg font-extrabold font-mono-tabular ${
                                usageSummary.errorCount > 0 ? "text-rose-400" : ""
                              }`}
                            >
                              {usageSummary.errorCount}
                            </div>
                            <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                              Out of {usageSummary.totalRequests} total
                            </div>
                          </div>
                        </div>

                        {/* 14-Day Real Usage Chart */}
                        {usageSummary.dailyHistory?.length > 0 && (
                          <div className="mayra-panel p-3.5 space-y-2">
                            <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                              14-Day Usage History
                            </div>
                            <div className="grid grid-cols-14 gap-1.5 items-end h-28 pt-1">
                              {usageSummary.dailyHistory.map((d) => {
                                const hPct = Math.round((d.requests / maxHistoryReq) * 100);
                                return (
                                  <div
                                    key={d.date}
                                    className="flex flex-col items-center gap-1 h-full justify-end"
                                    title={`${d.date}: ${d.requests} reqs (Gemini ${d.gemini}, Groq ${d.groq}, Err ${d.errors})`}
                                  >
                                    <div className="w-full max-w-[18px] h-20 rounded-t bg-black/25 flex flex-col justify-end overflow-hidden">
                                      <div
                                        className="w-full"
                                        style={{
                                          height: `${hPct}%`,
                                          background: "linear-gradient(180deg, var(--m-accent), var(--m-accent-2))",
                                        }}
                                      />
                                    </div>
                                    <span className="text-[9px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                                      {d.date.slice(5)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Model-Wise Breakdown */}
                        {usageSummary.byModel?.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-xs font-bold">Model-Wise Breakdown</div>
                            <div className="space-y-1">
                              {usageSummary.byModel.map((m) => (
                                <div
                                  key={`${m.provider}-${m.model}`}
                                  className="mayra-panel px-3 py-2 flex items-center justify-between text-[11px] font-mono-tabular"
                                >
                                  <span>
                                    <strong className="uppercase">{m.provider}</strong> · {m.model}
                                  </span>
                                  <span style={{ color: "var(--m-accent)" }}>
                                    {m.requests} req · {m.tokens.toLocaleString()} tok · {m.errors} err
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Recent Requests */}
                        <div className="space-y-1.5 max-h-56 overflow-y-auto">
                          <div className="text-xs font-bold">Recent API Requests</div>
                          {usageSummary.recent.length === 0 ? (
                            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                              No AI API requests logged yet.
                            </p>
                          ) : (
                            usageSummary.recent.map((r) => (
                              <div
                                key={r.id}
                                className="mayra-panel px-3 py-2 flex items-center justify-between text-[11px] font-mono-tabular gap-2"
                              >
                                <span className="truncate">
                                  {r.provider.toUpperCase()} · {r.model} · {r.endpoint}
                                  {r.status !== "ok" && (
                                    <span className="ml-2 text-rose-400">
                                      ({r.errorMessage || r.status})
                                    </span>
                                  )}
                                </span>
                                <span className="shrink-0" style={{ color: "var(--m-accent)" }}>
                                  {r.promptTokens + r.completionTokens} tok · {r.latencyMs}ms
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </>
                    );
                  })()
                ) : (
                  <div className="text-xs" style={{ color: "var(--m-muted)" }}>Loading usage telemetry...</div>
                )}
              </div>
            )}

            {/* 15. DIAGNOSTICS & SAFE UPDATE / BACKUP */}
            {settingsTab === "diagnostics" && (
              <div className="space-y-4">
                <div className="mayra-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                        Update &amp; Backup MAYRA AI
                      </h3>
                      <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Create a snapshot backup of conversations and .env before pulling updates safely.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {account && (
                        <button
                          type="button"
                          disabled={updateBusy}
                          onClick={async () => {
                            setUpdateBusy(true);
                            setUpdateMsg(null);
                            try {
                              const headers = await getAuthHeaders();
                              const r = await fetch("/api/system/backup", {
                                method: "POST",
                                credentials: "include",
                                headers,
                              });
                              const d = await r.json();
                              setUpdateMsg(
                                r.ok
                                  ? `Backup saved: ${d.filename} (${d.conversationsCount} chats)`
                                  : d.error || "Backup failed."
                              );
                              await fetchUpdateStatus();
                            } finally {
                              setUpdateBusy(false);
                            }
                          }}
                          className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                          <span>Create Backup</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updateBusy}
                        onClick={async () => {
                          setUpdateBusy(true);
                          setUpdateMsg(null);
                          try {
                            const headers = await getAuthHeaders();
                            const r = await fetch("/api/system/update", {
                              method: "POST",
                              credentials: "include",
                              headers,
                            });
                            const d = await r.json();
                            setUpdateMsg(d.message || d.error || "Update check complete.");
                            await fetchUpdateStatus();
                          } finally {
                            setUpdateBusy(false);
                          }
                        }}
                        className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${updateBusy ? "animate-spin" : ""}`} />
                        <span>Safe Update</span>
                      </button>
                    </div>
                  </div>

                  {updateStatus && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="mayra-panel p-3">
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Version</div>
                        <div className="font-bold font-mono-tabular">v{updateStatus.appVersion}</div>
                      </div>
                      <div className="mayra-panel p-3">
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Git Branch · Commit</div>
                        <div className="font-bold font-mono-tabular">
                          {updateStatus.gitBranch} · {updateStatus.gitCommit}
                        </div>
                      </div>
                      <div className="mayra-panel p-3">
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Saved Backups</div>
                        <div className="font-bold font-mono-tabular">{updateStatus.backups.length} snapshots</div>
                      </div>
                    </div>
                  )}

                  {updateMsg && (
                    <div className="mayra-panel px-3 py-2 text-xs">{updateMsg}</div>
                  )}
                </div>

                <div className="mayra-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                        Live System &amp; Provider Diagnostics
                      </h3>
                      <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Run real HTTP &amp; inference checks across Auth, Vault, Companion, Gemini, and Groq.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRunDiagnostics()}
                      disabled={diagRunning}
                      className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${diagRunning ? "animate-spin" : ""}`} />
                      <span>{diagRunning ? "Checking..." : "Run Full Diagnostics"}</span>
                    </button>
                  </div>

                  {diagResults.length > 0 && (
                    <div className="space-y-2">
                      {diagResults.map((d) => (
                        <div key={d.name} className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            {d.ok ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                            )}
                            <span className="font-semibold truncate">{d.name}</span>
                          </div>
                          <span className="text-[11px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                            {d.detail} {d.latencyMs !== undefined ? `· ${d.latencyMs}ms` : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== INTEGRATIONS & CONTACTS DIRECTORY ====================
  const addContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;
    const nextContact: SavedContact = {
      id: `c-${Date.now()}`,
      name: contactName.trim(),
      phone: contactPhone.trim(),
      notes: contactNotes.trim() || undefined,
      trusted: contactTrusted,
    };
    props.onUpdateIntegrations({
      ...props.integrations,
      contacts: [nextContact, ...props.integrations.contacts],
    });
    setContactName("");
    setContactPhone("");
    setContactNotes("");
    setContactTrusted(false);
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Integrations, Quick Launchers &amp; Contacts</h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Run live automation tests and manage trusted WhatsApp recipients. Integration feature toggles live in Settings → Integrations.
          </p>
        </div>
        {props.onNavigate && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => props.onNavigate?.("plugins")}
              className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Manage in Plugins</span>
            </button>
          </div>
        )}
      </div>

      {/* Google Workspace Hub (Gmail, Calendar, Meet, Tasks, Contacts, Sheets, Docs, Slides, Forms) */}
      <GoogleWorkspacePanel />

      {/* Quick Command Launchers */}
      <div className="mayra-card p-4 space-y-2.5">
        <div className="text-xs font-bold">Test Agent &amp; Automation Commands</div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => props.onRunIntegrationTestPrompt("What is the current time in India and Japan right now?")}
            className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            India &amp; Japan Live Time
          </button>
          <button
            type="button"
            onClick={() => props.onRunIntegrationTestPrompt("Mayra open YouTube and play Kesariya song")}
            className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            Play Song on YouTube
          </button>
          <button
            type="button"
            onClick={() => props.onRunIntegrationTestPrompt("Message Rahul on WhatsApp saying Hey bro, free tonight?")}
            className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            Message Rahul on WhatsApp
          </button>
          <button
            type="button"
            onClick={() =>
              props.onRunIntegrationTestPrompt(
                "Read https://example.com and give me a concise summary with verified sources."
              )
            }
            className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            Read Webpage
          </button>
          <button
            type="button"
            onClick={() =>
              props.onRunIntegrationTestPrompt(
                "Write a professional sick leave email application to my manager for tomorrow."
              )
            }
            className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            Smart Write Email
          </button>
        </div>
      </div>

      {/* WhatsApp Contacts Directory */}
      <div className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold">Saved Contacts (for WhatsApp Commands)</div>
          <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            Trusted contacts open directly; new or untrusted contacts require confirmation.
          </span>
        </div>
        <form onSubmit={addContact} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Name (e.g. Rahul)"
            className="mayra-input px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="Phone (e.g. 919876543210)"
            className="mayra-input px-3 py-2 text-xs font-mono-tabular"
          />
          <input
            type="text"
            value={contactNotes}
            onChange={(e) => setContactNotes(e.target.value)}
            placeholder="Note (optional)"
            className="mayra-input px-3 py-2 text-xs"
          />
          <label className="flex items-center gap-1.5 text-xs cursor-pointer px-2">
            <input
              type="checkbox"
              checked={contactTrusted}
              onChange={(e) => setContactTrusted(e.target.checked)}
              style={{ accentColor: "var(--m-accent)" }}
            />
            <span>Trusted</span>
          </label>
          <button
            type="submit"
            className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Save Contact
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {props.integrations.contacts.map((c) => (
            <div key={c.id} className="mayra-panel p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">{c.name}</span>
                  {c.trusted && (
                    <span className="text-[10px] font-semibold text-emerald-400">Trusted</span>
                  )}
                </div>
                <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                  +{c.phone.replace(/^\+/, "")}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    props.onUpdateIntegrations({
                      ...props.integrations,
                      contacts: props.integrations.contacts.map((x) =>
                        x.id === c.id ? { ...x, trusted: !x.trusted } : x
                      ),
                    })
                  }
                  className="mayra-card px-2 py-1 text-[10px] font-semibold cursor-pointer"
                  title="Toggle trusted automation"
                >
                  {c.trusted ? "Untrust" : "Trust"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    props.onUpdateIntegrations({
                      ...props.integrations,
                      contacts: props.integrations.contacts.filter((x) => x.id !== c.id),
                    })
                  }
                  className="opacity-60 hover:text-rose-400 p-1 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
