import { type FunctionDeclaration, GoogleGenAI, Type } from "@google/genai";
import type {
  AgentTraceStep,
  ClientActionPayload,
  PermissionKey,
  SavedContact,
} from "../src/types/mayra.ts";
import { fetchAndReadWebpage, runPlaywrightBrowseAction, searchYouTubeQueue } from "./browserAgent.ts";
import {
  closeApplication,
  controlSystemVolumeOrMedia,
  type DesktopResult,
  desktopAccessibilityAction,
  executeAuthorizedTerminalCommand,
  openDesktopUrl,
  openInstalledApp,
  scopedFileOperation,
  searchInstalledApplications,
} from "./desktopControl.ts";
import { type PermissionChecker, permissionManager } from "./permissions.ts";
import { captureNativeDesktopScreen } from "./visionEngine.ts";

export interface AutoSavedMemoryPayload {
  key: string;
  text: string;
  category: "Personal" | "Coding" | "Preferences" | "Work";
}

export type { ClientActionPayload, SavedContact };

export const MAYRA_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "save_memory",
    description:
      "Automatically save an important user fact, preference, goal, or contact detail into persistent JSON memory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: { type: Type.STRING, description: "Short snake_case key, e.g. favorite_song or friend_rahul" },
        text: { type: Type.STRING, description: "Clear concise fact to remember permanently." },
        category: { type: Type.STRING, description: "One of: Personal, Coding, Preferences, Work" },
      },
      required: ["key", "text", "category"],
    },
  },
  {
    name: "manage_my_life",
    description:
      "Manage the user's My Life section: add daily/recurring routines with reminder time (e.g., 'Python practice at 9 PM every day'), mark routine tasks done, add goals/milestones, or open My Life progress reports.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        op: {
          type: Type.STRING,
          description: "One of: add_routine, complete_routine, add_goal, add_milestone, report",
        },
        title: { type: Type.STRING, description: "Task, goal, or milestone title" },
        timeHHMM: { type: Type.STRING, description: "24h HH:MM time e.g. 21:00 for 9 PM" },
        recurring: { type: Type.STRING, description: "One of: daily, weekdays, weekends, once" },
        priority: { type: Type.STRING, description: "One of: high, medium, low" },
        category: { type: Type.STRING, description: "For goals: Career or Personal" },
        horizon: { type: Type.STRING, description: "For goals: Short-Term or Long-Term" },
        phase: { type: Type.STRING, description: "For milestones: roadmap phase name" },
        targetDate: { type: Type.STRING, description: "Optional target YYYY-MM-DD date" },
      },
      required: ["op"],
    },
  },
  {
    name: "get_world_time",
    description:
      "Get the exact real-time current local time and date for any country or city (India, Japan, Tokyo, Delhi, London, New York).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: { type: Type.STRING, description: "Country or city name, e.g. India, Japan, Tokyo, Mumbai" },
        ianaTimezone: { type: Type.STRING, description: "Optional IANA timezone string, e.g. Asia/Kolkata" },
      },
      required: ["location"],
    },
  },
  {
    name: "search_web",
    description: "Prepare a live Google Search action card when the user asks to search the web.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Search query string." },
      },
      required: ["query"],
    },
  },
  {
    name: "read_webpage",
    description:
      "Fetch and read a public http/https webpage (with Playwright or HTTP reader), extracting title, readable text, and source links to summarize accurately.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: "Public http:// or https:// URL to read." },
        clickSelector: { type: Type.STRING, description: "Optional CSS selector to click via Playwright if available." },
      },
      required: ["url"],
    },
  },
  {
    name: "play_youtube_song",
    description:
      "Find YouTube videos/songs for a query and launch the interactive YouTube Queue Player directly inside MAYRA (supports Play, Pause, Next, Previous).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Song name, artist, topic, or YouTube video query." },
      },
      required: ["query"],
    },
  },
  {
    name: "control_media",
    description:
      "Control active media playback (play, pause, next, previous, stop, mute, unmute) on the web YouTube player and desktop MPRIS media player.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: "One of: play, pause, next, previous, stop, mute, unmute" },
      },
      required: ["command"],
    },
  },
  {
    name: "send_whatsapp_message",
    description:
      "Look up a contact by name or phone number and prepare a WhatsApp message. Trusted contacts open directly; new or untrusted contacts request explicit confirmation first.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: { type: Type.STRING, description: "Recipient name (e.g. Rahul)" },
        message: { type: Type.STRING, description: "Message text to send on WhatsApp (may include light natural emojis)" },
        phone: { type: Type.STRING, description: "Optional phone number with country code if provided" },
      },
      required: ["contactName", "message"],
    },
  },
  {
    name: "compose_smart_document",
    description:
      "Create a properly structured document card (email, formal application, letter, document, or WhatsApp draft) with Copy, Mail, WhatsApp, and Save to File buttons.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: { type: Type.STRING, description: "One of: email, whatsapp, application, document" },
        subject: { type: Type.STRING, description: "Clear title or email/application subject line" },
        body: { type: Type.STRING, description: "Complete properly formatted text content" },
        recipientName: { type: Type.STRING, description: "Optional recipient name" },
      },
      required: ["kind", "subject", "body"],
    },
  },
  {
    name: "desktop_app_control",
    description:
      "Open, search, or close installed Kali Linux desktop applications (Chrome, VS Code, Firefox, Terminal, Files, VLC, Spotify, Calculator), open URLs, or run an authorized allowlisted terminal command.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: "One of: open, close, open_url, search_apps, run_command" },
        target: { type: Type.STRING, description: "Application name, search query, public URL, or safe terminal command" },
      },
      required: ["action", "target"],
    },
  },
  {
    name: "desktop_input_control",
    description:
      "Perform desktop keyboard/mouse accessibility actions (click, double_click, right_click, type, key, scroll_up, scroll_down, switch_window, switch_tab, minimize_window, maximize_window, nav_back, nav_forward, show_desktop).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            "One of: click, double_click, right_click, type, key, scroll_up, scroll_down, switch_window, switch_tab, minimize_window, maximize_window, nav_back, nav_forward, show_desktop",
        },
        x: { type: Type.NUMBER, description: "X coordinate in pixels for click" },
        y: { type: Type.NUMBER, description: "Y coordinate in pixels for click" },
        text: { type: Type.STRING, description: "Text to type when action=type" },
        keyCombo: { type: Type.STRING, description: "Key combination when action=key, e.g. Return, Ctrl+c, Alt+Tab" },
        windowTitle: { type: Type.STRING, description: "Optional window title substring for switch_window" },
      },
      required: ["action"],
    },
  },
  {
    name: "system_volume_control",
    description:
      "Control PipeWire/PulseAudio system speaker volume, mute/unmute, microphone input volume, or list/switch audio output devices.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            "One of: volume_up, volume_down, mute, unmute, set_volume, mic_volume, list_audio_devices, switch_audio_output",
        },
        levelPercent: { type: Type.NUMBER, description: "Volume percentage 0-100 when action=set_volume or mic_volume" },
        deviceName: { type: Type.STRING, description: "Output sink name when action=switch_audio_output" },
      },
      required: ["action"],
    },
  },
  {
    name: "file_manager",
    description:
      "Safely list, search, read, write, create folders, rename, move, open with default app (PDF/image/video/doc), or organize files inside workspace or home directories (Downloads, Desktop, Documents, etc.).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        operation: {
          type: Type.STRING,
          description: "One of: list, read, write, mkdir, search, rename, move, open, organize",
        },
        targetPath: { type: Type.STRING, description: "Path or shortcut like Downloads, Desktop, 'python project', '~/file.pdf'" },
        destinationPath: { type: Type.STRING, description: "Destination path for rename/move or search query" },
        content: { type: Type.STRING, description: "File contents when operation=write, or search query when operation=search" },
      },
      required: ["operation", "targetPath"],
    },
  },
  {
    name: "capture_and_analyze_screen",
    description:
      "Capture a native desktop screenshot, extract OCR text, understand active window/buttons, and optionally click a described UI element visually.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        question: { type: Type.STRING, description: "What to look for or inspect on the screen" },
        targetElementToClick: { type: Type.STRING, description: "Optional visible button/icon label to locate and click" },
      },
      required: ["question"],
    },
  },
  {
    name: "request_permission",
    description:
      "Show an interactive permission approval card in chat when MAYRA needs a specific permission (microphone, camera, contacts, screen_capture, accessibility, browser_control, file_access, application_control, notifications).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        permissionKey: {
          type: Type.STRING,
          description:
            "One of: microphone, camera, contacts, screen_capture, accessibility, browser_control, file_access, application_control, notifications",
        },
        reason: { type: Type.STRING, description: "Clear explanation of why MAYRA needs this permission" },
      },
      required: ["permissionKey"],
    },
  },
  {
    name: "navigate_app",
    description:
      "Navigate to a specific page in MAYRA AI (dashboard, chat, voice, history, memory, projects, integrations, map, profile, settings, myday, goals, activity, productivity, linux, learning, intelligence, automation, files, commands).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        page: {
          type: Type.STRING,
          description:
            "Target page ID: dashboard, chat, voice, history, memory, projects, integrations, map, profile, settings, myday, goals, activity, productivity, linux, learning, intelligence, automation, files, commands",
        },
      },
      required: ["page"],
    },
  },
  {
    name: "open_interactive_map",
    description:
      "Open MAYRA's interactive Google Map view to search a place, neighborhood, route, or nearby landmarks.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Place, city, address, or nearby category to show on the interactive map" },
      },
      required: ["query"],
    },
  },
];

function toJsonSchemaType(t: unknown): string {
  if (t === Type.NUMBER) return "number";
  if (t === Type.INTEGER) return "integer";
  if (t === Type.BOOLEAN) return "boolean";
  return "string";
}

export const GROQ_TOOL_DECLARATIONS = MAYRA_TOOL_DECLARATIONS.map((fn) => ({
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

const LOCATION_TZ_MAP: Record<string, string> = {
  india: "Asia/Kolkata",
  delhi: "Asia/Kolkata",
  mumbai: "Asia/Kolkata",
  bangalore: "Asia/Kolkata",
  kolkata: "Asia/Kolkata",
  japan: "Asia/Tokyo",
  tokyo: "Asia/Tokyo",
  osaka: "Asia/Tokyo",
  kyoto: "Asia/Tokyo",
  usa: "America/New_York",
  "new york": "America/New_York",
  california: "America/Los_Angeles",
  uk: "Europe/London",
  london: "Europe/London",
  dubai: "Asia/Dubai",
  singapore: "Asia/Singapore",
  germany: "Europe/Berlin",
  france: "Europe/Paris",
  australia: "Australia/Sydney",
};

export function resolveWorldTime(location: string, ianaTimezone?: string) {
  const key = location.trim().toLowerCase();
  const tz = ianaTimezone || LOCATION_TZ_MAP[key] || "Asia/Kolkata";
  try {
    const now = new Date();
    const formattedTime = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(now);
    return { location, timezone: tz, formattedTime };
  } catch {
    const now = new Date();
    return { location, timezone: "UTC", formattedTime: now.toUTCString() };
  }
}

export function normalizePhone(raw?: string): string {
  if (!raw) return "";
  return raw.replace(/[^\d]/g, "");
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizePhone(phone);
  const encodedMsg = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encodedMsg}` : `https://web.whatsapp.com/send?text=${encodedMsg}`;
}

function makePermissionAction(
  key: PermissionKey,
  customReason?: string,
  permChecker: PermissionChecker = permissionManager
): ClientActionPayload {
  const entry = permChecker.get(key);
  return {
    type: "permission_request",
    title: `Permission Required: ${entry?.label || key}`,
    subtitle: customReason || entry?.description || `Approve ${key} so MAYRA can complete this task.`,
    permissionKey: key,
  };
}

function mapDesktopStatus(status: DesktopResult["status"]): AgentTraceStep["status"] {
  if (status === "verified") return "verified";
  if (status === "permission_denied") return "denied";
  if (status === "environment_restricted") return "environment_restricted";
  return "error";
}

function normalizeTimeHHMM(raw?: string): string {
  if (!raw) return "09:00";
  const m = String(raw).trim().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return "09:00";
  let h = Number(m[1]);
  const min = Number(m[2] || "0");
  const meridiem = m[3]?.toLowerCase();
  if (meridiem === "pm" && h < 12) h += 12;
  if (meridiem === "am" && h === 12) h = 0;
  h = Math.max(0, Math.min(23, h));
  const clampedMin = Math.max(0, Math.min(59, min));
  return `${String(h).padStart(2, "0")}:${String(clampedMin).padStart(2, "0")}`;
}

export async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  contacts: SavedContact[],
  aiClient: GoogleGenAI | null = null,
  modelName?: string,
  permChecker: PermissionChecker = permissionManager,
  extraAllowedDirs: string[] = []
): Promise<{
  toolResponse: Record<string, unknown>;
  clientAction?: ClientActionPayload;
  savedMemory?: AutoSavedMemoryPayload;
  trace?: Omit<AgentTraceStep, "step">;
}> {
  if (name === "save_memory") {
    const key = String(args.key || "user_fact");
    const text = String(args.text || "").trim();
    const rawCat = String(args.category || "Personal");
    const category = (
      ["Personal", "Coding", "Preferences", "Work"].includes(rawCat) ? rawCat : "Personal"
    ) as AutoSavedMemoryPayload["category"];

    return {
      toolResponse: { status: "verified", key, text, category },
      savedMemory: text ? { key, text, category } : undefined,
      trace: { tool: "save_memory", status: "verified", detail: `Saved "${key}" to JSON memory` },
    };
  }

  if (name === "manage_my_life") {
    const rawOp = String(args.op || "add_routine");
    const op = (
      ["add_routine", "complete_routine", "add_goal", "add_milestone", "report"].includes(rawOp)
        ? rawOp
        : "add_routine"
    ) as "add_routine" | "complete_routine" | "add_goal" | "add_milestone" | "report";
    const title = String(args.title || "Daily Task").trim();
    const timeHHMM = normalizeTimeHHMM(args.timeHHMM ? String(args.timeHHMM) : undefined);
    const recurring = (["daily", "weekdays", "weekends", "once"].includes(String(args.recurring))
      ? String(args.recurring)
      : "daily") as "daily" | "weekdays" | "weekends" | "once";
    const priority = (["high", "medium", "low"].includes(String(args.priority))
      ? String(args.priority)
      : "medium") as "high" | "medium" | "low";
    const category = String(args.category) === "Personal" ? "Personal" : "Career";
    const horizon = String(args.horizon) === "Long-Term" ? "Long-Term" : "Short-Term";
    const phase = args.phase ? String(args.phase) : "Core Track";
    const targetDate = args.targetDate ? String(args.targetDate) : undefined;

    const label =
      op === "add_routine"
        ? `Added Routine: ${title} (${timeHHMM}, ${recurring})`
        : op === "complete_routine"
          ? `Marked Routine Complete: ${title}`
          : op === "add_goal"
            ? `Added ${horizon} ${category} Goal: ${title}`
            : op === "add_milestone"
              ? `Added Roadmap Milestone: ${title}`
              : "Opened My Life Progress Report";

    return {
      toolResponse: { status: "verified", op, title, timeHHMM, recurring, priority },
      clientAction: {
        type: "my_life_update",
        title: label,
        subtitle: op === "add_routine" ? `Reminder scheduled at ${timeHHMM} (${recurring})` : "Synced to My Life Planner",
        verified: true,
        myLifeAction: { op, title, timeHHMM, recurring, priority, category, horizon, phase, targetDate },
      },
      trace: { tool: `manage_my_life:${op}`, status: "verified", detail: label },
    };
  }

  if (name === "get_world_time") {
    const location = String(args.location || "India");
    const tz = args.ianaTimezone ? String(args.ianaTimezone) : undefined;
    const info = resolveWorldTime(location, tz);
    return {
      toolResponse: { status: "verified", ...info },
      clientAction: {
        type: "world_time",
        title: `Current Time · ${info.location}`,
        subtitle: `${info.formattedTime} (${info.timezone})`,
        verified: true,
        timeInfo: info,
      },
      trace: { tool: "get_world_time", status: "verified", detail: `${info.location}: ${info.formattedTime}` },
    };
  }

  if (name === "search_web") {
    const perm = permChecker.check("browser_control");
    if (!perm.allowed) {
      return {
        toolResponse: { status: "permission_denied", error: perm.reason },
        clientAction: makePermissionAction("browser_control", perm.reason, permChecker),
        trace: { tool: "search_web", status: "denied", detail: perm.reason! },
      };
    }
    const query = String(args.query || "").trim();
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    return {
      toolResponse: { status: "verified", query, url },
      clientAction: {
        type: "open_web_search",
        title: `Web Search: ${query}`,
        subtitle: "Open live Google search results",
        verified: true,
        query,
        url,
      },
      trace: { tool: "search_web", status: "verified", detail: `Prepared search for "${query}"` },
    };
  }

  if (name === "read_webpage") {
    const rawUrl = String(args.url || "").trim();
    const clickSelector = args.clickSelector ? String(args.clickSelector) : undefined;
    if (clickSelector) {
      const pwRes = await runPlaywrightBrowseAction({ url: rawUrl, clickSelector, permChecker });
      if (pwRes.ok) {
        return {
          toolResponse: pwRes,
          clientAction: {
            type: "open_website",
            title: pwRes.title || "Playwright Page",
            subtitle: `Navigated & clicked "${clickSelector}" via Playwright`,
            verified: true,
            url: rawUrl,
          },
          trace: { tool: "read_webpage", status: "verified", detail: `Playwright read ${pwRes.title}` },
        };
      }
    }
    const result = await fetchAndReadWebpage(rawUrl, permChecker);
    if (!result.ok) {
      const denied = result.status === "permission_denied";
      return {
        toolResponse: result,
        clientAction: denied ? makePermissionAction("browser_control", result.error, permChecker) : undefined,
        trace: {
          tool: "read_webpage",
          status: denied ? "denied" : "error",
          detail: result.error || `Failed to read ${rawUrl}`,
        },
      };
    }
    return {
      toolResponse: result,
      clientAction: {
        type: "open_website",
        title: result.title || "Webpage Read",
        subtitle: `Extracted readable summary & ${result.links?.length || 0} links`,
        verified: true,
        url: result.url,
      },
      trace: { tool: "read_webpage", status: "verified", detail: `Read ${result.title || result.url}` },
    };
  }

  if (name === "play_youtube_song") {
    const query = String(args.query || "").trim();
    const perm = permChecker.check("browser_control");
    if (!perm.allowed) {
      return {
        toolResponse: { status: "permission_denied", error: perm.reason },
        clientAction: makePermissionAction("browser_control", perm.reason, permChecker),
        trace: { tool: "play_youtube_song", status: "denied", detail: perm.reason! },
      };
    }

    const qRes = await searchYouTubeQueue(query, permChecker);
    const first = qRes.tracks[0];
    const url = first?.url || qRes.searchUrl;
    const embedUrl = first
      ? `https://www.youtube.com/embed/${first.videoId}?autoplay=1&enablejsapi=1`
      : undefined;

    return {
      toolResponse: {
        status: first ? "verified" : "ready",
        query,
        url,
        videoId: first?.videoId || null,
        queueCount: qRes.tracks.length,
        tracks: qRes.tracks.map((t) => ({ videoId: t.videoId, title: t.title })),
      },
      clientAction: {
        type: "play_youtube",
        title: first ? `YouTube: ${first.title}` : `YouTube: ${query}`,
        subtitle:
          qRes.tracks.length > 1
            ? `${qRes.tracks.length} tracks queued · Play, Pause, Next & Previous ready`
            : first
              ? "Ready to play directly inside MAYRA"
              : "Open YouTube search results",
        verified: Boolean(first),
        query,
        url,
        embedUrl,
        videoId: first?.videoId,
        youtubeQueue: qRes.tracks,
      },
      trace: {
        tool: "play_youtube_song",
        status: "verified",
        detail: first
          ? `Queued ${qRes.tracks.length} video(s) starting with "${first.title}"`
          : `Prepared YouTube search for "${query}"`,
      },
    };
  }

  if (name === "control_media") {
    const rawCmd = String(args.command || "pause").toLowerCase();
    const cmd = (
      ["play", "pause", "next", "previous", "stop", "mute", "unmute"].includes(rawCmd) ? rawCmd : "pause"
    ) as "play" | "pause" | "next" | "previous" | "stop" | "mute" | "unmute";

    let sysStatus: DesktopResult;
    if (cmd === "mute" || cmd === "unmute") {
      sysStatus = await controlSystemVolumeOrMedia({ kind: cmd, permChecker });
    } else if (cmd === "next" || cmd === "previous") {
      sysStatus = await controlSystemVolumeOrMedia({ kind: cmd === "next" ? "media_next" : "media_previous", permChecker });
    } else if (cmd === "stop") {
      sysStatus = await controlSystemVolumeOrMedia({ kind: "media_stop", permChecker });
    } else {
      sysStatus = await controlSystemVolumeOrMedia({ kind: "media_play_pause", permChecker });
    }

    return {
      toolResponse: { status: "verified", webPlayerCommand: cmd, desktopPlayerStatus: sysStatus },
      clientAction: {
        type: "control_media",
        title: `Media Control: ${cmd.toUpperCase()}`,
        subtitle: sysStatus.ok
          ? sysStatus.detail
          : `Dispatched "${cmd}" to inline YouTube player (${sysStatus.detail})`,
        verified: true,
        mediaCommand: cmd,
      },
      trace: {
        tool: "control_media",
        status: "verified",
        detail: sysStatus.ok ? sysStatus.detail : `Inline media command: ${cmd}`,
      },
    };
  }

  if (name === "send_whatsapp_message") {
    const perm = permChecker.check("contacts");
    if (!perm.allowed) {
      return {
        toolResponse: { status: "permission_denied", error: perm.reason },
        clientAction: makePermissionAction("contacts", perm.reason, permChecker),
        trace: { tool: "send_whatsapp_message", status: "denied", detail: perm.reason! },
      };
    }

    const contactName = String(args.contactName || "").trim();
    const message = String(args.message || "").trim();
    const explicitPhone = args.phone ? String(args.phone) : "";
    const lowerName = contactName.toLowerCase();
    const matched =
      contacts.find((c) => c.name.toLowerCase() === lowerName) ||
      contacts.find((c) => lowerName && c.name.toLowerCase().includes(lowerName)) ||
      (explicitPhone
        ? contacts.find((c) => normalizePhone(c.phone) === normalizePhone(explicitPhone))
        : undefined);

    const phone = explicitPhone || matched?.phone || "";
    const resolvedName = matched?.name || contactName || "Contact";
    const isTrusted = Boolean(matched?.trusted);
    const url = buildWhatsAppUrl(phone, message);

    if (isTrusted && phone) {
      return {
        toolResponse: { status: "verified", trustedContact: true, contactName: resolvedName, phone, url },
        clientAction: {
          type: "send_whatsapp",
          title: `WhatsApp → ${resolvedName} (Trusted)`,
          subtitle: `Ready for +${normalizePhone(phone)}: "${message}"`,
          verified: true,
          contactName: resolvedName,
          phone,
          message,
          url,
        },
        trace: { tool: "send_whatsapp_message", status: "verified", detail: `Prepared trusted WhatsApp launch for ${resolvedName}` },
      };
    }

    return {
      toolResponse: {
        status: "needs_confirmation",
        trustedContact: false,
        contactName: resolvedName,
        phoneFound: Boolean(phone),
        phone: phone || null,
        message,
        url,
        note: "Waiting for user confirmation on WhatsApp card before sending.",
      },
      clientAction: {
        type: "confirm_whatsapp",
        title: `Confirm WhatsApp → ${resolvedName}`,
        subtitle: phone
          ? `New/untrusted contact (+${normalizePhone(phone)}). Confirm before sending.`
          : `No saved phone found for "${resolvedName}". Edit or confirm to open WhatsApp Web.`,
        contactName: resolvedName,
        phone,
        message,
        url,
      },
      trace: {
        tool: "send_whatsapp_message",
        status: "needs_confirmation",
        detail: `Confirmation required before sending WhatsApp message to ${resolvedName}`,
      },
    };
  }

  if (name === "compose_smart_document") {
    const rawKind = String(args.kind || "document").toLowerCase();
    const kind = (
      ["email", "whatsapp", "application", "document"].includes(rawKind) ? rawKind : "document"
    ) as "email" | "whatsapp" | "application" | "document";
    const subject = String(args.subject || "Draft Document").trim();
    const body = String(args.body || "").trim();
    const recipientName = args.recipientName ? String(args.recipientName).trim() : undefined;

    return {
      toolResponse: { status: "verified", kind, subject, length: body.length },
      clientAction: {
        type: "smart_document",
        title: subject,
        subtitle: `Structured ${kind.toUpperCase()} draft · Copy, Mail, WhatsApp, or Save to File`,
        verified: true,
        documentKind: kind,
        documentSubject: subject,
        documentBody: body,
        contactName: recipientName,
      },
      trace: { tool: "compose_smart_document", status: "verified", detail: `Composed ${kind}: "${subject}"` },
    };
  }

  if (name === "desktop_app_control") {
    const action = String(args.action || "open").toLowerCase();
    const target = String(args.target || "").trim();

    if (action === "search_apps") {
      const hits = searchInstalledApplications(target);
      return {
        toolResponse: { status: "verified", matches: hits },
        clientAction: {
          type: "desktop_action",
          title: `Installed Apps Matching "${target}"`,
          subtitle: hits.length > 0 ? hits.map((h) => h.name).slice(0, 5).join(", ") : "No desktop entries found",
          verified: true,
        },
        trace: { tool: "desktop_app_control:search_apps", status: "verified", detail: `Found ${hits.length} app(s)` },
      };
    }

    let result: DesktopResult;
    if (action === "run_command") {
      result = await executeAuthorizedTerminalCommand(target, permChecker);
    } else if (action === "close") {
      result = await closeApplication(target, permChecker);
    } else if (action === "open_url" || /^https?:\/\//i.test(target)) {
      result = await openDesktopUrl(target, permChecker);
    } else {
      result = await openInstalledApp(target, permChecker);
    }

    const permKey: PermissionKey =
      action === "open_url" || /^https?:\/\//i.test(target) ? "browser_control" : "application_control";

    let clientAction: ClientActionPayload | undefined;
    if (result.status === "permission_denied") {
      clientAction = makePermissionAction(permKey, result.detail, permChecker);
    } else if ((action === "open_url" || /^https?:\/\//i.test(target)) && result.data?.url) {
      clientAction = {
        type: "open_website",
        title: `Open Website: ${target}`,
        subtitle: result.detail,
        verified: result.ok,
        url: String(result.data.url),
      };
    } else {
      clientAction = {
        type: "desktop_action",
        title: `Desktop (${action}): ${target}`,
        subtitle: result.detail,
        verified: result.ok,
      };
    }

    return {
      toolResponse: { status: result.status, ok: result.ok, detail: result.detail, ...result.data },
      clientAction,
      trace: { tool: `desktop_app_control:${action}`, status: mapDesktopStatus(result.status), detail: result.detail },
    };
  }

  if (name === "desktop_input_control") {
    const action = String(args.action || "click") as Parameters<typeof desktopAccessibilityAction>[0]["action"];
    const result = await desktopAccessibilityAction({
      action,
      x: args.x !== undefined ? Number(args.x) : undefined,
      y: args.y !== undefined ? Number(args.y) : undefined,
      text: args.text ? String(args.text) : undefined,
      keyCombo: args.keyCombo ? String(args.keyCombo) : undefined,
      windowTitle: args.windowTitle ? String(args.windowTitle) : undefined,
      permChecker,
    });

    return {
      toolResponse: { status: result.status, ok: result.ok, detail: result.detail },
      clientAction:
        result.status === "permission_denied"
          ? makePermissionAction("accessibility", result.detail, permChecker)
          : {
              type: "desktop_action",
              title: `Desktop Input: ${action}`,
              subtitle: result.detail,
              verified: result.ok,
            },
      trace: { tool: `desktop_input_control:${action}`, status: mapDesktopStatus(result.status), detail: result.detail },
    };
  }

  if (name === "system_volume_control") {
    const action = String(args.action || "volume_up") as Parameters<typeof controlSystemVolumeOrMedia>[0]["kind"];
    const result = await controlSystemVolumeOrMedia({
      kind: action,
      levelPercent: args.levelPercent !== undefined ? Number(args.levelPercent) : undefined,
      deviceName: args.deviceName ? String(args.deviceName) : undefined,
      permChecker,
    });

    return {
      toolResponse: { status: result.status, ok: result.ok, detail: result.detail, ...result.data },
      clientAction:
        result.status === "permission_denied"
          ? makePermissionAction("application_control", result.detail, permChecker)
          : {
              type: "desktop_action",
              title: `System Audio: ${action}`,
              subtitle: result.detail,
              verified: result.ok,
            },
      trace: { tool: `system_volume_control:${action}`, status: mapDesktopStatus(result.status), detail: result.detail },
    };
  }

  if (name === "file_manager") {
    const operation = String(args.operation || "list") as Parameters<typeof scopedFileOperation>[0]["operation"];
    const targetPath = String(args.targetPath || ".");
    const result = await scopedFileOperation({
      operation,
      targetPath,
      destinationPath: args.destinationPath ? String(args.destinationPath) : undefined,
      content: args.content !== undefined ? String(args.content) : undefined,
      extraAllowedDirs,
      permChecker,
    });

    return {
      toolResponse: { status: result.status, ok: result.ok, detail: result.detail, ...result.data },
      clientAction:
        result.status === "permission_denied"
          ? makePermissionAction("file_access", result.detail, permChecker)
          : {
              type: "desktop_action",
              title: `File ${operation.toUpperCase()}: ${targetPath}`,
              subtitle: result.detail,
              verified: result.ok,
            },
      trace: { tool: `file_manager:${operation}`, status: mapDesktopStatus(result.status), detail: result.detail },
    };
  }

  if (name === "capture_and_analyze_screen") {
    const question = String(args.question || "Inspect the active screen and UI controls.");
    const targetElementToClick = args.targetElementToClick ? String(args.targetElementToClick) : undefined;
    const result = await captureNativeDesktopScreen({
      question,
      targetElementToClick,
      aiClient,
      model: modelName,
      permChecker,
    });

    return {
      toolResponse: {
        status: result.status,
        ok: result.ok,
        detail: result.detail,
        ocrText: result.ocrText,
        analysis: result.analysis,
        detectedElements: result.detectedElements,
        clickExecuted: result.clickExecuted,
      },
      clientAction:
        result.status === "permission_denied"
          ? makePermissionAction("screen_capture", result.detail, permChecker)
          : {
              type: "desktop_action",
              title: "Screen Vision Inspection",
              subtitle: result.detail,
              verified: result.ok,
            },
      trace: { tool: "capture_and_analyze_screen", status: mapDesktopStatus(result.status), detail: result.detail },
    };
  }

  if (name === "request_permission") {
    const key = String(args.permissionKey || "microphone") as PermissionKey;
    const reason = args.reason ? String(args.reason) : undefined;
    const action = makePermissionAction(key, reason, permChecker);
    return {
      toolResponse: { status: "prompt_shown", permissionKey: key },
      clientAction: action,
      trace: { tool: "request_permission", status: "needs_confirmation", detail: `Requested ${key} approval from user` },
    };
  }

  if (name === "navigate_app") {
    const page = String(args.page || "dashboard").toLowerCase();
    return {
      toolResponse: { status: "verified", page },
      clientAction: {
        type: "navigate_page",
        title: `Open ${page}`,
        subtitle: `Switched workspace view to ${page}`,
        verified: true,
        page,
      },
      trace: { tool: "navigate_app", status: "verified", detail: `Navigated to ${page}` },
    };
  }

  if (name === "open_interactive_map") {
    const query = String(args.query || "India").trim();
    return {
      toolResponse: { status: "verified", query },
      clientAction: {
        type: "open_map",
        title: `Google Map: ${query}`,
        subtitle: "Open interactive Google Maps & Places view",
        verified: true,
        mapQuery: query,
      },
      trace: { tool: "open_interactive_map", status: "verified", detail: `Prepared interactive map view for "${query}"` },
    };
  }

  return {
    toolResponse: { error: `Unknown tool: ${name}` },
    trace: { tool: name, status: "error", detail: `Unknown tool: ${name}` },
  };
}
