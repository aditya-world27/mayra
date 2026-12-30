export type AlwaysAllowCategory =
  | "microphone"
  | "camera"
  | "screen_capture"
  | "browser_control"
  | "accessibility"
  | "application_control"
  | "file_access"
  | "notifications";

export interface PermissionPrefsState {
  alwaysAllowAll: boolean;
  categories: Record<AlwaysAllowCategory, boolean>;
  allowedTools?: string[];
  updatedAt: string;
}

const STORAGE_KEY = "mayra_always_allow_v1";
export const PERMISSION_PREFS_EVENT = "mayra:permission-prefs-updated";

export const ALWAYS_ALLOW_CATEGORIES: Array<{
  key: AlwaysAllowCategory;
  label: string;
  desc: string;
}> = [
  { key: "browser_control", label: "Open Web Apps & Sites", desc: "YouTube, GitHub, Gmail, WhatsApp Web, Search" },
  { key: "accessibility", label: "AI Cursor & Virtual Keyboard", desc: "Move cursor, highlight UI, click, scroll & type text" },
  { key: "microphone", label: "Microphone & Voice", desc: "Listen hands-free & Live voice calls" },
  { key: "camera", label: "Phone Webcam & Vision", desc: "See objects & screens via connected camera" },
  { key: "screen_capture", label: "Screen Share & OCR", desc: "Inspect active window & read visible text" },
  { key: "application_control", label: "Desktop App Actions", desc: "Launch apps, focus windows, control media & volume" },
  { key: "file_access", label: "Workspace Files", desc: "Read/save approved notes & workspace files" },
  { key: "notifications", label: "Smart Alerts", desc: "Show reminders, health & task updates" },
];

export const DEFAULT_PERMISSION_PREFS: PermissionPrefsState = {
  alwaysAllowAll: true,
  categories: {
    browser_control: true,
    accessibility: true,
    microphone: true,
    camera: true,
    screen_capture: true,
    application_control: true,
    file_access: false,
    notifications: true,
  },
  allowedTools: [],
  updatedAt: new Date().toISOString(),
};

const HARD_DESTRUCTIVE_TOOL_RE =
  /(delete|trash|remove|wipe|format|run_shell|shell|exec|terminal|sudo|rm_|payment|purchase|pay_|transfer|checkout|gmail_send|send_email|send_message|chat_send)/i;

const SAFE_DESKTOP_INTERACTION_TOOLS = new Set<string>([
  "desktop_click",
  "desktop_move_mouse",
  "desktop_scroll",
  "desktop_type_text",
  "desktop_press_key",
  "desktop_clipboard_write",
  "desktop_clipboard_read",
  "desktop_clipboard_history",
  "desktop_open_app",
  "desktop_open_url",
  "desktop_open_path",
  "desktop_web_search",
  "desktop_browser_task",
  "desktop_focus_window",
  "desktop_list_windows",
  "desktop_close_tab",
  "desktop_search_apps",
  "desktop_check_app",
  "desktop_volume",
  "desktop_media",
  "desktop_notify",
  "desktop_screen_read",
  "desktop_screen_context",
  "desktop_screen_region",
  "desktop_automation_routines",
]);

export function isHardDestructiveTool(toolName: string): boolean {
  return HARD_DESTRUCTIVE_TOOL_RE.test(toolName || "");
}

function getCategoryForTool(toolName: string): AlwaysAllowCategory | null {
  const name = (toolName || "").toLowerCase();
  if (/click|move_mouse|scroll|type_text|press_key|keyboard|cursor|clipboard/.test(name)) {
    return "accessibility";
  }
  if (/open_url|web_search|browser_task|browser/.test(name)) {
    return "browser_control";
  }
  if (/screen_read|screen_context|screen_region|ocr/.test(name)) {
    return "screen_capture";
  }
  if (/open_app|focus_window|list_windows|search_apps|check_app|volume|media|automation_routines/.test(name)) {
    return "application_control";
  }
  if (/notify/.test(name)) {
    return "notifications";
  }
  if (/open_path|list_dir|read_file|find_files|write_file|move_path|organize_dir/.test(name)) {
    return "file_access";
  }
  return null;
}

export function loadPermissionPrefs(): PermissionPrefsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERMISSION_PREFS;
    const parsed = JSON.parse(raw) as Partial<PermissionPrefsState>;
    return {
      alwaysAllowAll:
        typeof parsed.alwaysAllowAll === "boolean"
          ? parsed.alwaysAllowAll
          : DEFAULT_PERMISSION_PREFS.alwaysAllowAll,
      categories: {
        ...DEFAULT_PERMISSION_PREFS.categories,
        ...(parsed.categories || {}),
      },
      allowedTools: Array.isArray(parsed.allowedTools)
        ? parsed.allowedTools.filter((t): t is string => typeof t === "string")
        : [],
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return DEFAULT_PERMISSION_PREFS;
  }
}

export function savePermissionPrefs(next: PermissionPrefsState): void {
  const payload: PermissionPrefsState = {
    ...next,
    allowedTools: Array.isArray(next.allowedTools) ? Array.from(new Set(next.allowedTools)) : [],
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent(PERMISSION_PREFS_EVENT, { detail: payload }));
  } catch {
    // Ignore storage quota errors
  }
}

export function setAlwaysAllowAll(enabled: boolean): PermissionPrefsState {
  const cur = loadPermissionPrefs();
  const next: PermissionPrefsState = {
    alwaysAllowAll: enabled,
    categories: {
      browser_control: enabled ? true : cur.categories.browser_control,
      accessibility: enabled ? true : cur.categories.accessibility,
      microphone: enabled ? true : cur.categories.microphone,
      camera: enabled ? true : cur.categories.camera,
      screen_capture: enabled ? true : cur.categories.screen_capture,
      application_control: enabled ? true : cur.categories.application_control,
      file_access: enabled ? true : cur.categories.file_access,
      notifications: enabled ? true : cur.categories.notifications,
    },
    allowedTools: cur.allowedTools || [],
    updatedAt: new Date().toISOString(),
  };
  savePermissionPrefs(next);
  return next;
}

export function allowToolAlways(toolName: string): PermissionPrefsState {
  const cur = loadPermissionPrefs();
  const nextTools = new Set(cur.allowedTools || []);
  if (toolName) nextTools.add(toolName);
  const next: PermissionPrefsState = {
    ...cur,
    allowedTools: Array.from(nextTools),
  };
  savePermissionPrefs(next);
  return next;
}

export function allowAllSafeDesktopTools(): PermissionPrefsState {
  const cur = loadPermissionPrefs();
  const nextTools = new Set(cur.allowedTools || []);
  for (const t of SAFE_DESKTOP_INTERACTION_TOOLS) nextTools.add(t);
  const next: PermissionPrefsState = {
    ...cur,
    alwaysAllowAll: true,
    categories: {
      ...cur.categories,
      accessibility: true,
      browser_control: true,
      application_control: true,
      screen_capture: true,
      notifications: true,
    },
    allowedTools: Array.from(nextTools),
  };
  savePermissionPrefs(next);
  return next;
}

export function isToolAlwaysAllowed(toolName: string): boolean {
  const prefs = loadPermissionPrefs();
  return Boolean(prefs.allowedTools?.includes(toolName));
}

export function isCategoryAlwaysAllowed(category: AlwaysAllowCategory): boolean {
  const prefs = loadPermissionPrefs();
  return Boolean(prefs.alwaysAllowAll || prefs.categories[category]);
}

/**
 * Returns true when a non-destructive tool should execute without popping a modal.
 * Hard-destructive tools (delete, run_shell, payments, send email/message) ALWAYS return false.
 */
export function shouldBypassToolConfirm(toolName: string, _pluginId?: string): boolean {
  if (!toolName || isHardDestructiveTool(toolName)) return false;
  const prefs = loadPermissionPrefs();
  if (prefs.allowedTools?.includes(toolName)) return true;
  if (SAFE_DESKTOP_INTERACTION_TOOLS.has(toolName)) {
    const cat = getCategoryForTool(toolName);
    if (prefs.alwaysAllowAll) return true;
    if (cat && prefs.categories[cat]) return true;
  }
  return false;
}

export function shouldBypassDesktopEndpointConfirm(endpoint: string, riskLevel?: string): boolean {
  if (riskLevel === "high") return false;
  const ep = (endpoint || "").toLowerCase();
  if (/delete|trash|remove|shell|exec|terminal|sudo|rm/.test(ep)) return false;
  const prefs = loadPermissionPrefs();
  if (/mouse|click|scroll|type|key|keyboard|clipboard/.test(ep)) {
    return Boolean(prefs.alwaysAllowAll || prefs.categories.accessibility);
  }
  if (/open|launch|focus|window|volume|media|browser|search|routine|notify/.test(ep)) {
    return Boolean(
      prefs.alwaysAllowAll ||
        prefs.categories.application_control ||
        prefs.categories.browser_control
    );
  }
  return false;
}

