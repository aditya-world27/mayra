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
  { key: "accessibility", label: "AI Cursor & Virtual Keyboard", desc: "Move cursor, highlight UI, type text" },
  { key: "microphone", label: "Microphone & Voice", desc: "Listen hands-free & Live voice calls" },
  { key: "camera", label: "Phone Webcam & Vision", desc: "See objects & screens via connected camera" },
  { key: "screen_capture", label: "Screen Share & OCR", desc: "Inspect active window & read visible text" },
  { key: "application_control", label: "Desktop App Actions", desc: "Launch apps, control media & volume" },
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
  updatedAt: new Date().toISOString(),
};

export function loadPermissionPrefs(): PermissionPrefsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERMISSION_PREFS;
    const parsed = JSON.parse(raw) as Partial<PermissionPrefsState>;
    return {
      alwaysAllowAll: typeof parsed.alwaysAllowAll === "boolean" ? parsed.alwaysAllowAll : DEFAULT_PERMISSION_PREFS.alwaysAllowAll,
      categories: {
        ...DEFAULT_PERMISSION_PREFS.categories,
        ...(parsed.categories || {}),
      },
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return DEFAULT_PERMISSION_PREFS;
  }
}

export function savePermissionPrefs(next: PermissionPrefsState): void {
  const payload: PermissionPrefsState = {
    ...next,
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
    updatedAt: new Date().toISOString(),
  };
  savePermissionPrefs(next);
  return next;
}

export function isCategoryAlwaysAllowed(category: AlwaysAllowCategory): boolean {
  const prefs = loadPermissionPrefs();
  return Boolean(prefs.alwaysAllowAll || prefs.categories[category]);
}
