export type PageId =
  | "dashboard"
  | "myday"
  | "goals"
  | "activity"
  | "productivity"
  | "linux"
  | "learning"
  | "intelligence"
  | "automation"
  | "files"
  | "commands"
  | "chat"
  | "voice"
  | "history"
  | "memory"
  | "projects"
  | "profile"
  | "settings"
  | "integrations"
  | "plugins"
  | "g_gmail"
  | "g_calendar"
  | "g_drive"
  | "g_tasks"
  | "map"
  | "system_center"
  | "agents_hub"
  | "mission_control"
  | "brain"
  | "power_50"
  | "japan_dream"
  | "yuvahi"
  | "social_mode"
  | "docs_hub"
  | "help"
  | "admin";

export type SettingsCategoryId =
  | "general"
  | "personalization"
  | "appearance"
  | "providers"
  | "voice"
  | "voice_personality"
  | "memory"
  | "permissions"
  | "desktop_automation"
  | "integrations"
  | "notifications"
  | "security"
  | "data"
  | "shortcuts"
  | "usage"
  | "diagnostics";

export interface UserAccount {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  role: "user" | "admin";
  emailVerified: boolean;
  suspended?: boolean;
  onboardingCompleted: boolean;
  onboardingStep?: number;
  dailyQuotaLimit?: number;
  monthlyQuotaLimit?: number;
  deletionRequestedAt?: string | null;
  deletionReason?: string | null;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface KeyStatusInfo {
  configured: boolean;
  masked: string | null;
  effectiveConfigured?: boolean;
  source?: "user_byok" | "platform_env" | "none";
}

export interface UserKeysSummary {
  gemini: KeyStatusInfo;
  groq: KeyStatusInfo;
}

export interface UsageSummary {
  totalRequests: number;
  dailyRequests: number;
  dailyLimit: number;
  remainingDaily: number;
  monthlyRequests: number;
  monthlyLimit: number;
  remainingMonthly: number;
  totalTokens: number;
  avgLatencyMs: number;
  errorCount: number;
  usingCustomByok?: boolean;
  byProvider: Record<string, { requests: number; tokens: number; errors?: number }>;
  byModel: Array<{
    provider: string;
    model: string;
    requests: number;
    tokens: number;
    errors: number;
  }>;
  dailyHistory: Array<{
    date: string;
    requests: number;
    gemini: number;
    groq: number;
    tokens: number;
    errors: number;
  }>;
  recent: Array<{
    id: number;
    provider: string;
    model: string;
    endpoint: string;
    promptTokens: number;
    completionTokens: number;
    latencyMs: number;
    status: string;
    errorMessage?: string | null;
    createdAt: string;
  }>;
}

export interface SupportTicket {
  id: number;
  userId: number;
  userEmail: string;
  subject: string;
  category: string;
  message: string;
  screenshotMeta?: string | null;
  status: "open" | "in_progress" | "resolved" | "closed";
  adminReply?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SystemAnnouncement {
  id: number;
  title: string;
  body: string;
  level: "info" | "warning" | "success";
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export interface CompanionPairing {
  id: number;
  deviceName: string;
  platform: string;
  status: string;
  lastSeenAt?: string | null;
  createdAt: string;
}

export interface PromptTemplateItem {
  id: string;
  title: string;
  category: string;
  prompt: string;
  tags?: string[];
  favorite?: boolean;
}

export interface ClipboardSnippetItem {
  id: string;
  label: string;
  content: string;
  pinned?: boolean;
  createdAt: string;
}

export interface CommandVaultItem {
  id: string;
  title: string;
  command: string;
  tags: string;
}

export interface KnowledgeEntryItem {
  id: string;
  title: string;
  category: string;
  summary: string;
  updatedAt: string;
}

export interface MeetingNoteItem {
  id: string;
  title: string;
  date: string;
  summary: string;
  actionItems: string;
}

export interface VaultState {
  prompts: PromptTemplateItem[];
  clipboard: ClipboardSnippetItem[];
  commands: CommandVaultItem[];
  knowledge: KnowledgeEntryItem[];
  meetingNotes: MeetingNoteItem[];
}

export interface KeyboardShortcutMap {
  newChat: string;
  voiceMode: string;
  openSettings: string;
  commandPalette: string;
  focusInput: string;
  searchChats?: string;
  toggleSidebar?: string;
  toggleTheme?: string;
}

export type VoicePhase = "idle" | "listening" | "thinking" | "speaking" | "interrupted";

export type WelcomeLanguage = "Hindi" | "Hinglish" | "English" | "Japanese";

export type GreetingCategory =
  | "general"
  | "morning"
  | "afternoon"
  | "evening"
  | "night"
  | "first_activation"
  | "returning";

export type GreetingPersonality = "warm" | "professional" | "playful" | "energetic" | "calm";

export type HumorFrequency = "off" | "low" | "medium" | "high";

export type EmotionMode =
  | "auto"
  | "happy"
  | "excited"
  | "curious"
  | "calm"
  | "confident"
  | "playful"
  | "concerned"
  | "empathetic"
  | "surprised"
  | "thoughtful";

export interface WelcomeSentenceItem {
  id: string;
  text: string;
  language: WelcomeLanguage;
  enabled: boolean;
  isCustom?: boolean;
  category?: GreetingCategory;
  personality?: GreetingPersonality;
}

export interface VoicePersonalitySettings {
  startupVoiceEnabled: boolean;
  sentences: WelcomeSentenceItem[];
  recentSpokenIds: string[];
  defaultTone: "cute_energetic" | "warm_calm" | "crisp_pro";
  greetingFrequency?: "once_per_session" | "every_activation";
  quietMode?: boolean;
  humorFrequency?: HumorFrequency;
  emotionMode?: EmotionMode;
}

export interface VoiceTurnEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

export interface CustomNotificationAlert {
  id: string;
  title: string;
  message: string;
  timeHHMM?: string;
  repeat: "once" | "daily" | "interval";
  intervalMinutes?: number;
  priority?: "normal" | "urgent";
  sound: boolean;
  desktopPush: boolean;
  enabled: boolean;
  lastTriggeredKey?: string;
}

export interface NotificationSettings {
  desktopEnabled: boolean;
  routineReminders: boolean;
  reminderSound: boolean;
  voiceNotificationsEnabled?: boolean;
  spokenCategories?: {
    tasks: boolean;
    routines: boolean;
    projects: boolean;
    custom: boolean;
  };
  quietHoursEnabled?: boolean;
  quietStartHHMM?: string;
  quietEndHHMM?: string;
  notificationVolume?: number;
  notificationSpeed?: number;
  customAlerts?: CustomNotificationAlert[];
}

export type ThemeId =
  | "velvet-sphere"
  | "aurora-glass"
  | "ivory-editorial"
  | "midnight-obsidian"
  | "oceanic-studio"
  | "noola-sanctuary"
  | "serenya-botanical"
  | "dark-dev"
  | "ethical-hacker"
  | "sakura"
  | "enterprise"
  | "obsidian-luxe"
  | "studio-dusk"
  | "haunted";

import type { AiProviderId } from "./aiProviders";

export type HackerAccentId = "red-green" | "blue-red";
export type ProviderId = AiProviderId;
export type LanguageId = "Hindi" | "English" | "Japanese";
export type VoiceModelId =
  | "hindi_girl"
  | "romantic_girl"
  | "hindi_cute_girl"
  | "japanese_girl"
  | "japanese_soft_girl"
  | "japanese_bright_girl"
  | "english_girl"
  | "pro_girl"
  | "english_cute_girl"
  | "hindi_boy"
  | "hindi_cute_boy"
  | "anime_boy"
  | "japanese_cute_boy"
  | "english_boy"
  | "command_boy"
  | "bhoot_hunter";
export type ResponseStyleMode = "adaptive" | "concise" | "detailed";

export type PermissionKey =
  | "microphone"
  | "camera"
  | "contacts"
  | "screen_capture"
  | "accessibility"
  | "browser_control"
  | "file_access"
  | "application_control"
  | "notifications";

export type PermissionStatus = "granted" | "denied" | "prompt";

export interface PermissionEntry {
  key: PermissionKey;
  label: string;
  description: string;
  officialMechanism: string;
  status: PermissionStatus;
  updatedAt: string;
}

export interface OsCapabilities {
  platform: string;
  hasGuiDisplay: boolean;
  tools: Record<string, boolean>;
}

export type WidgetKind =
  | "hero"
  | "sections_hub"
  | "my_day"
  | "goals_snapshot"
  | "pomodoro_mini"
  | "linux_telemetry"
  | "learning_progress"
  | "quick_actions"
  | "ai_health"
  | "recent_chats"
  | "notifications_feed"
  | "projects_overview"
  | "custom";

export interface DashboardWidgetConfig {
  id: string;
  kind: WidgetKind;
  title: string;
  subtitle?: string;
  targetPage?: PageId;
  iconKey?: string;
  customContent?: string;
  customPrompt?: string;
  visible: boolean;
  order: number;
  colSpan: 1 | 2 | 3 | 4;
  heightPx: number;
  minHeightPx: number;
  maxHeightPx: number;
  bgColor?: string;
  borderColor?: string;
  borderWidth?: 1 | 2 | 3;
  borderRadiusPx?: number;
  opacity?: number;
  paddingPx?: number;
}

export interface SavedDashboardLayout {
  id: string;
  name: string;
  gridColumns: 1 | 2 | 3 | 4;
  gridGapPx: number;
  widgets: DashboardWidgetConfig[];
  savedAt: string;
}

export interface CustomColorPreset {
  id: string;
  name: string;
  bg: string;
  card: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  border: string;
}

export interface StudioConfig {
  theme: ThemeId;
  isLight: boolean;
  hackerAccent: HackerAccentId;
  customAccent: string;
  customGradientEnd: string;
  customBgColor: string;
  customCardColor: string;
  customTextColor: string;
  customMutedColor: string;
  customBorderColor: string;
  customHoverColor: string;
  shadowIntensity: number; // 0 - 100
  customColorPresets: CustomColorPreset[];
  backgroundImage: string;
  bgOpacity: number;
  coverImage: string;
  borderWidth: 1 | 2 | 3;
  borderRadius: "sharp" | "rounded" | "soft";
  radiusPx: number;
  shadowDepth: "none" | "subtle" | "elevated";
  fontFamily:
    | "Plus Jakarta Sans"
    | "Outfit"
    | "DM Sans"
    | "Manrope"
    | "Playfair Display"
    | "JetBrains Mono";
  fontScale: "compact" | "normal" | "large";
  fontSizePx: number;
  fontWeight: 400 | 500 | 600 | 700;
  textAlign: "left" | "center" | "right";
  headingScale: number; // 0.85 - 1.35
  lineHeight: number; // 1.25 - 1.9
  density: "compact" | "balanced" | "spacious";
  cardOpacity: number; // 0.5 - 1.0
  cardPaddingPx: number;
  cardMarginPx: number;
  gridColumns: 1 | 2 | 3 | 4;
  gridGapPx: number;
  animationsEnabled: boolean;
  bubbleStyle: "card" | "glass" | "minimal";
  orbStyle: "pulse" | "ring" | "minimal";
  orbSizePx: number;
  compactMode: boolean;
  // Chrome & Component Controls
  sidebarWidthPx: number;
  headerHeightPx: number;
  headerStyle: "solid" | "glass" | "minimal";
  buttonSize: "sm" | "md" | "lg";
  buttonStyle: "gradient" | "solid" | "outline" | "glass";
  inputStyle: "default" | "glass" | "underlined" | "pill";
  composerPaddingPx: number;
  separatorStyle: "hairline" | "glow" | "dashed" | "none";
  navLabelOverrides: Partial<Record<PageId, string>>;
  navIconOverrides: Partial<Record<PageId, string>>;
  hiddenNavIds?: PageId[];
  navOrder?: PageId[];
  workspaceSectionOrder?: PageId[];
  sectionTitles?: {
    core?: string;
    workspace?: string;
  };
  customSections?: CustomSidebarSection[];
  // Hero Banner & Image Customization
  heroHeightPx: number;
  heroWidthPct: number;
  heroImageMode: "full" | "partial";
  heroImageFit: "cover" | "contain" | "fill";
  heroImagePos: "center" | "top" | "bottom" | "left" | "right";
  heroImageZoom: number; // 100 - 200
  heroImagePanX: number; // 0 - 100
  heroImagePanY: number; // 0 - 100
  heroImageOpacity: number; // 0.1 - 1.0
  heroOverlayOpacity: number; // 0 - 0.95
  heroTextSize: "sm" | "md" | "lg" | "xl";
  // Dashboard Widget System
  widgets: DashboardWidgetConfig[];
  savedLayouts: SavedDashboardLayout[];
  activeLayoutId?: string;
}

export interface CustomSidebarItem {
  id: string;
  label: string;
  iconKey: string;
  kind: "page" | "prompt" | "url" | "app";
  target: string;
}

export interface CustomSidebarSection {
  id: string;
  title: string;
  collapsed?: boolean;
  items: CustomSidebarItem[];
}

export interface ActivityLogItem {
  id: string;
  kind: "chat" | "file" | "command" | "automation" | "system";
  title: string;
  detail: string;
  status: "ok" | "error" | "restricted";
  timestamp: string;
  targetPage?: PageId;
}

export interface ProductivityNote {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface AgendaEventItem {
  id: string;
  title: string;
  date: string;
  timeHHMM: string;
  category: "Work" | "Study" | "Personal";
}

export interface ProductivityState {
  notes: ProductivityNote[];
  focusMinutesToday: number;
  completedPomodoros: number;
  agendaEvents: AgendaEventItem[];
}

export interface LearningTopic {
  id: string;
  title: string;
  done: boolean;
}

export interface LearningSubject {
  id: "cybersecurity" | "python" | "japanese" | "bcom";
  name: string;
  currentModule: string;
  hoursLogged: number;
  targetHours: number;
  topics: LearningTopic[];
  notes: string;
}

export interface AutomationStep {
  id: string;
  tool: "ai_prompt" | "desktop_app" | "terminal_cmd" | "web_search" | "read_webpage" | "media_control" | "file_organize";
  input: string;
}

export interface AutomationWorkflow {
  id: string;
  name: string;
  description: string;
  trigger: string;
  enabled: boolean;
  steps: AutomationStep[];
  runCount: number;
  lastRunAt?: string;
  lastStatus?: string;
}

export interface AutomationRunLog {
  id: string;
  workflowId: string;
  workflowName: string;
  status: "verified" | "partial" | "failed";
  summary: string;
  timestamp: string;
}

export interface CustomShortcut {
  id: string;
  label: string;
  kind: "app" | "prompt" | "media" | "url" | "terminal";
  target: string;
  iconKey: string;
}

export interface GfModeConfig {
  enabled: boolean;
  affectionLevel: number; // 10 - 100
  speakingStyle: "warm_playful" | "caring_calm" | "cheerful_cute";
  languageMix: "Hinglish" | "Hindi" | "English" | "Japanese";
  preferredVoice: VoiceModelId;
  customNotes: string;
}

export interface MyLifeGoal {
  id: string;
  title: string;
  emoji?: string;
  notes?: string;
  category: "Career" | "Personal";
  horizon: "Short-Term" | "Long-Term";
  progress: number;
  targetDate?: string;
  completed: boolean;
  createdAt: string;
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  emoji?: string;
  notes?: string;
  phase: string;
  targetDate?: string;
  progress: number;
  completed: boolean;
}

export interface DailyRoutineTask {
  id: string;
  title: string;
  emoji?: string;
  notes?: string;
  timeHHMM: string;
  recurring: "daily" | "weekdays" | "weekends" | "once";
  priority: "high" | "medium" | "low";
  reminderEnabled: boolean;
  streak: number;
  lastCompletedDate?: string;
  completionDates: string[];
  createdAt: string;
}

export interface MyLifeState {
  goals: MyLifeGoal[];
  milestones: RoadmapMilestone[];
  routines: DailyRoutineTask[];
}

export interface GeminiModelInfo {
  id: string;
  label: string;
  tier: "standard" | "paid";
}

export interface GroqModelInfo {
  id: string;
  label: string;
}

export interface VoiceModelInfo {
  id: VoiceModelId;
  label: string;
  language: LanguageId;
  pythonEngine: string;
  geminiVoice: string;
  bcp47: string;
  style: string;
  gender?: "female" | "male" | "horror";
  desc?: string;
  defaultPitch?: number;
  defaultRate?: number;
  sampleLine?: string;
}

export interface YouTubeTrack {
  videoId: string;
  title: string;
  url: string;
}

export interface ClientActionPayload {
  type:
    | "play_youtube"
    | "control_media"
    | "send_whatsapp"
    | "confirm_whatsapp"
    | "make_call"
    | "send_sms"
    | "open_app"
    | "smart_document"
    | "open_web_search"
    | "open_website"
    | "navigate_page"
    | "world_time"
    | "desktop_action"
    | "permission_request"
    | "open_map"
    | "my_life_update";
  title: string;
  subtitle: string;
  verified?: boolean;
  appName?: string;
  autoLaunched?: boolean;
  url?: string;
  embedUrl?: string;
  videoId?: string;
  youtubeQueue?: YouTubeTrack[];
  mediaCommand?: "play" | "pause" | "next" | "previous" | "mute" | "unmute" | "stop" | "volume_up" | "volume_down";
  query?: string;
  contactName?: string;
  phone?: string;
  message?: string;
  page?: string;
  documentKind?: "email" | "whatsapp" | "application" | "document";
  documentSubject?: string;
  documentBody?: string;
  permissionKey?: PermissionKey;
  mapQuery?: string;
  mapPlaces?: GroundingSource[];
  latLng?: { latitude: number; longitude: number };
  timeInfo?: {
    location: string;
    formattedTime: string;
    timezone: string;
  };
  myLifeAction?: {
    op: "add_routine" | "complete_routine" | "add_goal" | "add_milestone" | "report";
    title?: string;
    timeHHMM?: string;
    recurring?: "daily" | "weekdays" | "weekends" | "once";
    priority?: "high" | "medium" | "low";
    category?: "Career" | "Personal";
    horizon?: "Short-Term" | "Long-Term";
    phase?: string;
    targetDate?: string;
  };
  desktopOffline?: boolean;
  desktopEndpoint?: string;
  powerAction?: "restart" | "poweroff";
}

export interface AgentTraceStep {
  step: number;
  tool: string;
  status: "verified" | "denied" | "environment_restricted" | "needs_confirmation" | "error";
  detail: string;
}

export interface PlannedTaskStep {
  id: number;
  title: string;
  toolHint: string;
  argsHint?: Record<string, unknown>;
  dependsOn?: number[];
  status: "pending" | "completed" | "blocked" | "skipped";
  outcomeDetail?: string;
}

export interface ExecutionPlan {
  isComplex: boolean;
  goal: string;
  strategy: "direct" | "sequential";
  steps: PlannedTaskStep[];
  plannerSource: "heuristic" | "ai-decomposer";
}

export interface GroundingSource {
  title: string;
  uri: string;
  kind?: "web" | "maps";
  placeId?: string;
  reviewSnippets?: string[];
}

export type AiResponseMode = "fast" | "balanced" | "deep_reasoning" | "research" | "coding";

export interface ContextSourcesSummary {
  historyCount: number;
  projectTitle?: string;
  knowledgeFiles: string[];
  memoryCount: number;
  connectedIntegrations: string[];
}

export interface MessageFeedback {
  rating: "helpful" | "not_helpful";
  reason?: string;
  comment?: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  spokenText?: string;
  imagePreview?: string;
  attachmentName?: string;
  attachmentType?: string;
  providerUsed?: ProviderId;
  modelUsed?: string;
  failoverReason?: string;
  actions?: ClientActionPayload[];
  executionPlan?: ExecutionPlan;
  agentTrace?: AgentTraceStep[];
  groundingSources?: GroundingSource[];
  autoSavedKeys?: string[];
  timestamp: string;
  editedAt?: string;
  isPartial?: boolean;
  parentMessageId?: string;
  branchGroupId?: string;
  promptTokens?: number;
  completionTokens?: number;
  latencyMs?: number;
  feedback?: MessageFeedback;
  contextSources?: ContextSourcesSummary;
}

export interface ConversationFolder {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  pinned: boolean;
  updatedAt: string;
  archived?: boolean;
  folderId?: string | null;
  projectId?: string | null;
  deletedAt?: string | null;
  parentConversationId?: string | null;
  branchedFromMessageId?: string | null;
  branchLabel?: string | null;
  memoryEnabled?: boolean;
  includeProjectContext?: boolean;
  responseMode?: AiResponseMode;
  messageCount?: number;
  lastMessagePreview?: string;
}

export interface MemoryItem {
  id: string;
  key: string;
  text: string;
  category: "Personal" | "Coding" | "Preferences" | "Work";
  source: "auto" | "manual";
  createdAt: string;
  updatedAt?: string;
  projectId?: string;
  tags?: string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  stack: string;
  status: "Active" | "Completed" | "Planned";
  instructions?: string;
  memoryNotes?: string;
  files?: Array<{ id: string; name: string; sizeBytes?: number; mimeType?: string }>;
}

export interface KnowledgeCollection {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
}

export interface KnowledgeDocument {
  id: string;
  collectionId?: string | null;
  name: string;
  mimeType: string;
  sizeBytes: number;
  previewText: string;
  summaryShort?: string | null;
  summaryDetailed?: string | null;
  keyPoints?: string[];
  actionItems?: string[];
  createdAt: string;
}

export interface BackgroundJobItem {
  id: string;
  kind: "ai" | "research" | "automation" | "knowledge";
  title: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  progress: number;
  durationMs: number;
  detail?: string;
  resultSummary?: string;
  errorMessage?: string;
  retryable?: boolean;
  requiresConfirmation?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationInboxItem {
  id: string;
  title: string;
  message: string;
  category: "task" | "routine" | "project" | "custom" | "system" | "security";
  priority: "normal" | "urgent";
  read: boolean;
  dismissed?: boolean;
  targetPage?: PageId;
  createdAt: string;
}

export interface UserProfile {
  name: string;
  username: string;
  bio: string;
  avatarUrl: string;
  aiName: string;
  aiLogoText: string;
  aiLogoUrl: string;
  aiAvatarUrl: string;
  greeting: string;
  personality: string;
  systemInstructions: string;
  responseStyle: ResponseStyleMode;
  // Expanded Personal Profile Fields
  interests?: string;
  hobbies?: string;
  career?: string;
  goalsSummary?: string;
  instagramHandle?: string;
  facebookHandle?: string;
  mobileNumber?: string;
  preferencesNote?: string;
}

export interface SavedContact {
  id: string;
  name: string;
  phone: string;
  notes?: string;
  trusted?: boolean;
}

export interface IntegrationSettings {
  enableWebGrounding: boolean;
  enableYouTubeEmbed: boolean;
  enableWhatsApp: boolean;
  enableAutoMemory: boolean;
  contacts: SavedContact[];
}

export type MobilePerformancePreset = "auto" | "balanced" | "high" | "battery_2d";

export interface MobileDeviceSettings {
  geminiApiKey: string;
  groqApiKey: string;
  serverBaseUrl: string;
  performancePreset: MobilePerformancePreset;
}

