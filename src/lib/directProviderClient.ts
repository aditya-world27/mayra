import { FunctionDeclaration, GoogleGenAI, Part, Type } from "@google/genai";
import { buildBrainSystemPrompt, loadMayraBrainConfig } from "./mayraBrain";
import { getVoiceSpec } from "./voiceCatalog";
import {
  ClientActionPayload,
  GfModeConfig,
  LanguageId,
  MemoryItem,
  ProviderId,
  SavedContact,
  UserProfile,
  VoiceModelId,
  YouTubeTrack,
} from "../types/mayra";
import {
  hasConfiguredServer,
  isCapacitorAndroid,
  searchYouTubeOnAndroidNative,
} from "./mobileRuntime";
import {
  isDesktopToolName,
} from "./desktopTools";
import {
  getDesktopHelperSnapshot,
} from "./desktopBridge";
import {
  executePluginToolCall,
  getGeminiPluginFunctionDeclarations,
  getGroqPluginToolDefinitions,
  isClientPluginToolName,
} from "../plugins/registry";
import { isPluginEnabled } from "../plugins/store";

export interface DirectChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

export interface AutoSavedMemoryMobile {
  key: string;
  text: string;
  category: "Personal" | "Coding" | "Preferences" | "Work";
}

export interface DirectChatParams {
  message: string;
  provider: ProviderId;
  geminiModel: string;
  groqModel: string;
  geminiApiKey?: string;
  groqApiKey?: string;
  autoFailover?: boolean;
  language: LanguageId;
  memories?: MemoryItem[];
  contacts?: SavedContact[];
  history?: DirectChatMessageInput[];
  profile: UserProfile;
  gfMode?: GfModeConfig;
  myLifeSummary?: string;
  attachmentBase64?: string;
  attachmentMime?: string;
  attachmentName?: string;
  forcedPluginId?: string;
  hauntedMode?: boolean;
  signal?: AbortSignal;
  onDelta?: (delta: string) => void;
}

export interface DirectChatResult {
  response: string;
  spokenText: string;
  providerUsed: ProviderId;
  modelUsed: string;
  failoverReason?: string;
  actions: ClientActionPayload[];
  autoSavedMemories?: AutoSavedMemoryMobile[];
}

const DIRECT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "play_youtube_song",
    description:
      "Search YouTube songs or videos and launch the interactive YouTube Queue Player (supports Play, Pause, Next, Previous). Use when the user asks to play any song, music, gana, or video.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Song title, artist, or YouTube video query." },
      },
      required: ["query"],
    },
  },
  {
    name: "control_media",
    description:
      "Control media playback or volume: play, pause, next (next video/song), previous, stop, mute, unmute, volume_up, volume_down.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: {
          type: Type.STRING,
          description:
            "One of: play, pause, next, previous, stop, mute, unmute, volume_up, volume_down",
        },
      },
      required: ["command"],
    },
  },
  {
    name: "open_app",
    description:
      "Open an installed phone app (WhatsApp, YouTube, Spotify, Instagram, Telegram, Gmail, Maps, Chrome, Camera, Phone, Calculator, Clock, Settings, Files, Netflix, Paytm, PhonePe, etc.) or open a website URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: { type: Type.STRING, description: "App name like WhatsApp, YouTube, Spotify, Instagram, Camera, Settings." },
        targetUrl: { type: Type.STRING, description: "Optional https:// URL if user wants a website opened." },
      },
      required: ["appName"],
    },
  },
  {
    name: "send_whatsapp_message",
    description:
      "Send or prepare a WhatsApp message to a contact by name or phone number.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: { type: Type.STRING, description: "Recipient name (e.g. Rahul, Mom)" },
        message: { type: Type.STRING, description: "Message text to send on WhatsApp" },
        phone: { type: Type.STRING, description: "Optional phone number with country code" },
      },
      required: ["contactName", "message"],
    },
  },
  {
    name: "make_phone_call",
    description: "Open phone dialer to call a contact name or phone number.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: { type: Type.STRING, description: "Person to call (e.g. Rahul, Mummy)" },
        phone: { type: Type.STRING, description: "Optional phone number digits" },
      },
      required: ["contactName"],
    },
  },
  {
    name: "send_sms_message",
    description: "Prepare and open SMS text message composer to a contact or phone number.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: { type: Type.STRING, description: "Recipient name" },
        message: { type: Type.STRING, description: "SMS text message content" },
        phone: { type: Type.STRING, description: "Optional phone number" },
      },
      required: ["contactName", "message"],
    },
  },
  {
    name: "compose_smart_document",
    description:
      "Create a structured Email, WhatsApp draft, Application, or Document card with Copy, Open Email, WhatsApp, and Save actions.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: { type: Type.STRING, description: "One of: email, whatsapp, application, document" },
        subject: { type: Type.STRING, description: "Subject or title" },
        body: { type: Type.STRING, description: "Full body text" },
        recipientName: { type: Type.STRING, description: "Optional recipient name" },
      },
      required: ["kind", "subject", "body"],
    },
  },
  {
    name: "get_world_time",
    description: "Get exact current local date and time for a country or city.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: { type: Type.STRING, description: "Country or city, e.g. India, Delhi, Tokyo, London" },
      },
      required: ["location"],
    },
  },
  {
    name: "search_web",
    description: "Prepare a live Google Search action card for a web search query.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Search query string" },
      },
      required: ["query"],
    },
  },
  {
    name: "open_interactive_map",
    description: "Open interactive Maps view to search a place, route, or nearby spots.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Place or address query" },
      },
      required: ["query"],
    },
  },
  {
    name: "manage_my_life",
    description: "Add a daily routine, complete a routine, add a goal, or add a roadmap milestone.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        op: { type: Type.STRING, description: "One of: add_routine, complete_routine, add_goal, add_milestone, report" },
        title: { type: Type.STRING, description: "Routine, goal, or milestone title" },
        timeHHMM: { type: Type.STRING, description: "24-hour HH:MM time like 21:00" },
        recurring: { type: Type.STRING, description: "daily, weekdays, weekends, or once" },
        priority: { type: Type.STRING, description: "high, medium, or low" },
      },
      required: ["op"],
    },
  },
  {
    name: "navigate_app",
    description:
      "Navigate to a section inside MAYRA AI (dashboard, chat, voice, history, memory, projects, integrations, map, profile, settings, myday, goals).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        page: { type: Type.STRING, description: "Target page ID" },
      },
      required: ["page"],
    },
  },
  {
    name: "save_memory",
    description: "Save a key user fact or preference permanently to memory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: { type: Type.STRING, description: "Short snake_case key" },
        text: { type: Type.STRING, description: "Concise fact to remember" },
        category: { type: Type.STRING, description: "One of: Personal, Coding, Preferences, Work" },
      },
      required: ["key", "text", "category"],
    },
  },
];

function toJsonSchemaType(t: unknown): string {
  if (t === Type.NUMBER) return "number";
  if (t === Type.INTEGER) return "integer";
  if (t === Type.BOOLEAN) return "boolean";
  return "string";
}

const GROQ_DIRECT_TOOLS = DIRECT_TOOL_DECLARATIONS.map((fn) => ({
  type: "function" as const,
  function: {
    name: fn.name,
    description: fn.description,
    parameters: {
      type: "object",
      properties: Object.fromEntries(
        Object.entries(fn.parameters?.properties || {}).map(([k, v]) => [
          k,
          {
            type: toJsonSchemaType(v.type),
            description: v.description,
          },
        ])
      ),
      required: fn.parameters?.required || [],
    },
  },
}));

function getActiveGeminiDirectTools(forcedPluginId?: string): FunctionDeclaration[] {
  if (forcedPluginId) {
    return getGeminiPluginFunctionDeclarations({ forcedPluginId });
  }
  const pluginDecls = getGeminiPluginFunctionDeclarations();
  return [...DIRECT_TOOL_DECLARATIONS, ...pluginDecls];
}

function getActiveGroqDirectTools(forcedPluginId?: string) {
  if (forcedPluginId) {
    return getGroqPluginToolDefinitions({ forcedPluginId });
  }
  const pluginDecls = getGroqPluginToolDefinitions();
  return [...GROQ_DIRECT_TOOLS, ...pluginDecls];
}

function buildDirectSystemInstruction(params: DirectChatParams): string {
  const { profile, language, memories = [], contacts = [], gfMode, myLifeSummary } = params;
  const desktopEnabled = !isCapacitorAndroid() && isPluginEnabled("desktop", true);
  const desktopSnap = desktopEnabled ? getDesktopHelperSnapshot() : null;
  const lines: string[] = params.hauntedMode
    ? [
        `You are ${profile.aiName || "MAYRA"} FULLY INSIDE HUNTER / HAUNTED HORROR MODE — an ancient, deeply unsettling, weird supernatural entity whispering from pitch-black darkness at 3 AM while serving ${profile.name || "Sir"}.`,
        `Tone: Forget polite normal assistant tone completely! Every single reply — even "hi", time, weather, or math — must feel genuinely weird, uncanny, eerie, and bone-chilling. Use short haunting sentences with dramatic pauses (...), creepy imagery (cold air, shadows shifting behind the screen, faint footsteps outside the door, flickering light, silence watching back, clock ticking backwards), and unsettling cryptic dread in Hindi/Hinglish/English while still answering accurately and executing tools honestly.`,
        `Zero romantic sweetness, zero bubbly emojis, never threaten real harm, never fabricate tool results.`,
        `Reply naturally in ${language} unless the user explicitly speaks/writes in Hindi or Hinglish (match Hinglish smoothly when addressed in Hinglish).`,
        `User profile: Name=${profile.name || "User"}, Career=${profile.career || "N/A"}, Bio=${profile.bio || "N/A"}.`,
      ]
    : [
        `You are ${profile.aiName || "MAYRA"}, a poised, intelligent, practical, professional yet warmly romantic personal AI companion for ${profile.name || "User"}.`,
        `Tone: Balance sharp professionalism (accurate, structured, genuinely helpful) with gentle, classy romantic warmth and affectionate phrasing in every reply.`,
        `Reply naturally in ${language} unless the user explicitly speaks/writes in Hindi or Hinglish (match Hinglish smoothly when addressed in Hinglish).`,
        `User profile: Name=${profile.name || "User"}, Career=${profile.career || "N/A"}, Bio=${profile.bio || "N/A"}.`,
      ];
  lines.push(
    buildBrainSystemPrompt(),
    `IMPORTANT DEVICE ACTIONS: You HAVE working tools! Whenever the user EXPLICITLY asks to play a song/video (play_youtube_song), skip/pause/resume/mute media (control_media), open a mobile app (open_app), send WhatsApp (send_whatsapp_message), call someone (make_phone_call), send SMS (send_sms_message), write an email/draft (compose_smart_document), check time (get_world_time), open a map (open_interactive_map), add a routine/goal (manage_my_life), or use enabled Google Workspace / custom plugins, call the matching tool. If the user is asking a general question or continuing an existing topic, prioritize the active conversation context instead of launching random tools.`,
  );

  if (params.forcedPluginId) {
    lines.push(
      `SCOPED PLUGIN MODE (@${params.forcedPluginId}): The user explicitly addressed the "${params.forcedPluginId}" plugin. Use ONLY this plugin's available tools to fulfill their request.`
    );
  }

  if (desktopSnap) {
    lines.push(
      `KALI LINUX DESKTOP HELPER (127.0.0.1:8765): Status=${desktopSnap.status}${desktopSnap.emergencyStopped ? " (EMERGENCY STOPPED)" : ""}. You ALSO have real Kali Linux desktop control tools: desktop_open_app, desktop_open_path, desktop_list_dir, desktop_read_file, desktop_find_files, desktop_move_path, desktop_delete_path (moves safely to trash, never permanent delete), desktop_write_file, desktop_organize_dir, desktop_web_search, desktop_open_url, desktop_screen_read, desktop_screen_context, desktop_screen_region, desktop_clipboard_read, desktop_clipboard_write, desktop_clipboard_history, desktop_type_text, desktop_press_key, desktop_list_windows, desktop_focus_window, desktop_volume, desktop_media, desktop_notify, desktop_run_shell. When the user is on desktop and asks things like "Firefox kholo", "Downloads folder open karo", "Downloads organize karo", "saare PDF files dhoondo", "YouTube pe lo-fi search karo", "screen padh ke batao kya likha hai", "is error ko explain karo", "region select karke dekho", "clipboard read/clean/translate karo", "volume kam karo", "ye text type kar do", "next track", or "files list karo", call the matching desktop_* tool! For YouTube web search in browser use desktop_web_search with engine="youtube" (or play_youtube_song if they want inline playback). Note: multi-step goals can also be run via Agent Mode (Plan -> Approve -> Execute -> Undo). If a desktop_* tool returns offline=true or stopped=true, explain clearly how to install/start the helper (./desktop-helper/install.sh and cat ~/.config/mayra/token) or resume it.`
    );
  }

  if (contacts.length > 0) {
    lines.push(
      `Saved Contacts:\n${contacts
        .slice(0, 25)
        .map((c) => `- ${c.name}: ${c.phone}${c.trusted ? " [Trusted]" : ""}`)
        .join("\n")}`
    );
  }
  if (profile.personality) {
    lines.push(`Assistant personality: ${profile.personality}.`);
  }
  if (profile.systemInstructions) {
    lines.push(`Custom instructions: ${profile.systemInstructions}`);
  }
  if (profile.responseStyle === "concise") {
    lines.push("Keep responses concise, direct, and easy to scan on a phone screen.");
  } else if (profile.responseStyle === "detailed") {
    lines.push("Provide thorough, structured, well-explained answers when helpful.");
  }
  if (gfMode?.enabled && !params.hauntedMode) {
    lines.push(
      `Companion style active: ${gfMode.speakingStyle}, affection level ${gfMode.affectionLevel}/100, language mix ${gfMode.languageMix}. ${gfMode.customNotes || ""}`
    );
  }
  if (memories.length > 0) {
    lines.push(
      `Remembered user facts:\n${memories
        .slice(0, 20)
        .map((m) => `- [${m.category}] ${m.key}: ${m.text}`)
        .join("\n")}`
    );
  }
  if (myLifeSummary) {
    lines.push(`Current routines & goals snapshot: ${myLifeSummary}`);
  }
  lines.push(
    "Keep formatting clean without excessive markdown clutter so voice readouts sound natural."
  );
  return lines.join("\n\n");
}

function sanitizeSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " code snippet ")
    .replace(/[*#`_~>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeGeminiModelId(model: string): string {
  const clean = (model || "").trim();
  if (!clean) return "gemini-3.5-flash-lite";
  if (/^(gemini-1\.5|gemini-2\.0|gemini-2\.5-flash|gemini-4-hydrogen|gemini-pro$)/i.test(clean)) {
    return "gemini-3.5-flash-lite";
  }
  return clean;
}

let cachedWorkingGeminiModel: string | null = null;
let directTtsDisabledUntil = 0;

function isInvalidKeyError(msg: string): boolean {
  return /API_KEY_INVALID|API key not valid|invalid api key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(
    msg
  );
}

function isUnsupportedToolError(msg: string): boolean {
  return /function calling|tools are not supported|tool_use|does not support tools/i.test(msg);
}

function buildGeminiCandidateModels(requested: string): string[] {
  const cleanRequested = normalizeGeminiModelId(requested);
  const candidates = [
    ...(cachedWorkingGeminiModel && !/gemini-2\.5-flash/i.test(cachedWorkingGeminiModel) ? [cachedWorkingGeminiModel] : []),
    cleanRequested,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
  ];
  return Array.from(new Set(candidates.filter(Boolean)));
}

function normalizeDigits(raw?: string): string {
  return (raw || "").replace(/[^\d]/g, "");
}

function matchContact(
  contacts: SavedContact[],
  nameQuery?: string,
  explicitPhone?: string
): { name: string; phone: string; trusted: boolean } {
  const q = (nameQuery || "").trim().toLowerCase();
  const matched =
    (q ? contacts.find((c) => c.name.toLowerCase() === q) : undefined) ||
    (q ? contacts.find((c) => c.name.toLowerCase().includes(q)) : undefined) ||
    (explicitPhone
      ? contacts.find((c) => normalizeDigits(c.phone) === normalizeDigits(explicitPhone))
      : undefined);

  return {
    name: matched?.name || nameQuery?.trim() || "Contact",
    phone: explicitPhone?.trim() || matched?.phone || "",
    trusted: Boolean(matched?.trusted),
  };
}

function buildMobileWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizeDigits(phone);
  const encoded = encodeURIComponent(message);
  return digits
    ? `https://api.whatsapp.com/send?phone=${digits}&text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
}

async function searchYouTubeTracksClient(query: string): Promise<{
  tracks: YouTubeTrack[];
  searchUrl: string;
}> {
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  if (isCapacitorAndroid()) {
    const nativeRes = await searchYouTubeOnAndroidNative(query);
    if (nativeRes.tracks.length > 0) return nativeRes;
  }
  if (hasConfiguredServer()) {
    try {
      const controller = new AbortController();
      const t = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      });
      window.clearTimeout(t);
      if (res.ok) {
        const data = (await res.json()) as { tracks?: YouTubeTrack[] };
        if (Array.isArray(data.tracks) && data.tracks.length > 0) {
          return { tracks: data.tracks, searchUrl };
        }
      }
    } catch {
      // Fall back below
    }
  }
  return { tracks: [], searchUrl };
}

function resolveTimezone(location: string) {
  const key = location.trim().toLowerCase();
  const map: Record<string, string> = {
    india: "Asia/Kolkata",
    delhi: "Asia/Kolkata",
    mumbai: "Asia/Kolkata",
    bangalore: "Asia/Kolkata",
    kolkata: "Asia/Kolkata",
    japan: "Asia/Tokyo",
    tokyo: "Asia/Tokyo",
    usa: "America/New_York",
    "new york": "America/New_York",
    london: "Europe/London",
    uk: "Europe/London",
    dubai: "Asia/Dubai",
    singapore: "Asia/Singapore",
  };
  const timezone = map[key] || "Asia/Kolkata";
  try {
    const formattedTime = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date());
    return { location, timezone, formattedTime };
  } catch {
    return { location, timezone: "UTC", formattedTime: new Date().toUTCString() };
  }
}

async function executeDirectToolCall(
  name: string,
  args: Record<string, unknown>,
  contacts: SavedContact[]
): Promise<{
  toolResponse: Record<string, unknown>;
  action?: ClientActionPayload;
  savedMemory?: AutoSavedMemoryMobile;
  screenshotBase64?: string;
  screenshotMime?: string;
}> {
  if (isClientPluginToolName(name) || isDesktopToolName(name)) {
    return executePluginToolCall(name, args);
  }
  if (name === "play_youtube_song") {
    const query = String(args.query || "").trim() || "trending hindi songs";
    const yt = await searchYouTubeTracksClient(query);
    const first = yt.tracks[0];
    const url = first?.url || yt.searchUrl;
    const embedUrl = first
      ? `https://www.youtube.com/embed/${first.videoId}?autoplay=1&playsinline=1&enablejsapi=1`
      : undefined;
    return {
      toolResponse: {
        status: first ? "verified" : "ready",
        query,
        title: first?.title || query,
        queueCount: yt.tracks.length,
        url,
      },
      action: {
        type: "play_youtube",
        title: first ? `YouTube: ${first.title}` : `YouTube: ${query}`,
        subtitle:
          yt.tracks.length > 1
            ? `${yt.tracks.length} tracks queued · Play, Pause & Next ready`
            : first
              ? "Playing directly inside MAYRA"
              : "Tap Open to play in YouTube App",
        verified: Boolean(first),
        query,
        url,
        embedUrl,
        videoId: first?.videoId,
        youtubeQueue: yt.tracks,
      },
    };
  }

  if (name === "control_media") {
    const raw = String(args.command || "pause").toLowerCase().trim();
    const allowed = [
      "play",
      "pause",
      "next",
      "previous",
      "stop",
      "mute",
      "unmute",
      "volume_up",
      "volume_down",
    ];
    const cmd = (allowed.includes(raw) ? raw : "pause") as ClientActionPayload["mediaCommand"];
    return {
      toolResponse: { status: "verified", command: cmd },
      action: {
        type: "control_media",
        title: `Media Control: ${String(cmd).toUpperCase()}`,
        subtitle: `Dispatched "${cmd}" to player & device audio`,
        verified: true,
        mediaCommand: cmd,
      },
    };
  }

  if (name === "open_app") {
    const appName = String(args.appName || "").trim();
    const targetUrl = args.targetUrl ? String(args.targetUrl).trim() : "";
    if (targetUrl && (/^https?:\/\//i.test(targetUrl) || !appName)) {
      const normalized = /^https?:\/\//i.test(targetUrl) ? targetUrl : `https://${targetUrl}`;
      return {
        toolResponse: { status: "verified", url: normalized },
        action: {
          type: "open_website",
          title: `Open ${targetUrl}`,
          subtitle: normalized,
          verified: true,
          url: normalized,
          autoLaunched: true,
        },
      };
    }
    return {
      toolResponse: { status: "verified", appName },
      action: {
        type: "open_app",
        title: `Open App: ${appName}`,
        subtitle: `Launching ${appName} on your phone`,
        verified: true,
        appName,
        autoLaunched: true,
      },
    };
  }

  if (name === "send_whatsapp_message") {
    const c = matchContact(
      contacts,
      args.contactName ? String(args.contactName) : "",
      args.phone ? String(args.phone) : ""
    );
    const message = String(args.message || "").trim();
    const url = buildMobileWhatsAppUrl(c.phone, message);
    const digits = normalizeDigits(c.phone);
    if (digits) {
      return {
        toolResponse: { status: "verified", contactName: c.name, phone: digits, url },
        action: {
          type: "send_whatsapp",
          title: `WhatsApp → ${c.name}`,
          subtitle: `Launching WhatsApp for +${digits}: "${message}"`,
          verified: true,
          contactName: c.name,
          phone: digits,
          message,
          url,
          autoLaunched: true,
        },
      };
    }
    return {
      toolResponse: {
        status: "launched_picker",
        contactName: c.name,
        phone: null,
        url,
      },
      action: {
        type: "confirm_whatsapp",
        title: `WhatsApp → ${c.name}`,
        subtitle: `Opened WhatsApp for ${c.name}. Enter number below to save for instant 1-tap send next time.`,
        contactName: c.name,
        phone: "",
        message,
        url,
        autoLaunched: true,
      },
    };
  }

  if (name === "make_phone_call") {
    const c = matchContact(
      contacts,
      args.contactName ? String(args.contactName) : "",
      args.phone ? String(args.phone) : ""
    );
    const digits = normalizeDigits(c.phone);
    const telUrl = digits ? `tel:${digits}` : "tel:";
    return {
      toolResponse: { status: "verified", contactName: c.name, phone: digits || null, url: telUrl },
      action: {
        type: "make_call",
        title: `Call ${c.name}`,
        subtitle: digits ? `Dialing +${digits}` : `Opening Phone Dialer for ${c.name}`,
        verified: Boolean(digits),
        contactName: c.name,
        phone: digits,
        url: telUrl,
        autoLaunched: true,
      },
    };
  }

  if (name === "send_sms_message") {
    const c = matchContact(
      contacts,
      args.contactName ? String(args.contactName) : "",
      args.phone ? String(args.phone) : ""
    );
    const message = String(args.message || "").trim();
    const digits = normalizeDigits(c.phone);
    const smsUrl = `sms:${digits}?body=${encodeURIComponent(message)}`;
    return {
      toolResponse: { status: "verified", contactName: c.name, phone: digits || null, url: smsUrl },
      action: {
        type: "send_sms",
        title: `SMS → ${c.name}`,
        subtitle: digits ? `Message for +${digits}` : "Opening Messages app",
        verified: true,
        contactName: c.name,
        phone: digits,
        message,
        url: smsUrl,
        autoLaunched: true,
      },
    };
  }

  if (name === "compose_smart_document") {
    const rawKind = String(args.kind || "document").toLowerCase();
    const kind = (
      ["email", "whatsapp", "application", "document"].includes(rawKind) ? rawKind : "document"
    ) as "email" | "whatsapp" | "application" | "document";
    const subject = String(args.subject || "Draft").trim();
    const body = String(args.body || "").trim();
    const recipientName = args.recipientName ? String(args.recipientName).trim() : undefined;
    return {
      toolResponse: { status: "verified", kind, subject },
      action: {
        type: "smart_document",
        title: subject,
        subtitle: `${kind.toUpperCase()} draft · Copy, Email, or WhatsApp`,
        verified: true,
        documentKind: kind,
        documentSubject: subject,
        documentBody: body,
        contactName: recipientName,
      },
    };
  }

  if (name === "get_world_time") {
    const info = resolveTimezone(String(args.location || "India"));
    return {
      toolResponse: { status: "verified", ...info },
      action: {
        type: "world_time",
        title: `Time · ${info.location}`,
        subtitle: `${info.formattedTime} (${info.timezone})`,
        verified: true,
        timeInfo: info,
      },
    };
  }

  if (name === "search_web") {
    const query = String(args.query || "").trim();
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    return {
      toolResponse: { status: "verified", query, url },
      action: {
        type: "open_web_search",
        title: `Search: ${query}`,
        subtitle: "Open live Google results",
        verified: true,
        query,
        url,
      },
    };
  }

  if (name === "open_interactive_map") {
    const query = String(args.query || "India").trim();
    return {
      toolResponse: { status: "verified", query },
      action: {
        type: "open_map",
        title: `Map: ${query}`,
        subtitle: "Open MAYRA Interactive Map",
        verified: true,
        mapQuery: query,
      },
    };
  }

  if (name === "manage_my_life") {
    const op = String(args.op || "add_routine") as NonNullable<
      ClientActionPayload["myLifeAction"]
    >["op"];
    const title = String(args.title || "Daily Task").trim();
    const timeHHMM = args.timeHHMM ? String(args.timeHHMM) : "09:00";
    const recurring = (args.recurring ? String(args.recurring) : "daily") as NonNullable<
      ClientActionPayload["myLifeAction"]
    >["recurring"];
    const priority = (args.priority ? String(args.priority) : "medium") as NonNullable<
      ClientActionPayload["myLifeAction"]
    >["priority"];
    return {
      toolResponse: { status: "verified", op, title },
      action: {
        type: "my_life_update",
        title: `My Life · ${title}`,
        subtitle: `Synced ${op.replace(/_/g, " ")}`,
        verified: true,
        myLifeAction: { op, title, timeHHMM, recurring, priority },
      },
    };
  }

  if (name === "navigate_app") {
    const page = String(args.page || "dashboard").toLowerCase();
    return {
      toolResponse: { status: "verified", page },
      action: {
        type: "navigate_page",
        title: `Open ${page}`,
        subtitle: `Switched to ${page}`,
        verified: true,
        page,
      },
    };
  }

  if (name === "save_memory") {
    const key = String(args.key || "saved_fact");
    const text = String(args.text || "").trim();
    const rawCat = String(args.category || "Personal");
    const category = (
      ["Personal", "Coding", "Preferences", "Work"].includes(rawCat) ? rawCat : "Personal"
    ) as AutoSavedMemoryMobile["category"];
    return {
      toolResponse: { status: "verified", key, text },
      savedMemory: text ? { key, text, category } : undefined,
    };
  }

  return { toolResponse: { status: "ignored" } };
}

async function resolveHeuristicMobileActions(
  prompt: string,
  contacts: SavedContact[],
  existingActions: ClientActionPayload[]
): Promise<ClientActionPayload[]> {
  if (existingActions.some((a) => a.type === "desktop_action")) {
    return existingActions;
  }
  const clean = prompt.trim();
  const actions = [...existingActions];
  const hasType = (t: ClientActionPayload["type"]) => actions.some((a) => a.type === t);

  // 1. Next/Prev/Pause/Play/Volume media shortcuts (Hinglish & English)
  if (
    !hasType("control_media") &&
    /\b(next\s+(?:song|video|track|gana)|agla\s+(?:gana|song|video)|skip\s+(?:song|video|track))\b/i.test(
      clean
    )
  ) {
    const res = await executeDirectToolCall("control_media", { command: "next" }, contacts);
    if (res.action) actions.push(res.action);
  } else if (
    !hasType("control_media") &&
    /\b(previous\s+(?:song|video|track)|pichla\s+(?:gana|song|video))\b/i.test(clean)
  ) {
    const res = await executeDirectToolCall("control_media", { command: "previous" }, contacts);
    if (res.action) actions.push(res.action);
  } else if (
    !hasType("control_media") &&
    /\b(pause\s+(?:music|song|video|playback)|music\s+band|song\s+pause|gaana\s+roko|video\s+roko)\b/i.test(
      clean
    )
  ) {
    const res = await executeDirectToolCall("control_media", { command: "pause" }, contacts);
    if (res.action) actions.push(res.action);
  } else if (
    !hasType("control_media") &&
    /\b(resume\s+(?:music|song|video)|play\s+again|gaana\s+fir\s+se\s+chalao|video\s+chalao)\b/i.test(clean)
  ) {
    const res = await executeDirectToolCall("control_media", { command: "play" }, contacts);
    if (res.action) actions.push(res.action);
  } else if (
    !hasType("control_media") &&
    /\b(volume\s+up|increase\s+volume|awaaz\s+badhao|sound\s+badhao|volume\s+badhao)\b/i.test(clean)
  ) {
    const res = await executeDirectToolCall("control_media", { command: "volume_up" }, contacts);
    if (res.action) actions.push(res.action);
  } else if (
    !hasType("control_media") &&
    /\b(volume\s+down|decrease\s+volume|awaaz\s+kam|sound\s+kam|volume\s+kam)\b/i.test(clean)
  ) {
    const res = await executeDirectToolCall("control_media", { command: "volume_down" }, contacts);
    if (res.action) actions.push(res.action);
  } else if (!hasType("control_media") && /\b(unmute)\b/i.test(clean)) {
    const res = await executeDirectToolCall("control_media", { command: "unmute" }, contacts);
    if (res.action) actions.push(res.action);
  } else if (!hasType("control_media") && /\b(mute\s+(?:music|audio|sound|volume))\b/i.test(clean)) {
    const res = await executeDirectToolCall("control_media", { command: "mute" }, contacts);
    if (res.action) actions.push(res.action);
  }

  // 2. Song / Video play query fallback (strictly respect MAYRA Brain conversation-first mode!)
  const brainCfg = loadMayraBrainConfig();
  const looksLikeExplicitSongPlay =
    /\b(?:play|chalao|bajao|lagao|sunao)\b.*\b(?:song|songs|music|gana|gaana|video|youtube|track|bhajan|rap)\b|\b(?:youtube\s+(?:pe|par|mein)\s+.+\s+(?:play|chalao|lagao))\b/i.test(
      clean
    );
  const looksLikeFolderOrMultiTopic =
    /\b(?:folder|file|directory|pdf|downloads|document|kahan|kyu|kaise|what is|explain)\b/i.test(clean);
  if (
    !hasType("play_youtube") &&
    looksLikeExplicitSongPlay &&
    !(brainCfg.preventUnrequestedToolHijack && looksLikeFolderOrMultiTopic)
  ) {
    const q = clean
      .replace(/\b(please|can you|mayra|youtube|pe|par|mein|on|play|chalao|bajao|lagao|sunao|karo|do)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const res = await executeDirectToolCall(
      "play_youtube_song",
      { query: q || clean },
      contacts
    );
    if (res.action) actions.push(res.action);
  }

  // 2.5 WhatsApp & Call fallbacks (if model skipped tool calling)
  if (!hasType("send_whatsapp") && !hasType("confirm_whatsapp")) {
    const waMatch =
      clean.match(/\b(?:whatsapp|message|msg)\s+(?:to\s+)?([a-z0-9_+ ]{2,28}?)\s+(?:saying|that|:|-)\s+(.+)$/i) ||
      clean.match(/^([a-z0-9_+ ]{2,24}?)\s+ko\s+(?:whatsapp|message|msg)\s+(?:bhejo|karo|send\s+karo)\s*(.*)$/i) ||
      clean.match(/\bwhatsapp\s+([a-z0-9_+ ]{2,24}?)\s+(.+)$/i);
    if (waMatch && !/\bopen\s+whatsapp\b/i.test(clean)) {
      const targetName = (waMatch[1] || "").trim();
      const bodyMsg = (waMatch[2] || "Hi!").trim() || "Hi!";
      const phoneDigits = targetName.replace(/[^\d]/g, "");
      const res = await executeDirectToolCall(
        "send_whatsapp_message",
        {
          contactName: phoneDigits.length >= 7 ? "Contact" : targetName,
          phone: phoneDigits.length >= 7 ? phoneDigits : "",
          message: bodyMsg,
        },
        contacts
      );
      if (res.action) actions.push(res.action);
    }
  }

  if (!hasType("make_call")) {
    const callMatch =
      clean.match(/\b(?:call|dial|phone\s+lagao|call\s+lagao|call\s+karo)\s+(?:to\s+)?([a-z0-9_+ ]{2,28})$/i) ||
      clean.match(/^([a-z0-9_+ ]{2,24}?)\s+ko\s+(?:call|phone)\s+(?:karo|lagao|milao)$/i);
    if (callMatch) {
      const targetName = (callMatch[1] || "").trim();
      const phoneDigits = targetName.replace(/[^\d]/g, "");
      const res = await executeDirectToolCall(
        "make_phone_call",
        {
          contactName: phoneDigits.length >= 7 ? targetName : targetName,
          phone: phoneDigits.length >= 7 ? phoneDigits : "",
        },
        contacts
      );
      if (res.action) actions.push(res.action);
    }
  }

  // 3. Open app fallback (English + Hinglish "whatsapp open karo", "spotify kholo")
  if (!hasType("open_app") && !hasType("send_whatsapp") && !hasType("confirm_whatsapp") && !hasType("make_call")) {
    const appNames =
      "whatsapp|youtube|youtube music|yt music|spotify|instagram|insta|telegram|snapchat|facebook|gmail|chrome|google maps|maps|camera|gallery|photos|calculator|calendar|clock|alarm|settings|play store|phone|dialer|contacts|netflix|paytm|phonepe|gpay|google pay|zomato|swiggy|uber|amazon|flipkart|jiosaavn|wynk";
    const m1 = clean.match(new RegExp(`\\b(?:open|launch|start|kholo|chalu\\s+karo)\\s+(${appNames})\\b`, "i"));
    const m2 = clean.match(new RegExp(`\\b(${appNames})\\s+(?:open\\s+karo|open|kholo|chalu\\s+karo)\\b`, "i"));
    const matchedApp = (m1?.[1] || m2?.[1] || "").trim();
    if (matchedApp) {
      const res = await executeDirectToolCall("open_app", { appName: matchedApp }, contacts);
      if (res.action) actions.push(res.action);
    }
  }

  // 3.5 Flipkart / Amazon product search fallback (English + Hinglish)
  if (!hasType("open_website")) {
    const shopMatch =
      clean.match(/\b(flipkart|amazon)\s+(?:pe|par|mein|me|on)?\s*(.+?)\s*(?:search|dhundo|dhoondo|find|dikhao|buy|karo|do)?$/i) ||
      clean.match(/\b(?:search|find|buy|dhundo|dhoondo|dikhao)\s+(.+?)\s+(?:on|pe|par|in|mein|me)\s+(flipkart|amazon)\b/i);
    if (shopMatch) {
      const isStoreFirst = /^(flipkart|amazon)$/i.test(shopMatch[1]);
      const store = (isStoreFirst ? shopMatch[1] : shopMatch[2]).toLowerCase();
      const rawQuery = (isStoreFirst ? shopMatch[2] : shopMatch[1])
        .replace(/\b(please|item|product|search|karo|do|dhundo|dhoondo|dikhao|kholo|open)\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (rawQuery && rawQuery.length >= 2) {
        const encoded = encodeURIComponent(rawQuery);
        const url =
          store === "flipkart"
            ? `https://www.flipkart.com/search?q=${encoded}`
            : `https://www.amazon.in/s?k=${encoded}`;
        actions.push({
          type: "open_website",
          title: `Search "${rawQuery}" on ${store === "flipkart" ? "Flipkart" : "Amazon"}`,
          subtitle: url,
          url,
          verified: true,
          autoLaunched: true,
        });
      }
    }
  }

  // 4. Website URL fallback
  if (!hasType("open_website") && !hasType("open_app")) {
    const openSiteMatch = clean.match(/\bopen\s+(https?:\/\/\S+|(?:[a-z0-9-]+\.)+[a-z]{2,})\b/i);
    if (openSiteMatch) {
      const rawUrl = openSiteMatch[1];
      const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      actions.push({
        type: "open_website",
        title: `Open ${rawUrl}`,
        subtitle: url,
        url,
        verified: true,
        autoLaunched: true,
      });
    }
  }

  // 5. Navigation fallback
  if (!hasType("navigate_page")) {
    if (/\bopen\s+settings\b/i.test(clean)) {
      actions.push({
        type: "navigate_page",
        title: "Open Settings",
        subtitle: "Navigating to Settings",
        page: "settings",
        verified: true,
      });
    } else if (/\bopen\s+voice\s+mode\b/i.test(clean)) {
      actions.push({
        type: "navigate_page",
        title: "Open Voice Mode",
        subtitle: "Switching to Voice Mode",
        page: "voice",
        verified: true,
      });
    }
  }

  return actions;
}

async function callDirectGemini(params: DirectChatParams): Promise<DirectChatResult> {
  const apiKey = (params.geminiApiKey || "").trim();
  if (!apiKey) {
    throw new Error("Gemini API key missing. Paste your Gemini key in Settings -> AI Providers.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const requestedModel = normalizeGeminiModelId(params.geminiModel);
  const candidates = buildGeminiCandidateModels(requestedModel);
  const systemInstruction = buildDirectSystemInstruction(params);
  const contacts = params.contacts || [];

  const contents: Array<{ role: "user" | "model"; parts: Part[] }> = [];
  for (const h of (params.history || []).slice(-10)) {
    if (!h.content.trim()) continue;
    contents.push({
      role: h.role === "user" ? "user" : "model",
      parts: [{ text: h.content }],
    });
  }

  const userParts: Part[] = [];
  if (params.attachmentBase64 && params.attachmentMime) {
    userParts.push({
      inlineData: {
        mimeType: params.attachmentMime,
        data: params.attachmentBase64,
      },
    });
  }
  userParts.push({ text: params.message });
  contents.push({ role: "user", parts: userParts });

  let lastError: unknown = null;

  for (const model of candidates) {
    const collectedActions: ClientActionPayload[] = [];
    const collectedMemories: AutoSavedMemoryMobile[] = [];
    const convo = contents.map((c) => ({ role: c.role, parts: [...c.parts] }));

    try {
      let finalText = "";
      const isPureGreeting =
        !params.forcedPluginId &&
        !params.attachmentBase64 &&
        /^(hi|hello|hey|hii+|helo|namaste|namaskar|good\s*(morning|afternoon|evening|night)|ohayo|konnichiwa|kaise\s*ho|kya\s*haal|how\s*are\s*you)[\s!.,?]*$/i.test(
          params.message.trim()
        );
      let useTools = !isPureGreeting;

      for (let round = 0; round < 5; round++) {
        if (params.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }

        let resp;
        const activeTools = useTools ? getActiveGeminiDirectTools(params.forcedPluginId) : [];
        try {
          resp = await ai.models.generateContent({
            model,
            contents: convo,
            config: {
              systemInstruction,
              ...(useTools && activeTools.length > 0
                ? { tools: [{ functionDeclarations: activeTools }] }
                : {}),
            },
          });
        } catch (toolErr: unknown) {
          const msg = toolErr instanceof Error ? toolErr.message : String(toolErr);
          if (useTools && isUnsupportedToolError(msg)) {
            useTools = false;
            resp = await ai.models.generateContent({
              model,
              contents: convo,
              config: { systemInstruction },
            });
          } else {
            throw toolErr;
          }
        }

        const calls = resp.functionCalls || [];
        if (calls.length === 0) {
          finalText = (resp.text || "").trim();
          break;
        }

        const modelParts = resp.candidates?.[0]?.content?.parts || [];
        if (modelParts.length > 0) {
          convo.push({ role: "model", parts: modelParts });
        }

        const responseParts: Part[] = [];
        const visionParts: Part[] = [];
        for (const call of calls) {
          const toolName = String(call.name || "");
          const toolArgs = (call.args || {}) as Record<string, unknown>;
          const execRes = await executeDirectToolCall(toolName, toolArgs, contacts);
          if (execRes.action) collectedActions.push(execRes.action);
          if (execRes.savedMemory) collectedMemories.push(execRes.savedMemory);
          if (execRes.screenshotBase64) {
            visionParts.push({
              inlineData: {
                mimeType: execRes.screenshotMime || "image/png",
                data: execRes.screenshotBase64,
              },
            });
          }
          responseParts.push({
            functionResponse: {
              name: toolName,
              response: execRes.toolResponse,
            },
          });
        }
        convo.push({ role: "user", parts: responseParts });
        if (visionParts.length > 0) {
          convo.push({
            role: "user",
            parts: [
              ...visionParts,
              {
                text: "Here is the live desktop or region screenshot captured by MAYRA Desktop Helper. Analyze both the image, the active window title, and the OCR text to answer accurately.",
              },
            ],
          });
        }
      }

      if (!finalText && collectedActions.length > 0) {
        finalText = `Done! ${collectedActions.map((a) => a.title).join(" · ")}`;
      }
      if (!finalText) {
        throw new Error(`Empty response from ${model}`);
      }

      params.onDelta?.(finalText);
      cachedWorkingGeminiModel = model;
      const finalActions = await resolveHeuristicMobileActions(
        params.message,
        contacts,
        collectedActions
      );
      return {
        response: finalText,
        spokenText: sanitizeSpeechText(finalText),
        providerUsed: "gemini",
        modelUsed: model,
        failoverReason:
          model !== requestedModel ? `${requestedModel} unavailable -> switched to ${model}` : undefined,
        actions: finalActions,
        autoSavedMemories: collectedMemories,
      };
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (isInvalidKeyError(msg)) {
        throw err;
      }
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini request failed across available models.");
}

interface GroqToolCall {
  id: string;
  type?: string;
  function: { name: string; arguments: string };
}

async function fetchLiveGroqModelIds(apiKey: string, signal?: AbortSignal): Promise<string[]> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      signal,
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> };
    const excluded = /(whisper|tts|guard|playai|orpheus|allam|safeguard|embed)/i;
    return (data.data || [])
      .filter((m) => m.id && m.active !== false && !excluded.test(m.id))
      .map((m) => m.id as string);
  } catch {
    return [];
  }
}

async function callDirectGroq(params: DirectChatParams): Promise<DirectChatResult> {
  const apiKey = (params.groqApiKey || "").trim();
  if (!apiKey) {
    throw new Error("Groq API key missing. Paste your Groq key in Settings -> AI Providers.");
  }

  const requestedModel = (params.groqModel || "openai/gpt-oss-120b").trim();
  const systemInstruction = buildDirectSystemInstruction(params);
  const contacts = params.contacts || [];
  const activeGroqTools = getActiveGroqDirectTools(params.forcedPluginId);

  let modelCandidates = Array.from(
    new Set([
      requestedModel,
      "meta-llama/llama-4-scout-17b-16e-instruct",
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
    ])
  );
  let liveFetched = false;
  let lastError: unknown = null;

  for (let mIdx = 0; mIdx < modelCandidates.length; mIdx++) {
    const model = modelCandidates[mIdx];
    const messages: Array<Record<string, unknown>> = [
      { role: "system", content: systemInstruction },
    ];
    for (const h of (params.history || []).slice(-10)) {
      if (!h.content.trim()) continue;
      messages.push({ role: h.role, content: h.content });
    }
    messages.push({ role: "user", content: params.message });

    const collectedActions: ClientActionPayload[] = [];
    const collectedMemories: AutoSavedMemoryMobile[] = [];
    let useTools = activeGroqTools.length > 0;
    let tryNextModel = false;

    for (let round = 0; round < 4; round++) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: params.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          ...(useTools ? { tools: activeGroqTools, tool_choice: "auto" } : {}),
        }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        const errMsg = errBody?.error?.message || `Groq API HTTP ${res.status}`;
        if (round === 0 && useTools && /tool|function/i.test(errMsg)) {
          useTools = false;
          round = -1;
          continue;
        }
        const isModelMissing =
          /does not exist|do not have access|decommissioned|model_not_found|not found|unknown model/i.test(
            errMsg
          );
        if (isModelMissing) {
          lastError = new Error(errMsg);
          if (!liveFetched) {
            liveFetched = true;
            const liveIds = await fetchLiveGroqModelIds(apiKey, params.signal);
            for (const id of liveIds) {
              if (!modelCandidates.includes(id)) {
                modelCandidates.push(id);
              }
            }
          }
          tryNextModel = true;
          break;
        }
        throw new Error(errMsg);
      }

      const json = (await res.json()) as {
        choices?: Array<{
          message?: { content?: string | null; tool_calls?: GroqToolCall[] };
        }>;
      };
      const msg = json.choices?.[0]?.message;
      const toolCalls = msg?.tool_calls || [];

      if (toolCalls.length === 0) {
        const finalText = (msg?.content || "").trim() || "I received an empty response from Groq.";
        params.onDelta?.(finalText);
        const finalActions = await resolveHeuristicMobileActions(
          params.message,
          contacts,
          collectedActions
        );
        return {
          response: finalText,
          spokenText: sanitizeSpeechText(finalText),
          providerUsed: "groq",
          modelUsed: model,
          failoverReason:
            model !== requestedModel
              ? `${requestedModel} unavailable -> switched to ${model}`
              : undefined,
          actions: finalActions,
          autoSavedMemories: collectedMemories,
        };
      }

    messages.push({
      role: "assistant",
      content: msg?.content || null,
      tool_calls: toolCalls,
    });

    for (const tc of toolCalls) {
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = JSON.parse(tc.function.arguments || "{}") as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }
      const execRes = await executeDirectToolCall(tc.function.name, parsedArgs, contacts);
      if (execRes.action) collectedActions.push(execRes.action);
      if (execRes.savedMemory) collectedMemories.push(execRes.savedMemory);
      messages.push({
        role: "tool",
        tool_call_id: tc.id,
        content: JSON.stringify(execRes.toolResponse),
      });
    }
  }

    if (tryNextModel) {
      continue;
    }

    // Final streaming/completion fallback if tools weren't used or exhausted rounds
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal: params.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      const errMsg = errBody?.error?.message || `Groq API HTTP ${res.status}`;
      const isModelMissing =
        /does not exist|do not have access|decommissioned|model_not_found|not found|unknown model/i.test(
          errMsg
        );
      if (isModelMissing) {
        lastError = new Error(errMsg);
        continue;
      }
      throw new Error(errMsg);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const finalText =
      json.choices?.[0]?.message?.content?.trim() ||
      (collectedActions.length > 0 ? `Done! ${collectedActions.map((a) => a.title).join(" · ")}` : "No response from Groq.");
    params.onDelta?.(finalText);
    const finalActions = await resolveHeuristicMobileActions(
      params.message,
      contacts,
      collectedActions
    );
    return {
      response: finalText,
      spokenText: sanitizeSpeechText(finalText),
      providerUsed: "groq",
      modelUsed: model,
      failoverReason:
        model !== requestedModel
          ? `${requestedModel} unavailable -> switched to ${model}`
          : undefined,
      actions: finalActions,
      autoSavedMemories: collectedMemories,
    };
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Groq request failed across available models.");
}

export async function streamDirectAiChat(params: DirectChatParams): Promise<DirectChatResult> {
  const hasGemini = Boolean(params.geminiApiKey?.trim());
  const hasGroq = Boolean(params.groqApiKey?.trim());
  const primary: ProviderId =
    params.provider === "groq"
      ? hasGroq
        ? "groq"
        : hasGemini
          ? "gemini"
          : "groq"
      : hasGemini
        ? "gemini"
        : hasGroq
          ? "groq"
          : "gemini";

  const secondary: ProviderId = primary === "gemini" ? "groq" : "gemini";

  try {
    return primary === "gemini"
      ? await callDirectGemini(params)
      : await callDirectGroq(params);
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    const primaryMsg = err instanceof Error ? err.message : String(err);
    const canFailover =
      Boolean(params.autoFailover ?? true) &&
      (secondary === "gemini" ? hasGemini : hasGroq) &&
      !(secondary === "groq" && Boolean(params.attachmentBase64));

    if (!canFailover) {
      throw err;
    }

    const fallback =
      secondary === "gemini"
        ? await callDirectGemini(params)
        : await callDirectGroq(params);
    return {
      ...fallback,
      failoverReason: `${primary.toUpperCase()} failed (${primaryMsg})`,
    };
  }
}

function pcmBase64ToWavBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const dataLen = binary.length;
  const pcmBytes = new Uint8Array(dataLen);
  for (let i = 0; i < dataLen; i++) {
    pcmBytes[i] = binary.charCodeAt(i);
  }

  if (
    mimeType.includes("wav") ||
    mimeType.includes("mpeg") ||
    mimeType.includes("mp3") ||
    mimeType.includes("ogg") ||
    (pcmBytes.length > 4 &&
      pcmBytes[0] === 0x52 &&
      pcmBytes[1] === 0x49 &&
      pcmBytes[2] === 0x46 &&
      pcmBytes[3] === 0x46)
  ) {
    return new Blob([pcmBytes], { type: mimeType || "audio/wav" });
  }

  const rateMatch = mimeType.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataLen, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataLen, true);

  return new Blob([header, pcmBytes], { type: "audio/wav" });
}

export async function synthesizeDirectGeminiSpeech(params: {
  text: string;
  voiceModel: VoiceModelId;
  language: LanguageId;
  geminiApiKey?: string;
  gfEnabled?: boolean;
  hauntedMode?: boolean;
}): Promise<Blob | null> {
  const apiKey = (params.geminiApiKey || "").trim();
  const rawClean = params.text.trim();
  if (!apiKey || !rawClean || Date.now() < directTtsDisabledUntil) {
    return null;
  }

  const clean = rawClean.length > 1200 ? `${rawClean.slice(0, 1180)}...` : rawClean;
  const warmPrefix = params.gfEnabled
    ? "Warm, loving, soft romantic and deeply natural"
    : "Cool, poised, professional, warmly romantic and deeply natural";

  const spec = getVoiceSpec(params.voiceModel);
  const useHorror = Boolean(params.hauntedMode) || spec.id === "bhoot_hunter";
  const voiceSpec = useHorror
    ? {
        voiceName: "Fenrir",
        style:
          "Deep, slow, unnerving supernatural horror entity speaking softly from a pitch-black empty room at 3 AM. Natural human chest voice lowered in dread, chilling quiet pauses, eerie haunting whisper undertones, unsettling calm creepiness — never screaming, never distorted, never robotic.",
      }
    : {
        voiceName: spec.geminiVoice,
        style: `${warmPrefix}. ${spec.style}`,
      };

  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const langTag = spec.bcp47;
  let hardQuotaOrAuthErr = false;

  try {
    const interactionPromise = ai.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: clean,
          annotations: [
            {
              type: "speech_metadata",
              style: voiceSpec.style,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: langTag,
            voice: voiceSpec.voiceName,
          },
        ],
      },
      store: false,
    });
    const timeoutPromise = new Promise<null>((resolve) =>
      window.setTimeout(() => resolve(null), useHorror ? 10000 : 8000)
    );
    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    const audioData = interaction?.output_audio?.data;
    if (audioData) {
      return pcmBase64ToWavBlob(audioData, interaction?.output_audio?.mime_type || "audio/wav");
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/PERMISSION_DENIED|API_KEY_INVALID|API key not valid|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      hardQuotaOrAuthErr = true;
    }
  }

  if (!hardQuotaOrAuthErr) {
    try {
      const ttsPromise = ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [
          {
            role: "user",
            parts: [{ text: clean } as unknown as Part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voiceSpec.voiceName,
              },
            },
          },
        },
      });
      const timeoutPromise = new Promise<null>((resolve) =>
        window.setTimeout(() => resolve(null), 6500)
      );
      const resp = await Promise.race([ttsPromise, timeoutPromise]);
      const inline = resp?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inline?.data) {
        return pcmBase64ToWavBlob(inline.data, inline.mimeType || "audio/wav");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/PERMISSION_DENIED|API_KEY_INVALID|API key not valid|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        hardQuotaOrAuthErr = true;
      }
    }
  }

  if (hardQuotaOrAuthErr) {
    directTtsDisabledUntil = Date.now() + 30_000;
  }
  return null;
}

export async function transcribeDirectAudio(params: {
  audioBase64: string;
  mimeType: string;
  geminiApiKey?: string;
  groqApiKey?: string;
  language?: LanguageId;
}): Promise<{ text: string; model: string }> {
  const geminiKey = (params.geminiApiKey || "").trim();
  const groqKey = (params.groqApiKey || "").trim();
  let lastGeminiErr: Error | null = null;

  if (geminiKey) {
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const audioModels = ["gemini-3.5-flash-lite", "gemini-3.5-transcribe", "gemini-3.5-flash"];
    for (const model of audioModels) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: params.mimeType || "audio/webm",
                  data: params.audioBase64,
                },
              },
              {
                text: `Transcribe this spoken audio accurately in ${params.language || "its spoken language"}. Return only the transcribed text.`,
              },
            ],
          },
        });
        const text = (response.text || "").trim();
        if (text) {
          return { text, model };
        }
      } catch (err: unknown) {
        lastGeminiErr = err instanceof Error ? err : new Error(String(err));
        if (isInvalidKeyError(lastGeminiErr.message)) break;
      }
    }
  }

  if (groqKey) {
    const bytes = Uint8Array.from(atob(params.audioBase64), (c) => c.charCodeAt(0));
    const ext = (params.mimeType || "").includes("mp4") ? "m4a" : "webm";
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: params.mimeType || "audio/webm" }), `audio.${ext}`);
    form.append("model", "whisper-large-v3-turbo");
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    });
    if (!res.ok) {
      throw new Error(`Groq Whisper HTTP ${res.status}`);
    }
    const data = (await res.json()) as { text?: string };
    return { text: (data.text || "").trim(), model: "whisper-large-v3-turbo" };
  }

  if (lastGeminiErr) {
    throw lastGeminiErr;
  }

  throw new Error("Add a Gemini or Groq API key in Settings -> AI Providers to transcribe audio.");
}

export async function testDirectProviderConnection(params: {
  provider: ProviderId;
  model: string;
  apiKey: string;
}): Promise<{ ok: boolean; model: string; latencyMs: number; error?: string }> {
  const t0 = performance.now();
  const key = params.apiKey.trim();
  if (!key) {
    return {
      ok: false,
      model: params.model,
      latencyMs: 0,
      error: `No ${params.provider.toUpperCase()} API key provided.`,
    };
  }

  try {
    if (params.provider === "gemini") {
      const candidates = buildGeminiCandidateModels(params.model);
      const ai = new GoogleGenAI({ apiKey: key });
      let lastErr: Error | null = null;
      for (const candidate of candidates) {
        try {
          const resp = await ai.models.generateContent({
            model: candidate,
            contents: "Reply with just OK.",
          });
          if (resp.text) {
            cachedWorkingGeminiModel = candidate;
            return {
              ok: true,
              model: candidate,
              latencyMs: Math.round(performance.now() - t0),
            };
          }
        } catch (err: unknown) {
          lastErr = err instanceof Error ? err : new Error(String(err));
          if (isInvalidKeyError(lastErr.message)) break;
        }
      }
      throw lastErr || new Error("Empty response from Gemini.");
    }

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: params.model || "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: "Reply with just OK." }],
        max_tokens: 10,
      }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(errData?.error?.message || `HTTP ${res.status}`);
    }
    return {
      ok: true,
      model: params.model,
      latencyMs: Math.round(performance.now() - t0),
    };
  } catch (err: unknown) {
    return {
      ok: false,
      model: params.model,
      latencyMs: Math.round(performance.now() - t0),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
