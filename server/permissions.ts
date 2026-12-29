import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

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

const DEFAULT_PERMISSIONS: PermissionEntry[] = [
  {
    key: "microphone",
    label: "Microphone",
    description:
      "Required for Hindi, English, and Japanese voice commands and hands-free Voice Orb HUD conversations.",
    officialMechanism: "Browser Web Speech & MediaDevices getUserMedia API",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "camera",
    label: "Camera",
    description:
      "Required when you ask MAYRA to inspect documents, objects, or faces through your webcam.",
    officialMechanism: "Browser MediaDevices getUserMedia video API",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "contacts",
    label: "Contacts",
    description:
      "Required to look up saved names/numbers (and trusted status) before opening or sending WhatsApp messages.",
    officialMechanism: "MAYRA Saved Contacts Directory & Confirmation Guard",
    status: "granted",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "screen_capture",
    label: "Screen Capture",
    description:
      "Required so MAYRA Screen Vision can take screenshots, read on-screen text with OCR, and locate UI buttons.",
    officialMechanism: "Browser getDisplayMedia API / OS screenshot utility (scrot/import)",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "accessibility",
    label: "Accessibility (Keyboard & Mouse)",
    description:
      "Required to type text, scroll pages, click screen coordinates, switch windows, and automate desktop UI.",
    officialMechanism: "Linux X11/Wayland Accessibility (xdotool / wmctrl) / OS UI Automation",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "browser_control",
    label: "Browser Control",
    description:
      "Required to open websites, read webpage contents, summarize search results, and control YouTube playback.",
    officialMechanism: "Server HTTP Reader + YouTube IFrame API + Desktop xdg-open",
    status: "granted",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "file_access",
    label: "File Access",
    description:
      "Required to list folders, read documents, or save written emails/notes inside your approved workspace or home folders.",
    officialMechanism: "Scoped OS Filesystem APIs with directory confinement",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "application_control",
    label: "Application & System Control",
    description:
      "Required to launch or close installed apps (Chrome, VS Code, Terminal), adjust system volume, and control media.",
    officialMechanism: "OS Process Launcher + PulseAudio/ALSA + MPRIS playerctl",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "notifications",
    label: "Notifications",
    description:
      "Required to alert you when multi-step tasks finish, reminders fire, or WhatsApp confirmations are waiting.",
    officialMechanism: "Browser Notification API & OS notify-send",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
];

const DATA_DIR = path.resolve(process.cwd(), "data");
const PERMS_FILE = path.join(DATA_DIR, "permissions.json");

export class PermissionManager {
  private entries: Map<PermissionKey, PermissionEntry> = new Map();

  constructor() {
    this.load();
  }

  private load() {
    for (const def of DEFAULT_PERMISSIONS) {
      this.entries.set(def.key, { ...def });
    }
    try {
      if (fs.existsSync(PERMS_FILE)) {
        const raw = JSON.parse(fs.readFileSync(PERMS_FILE, "utf-8"));
        if (Array.isArray(raw)) {
          for (const item of raw) {
            if (item?.key && this.entries.has(item.key)) {
              const existing = this.entries.get(item.key)!;
              if (item.status === "granted" || item.status === "denied" || item.status === "prompt") {
                this.entries.set(item.key, {
                  ...existing,
                  status: item.status,
                  updatedAt: item.updatedAt || existing.updatedAt,
                });
              }
            }
          }
        }
      }
    } catch {
      // Keep defaults if file cannot be parsed
    }
  }

  private save() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(PERMS_FILE, JSON.stringify(this.list(), null, 2), "utf-8");
    } catch {
      // Non-fatal in read-only runtimes
    }
  }

  list(): PermissionEntry[] {
    return DEFAULT_PERMISSIONS.map((d) => this.entries.get(d.key) || d);
  }

  get(key: PermissionKey): PermissionEntry | undefined {
    return this.entries.get(key);
  }

  isGranted(key: PermissionKey): boolean {
    return this.entries.get(key)?.status === "granted";
  }

  setStatus(key: PermissionKey, status: PermissionStatus): PermissionEntry | null {
    const existing = this.entries.get(key);
    if (!existing) return null;
    const updated: PermissionEntry = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.entries.set(key, updated);
    this.save();
    return updated;
  }

  check(key: PermissionKey): { allowed: boolean; entry: PermissionEntry; reason?: string } {
    const entry = this.entries.get(key) || DEFAULT_PERMISSIONS.find((d) => d.key === key)!;
    if (entry.status === "granted") {
      return { allowed: true, entry };
    }
    return {
      allowed: false,
      entry,
      reason:
        entry.status === "denied"
          ? `${entry.label} permission was explicitly denied. Re-enable it in Integrations -> Permission Manager if needed.`
          : `${entry.label} permission has not been granted yet. Please approve it in Integrations -> Permission Manager (${entry.description}).`,
    };
  }
}

async function hasBinary(bin: string): Promise<boolean> {
  const cmd = process.platform === "win32" ? "where" : "which";
  try {
    await execFileAsync(cmd, [bin], { timeout: 1500 });
    return true;
  } catch {
    return false;
  }
}

export async function detectOsCapabilities(): Promise<OsCapabilities> {
  const hasGuiDisplay =
    process.platform === "win32" ||
    process.platform === "darwin" ||
    Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY);

  const bins = [
    "xdg-open",
    "xdotool",
    "wmctrl",
    "wpctl",
    "pactl",
    "amixer",
    "playerctl",
    "scrot",
    "import",
    "tesseract",
    "notify-send",
    "google-chrome",
    "chromium",
    "firefox",
    "code",
  ];

  const results = await Promise.all(bins.map(async (b) => [b, await hasBinary(b)] as const));
  return {
    platform: process.platform,
    hasGuiDisplay,
    tools: Object.fromEntries(results),
  };
}

export interface PermissionChecker {
  list(): PermissionEntry[];
  get(key: PermissionKey): PermissionEntry | undefined;
  check(key: PermissionKey): { allowed: boolean; entry: PermissionEntry; reason?: string };
}

export function buildPermissionCheckerFromList(entries: PermissionEntry[]): PermissionChecker {
  const map = new Map<PermissionKey, PermissionEntry>();
  for (const def of DEFAULT_PERMISSIONS) {
    map.set(def.key, { ...def });
  }
  for (const item of entries) {
    if (item?.key && map.has(item.key)) {
      map.set(item.key, { ...item });
    }
  }
  return {
    list: () => DEFAULT_PERMISSIONS.map((d) => map.get(d.key) || d),
    get: (key) => map.get(key),
    check: (key) => {
      const entry = map.get(key) || DEFAULT_PERMISSIONS.find((d) => d.key === key)!;
      if (entry.status === "granted") {
        return { allowed: true, entry };
      }
      return {
        allowed: false,
        entry,
        reason:
          entry.status === "denied"
            ? `${entry.label} permission was explicitly denied. Re-enable it in Settings -> Permissions if needed.`
            : `${entry.label} permission has not been granted yet. Please approve it in Settings -> Permissions (${entry.description}).`,
      };
    },
  };
}

export async function resolveUserPermissionChecker(
  userId?: number | null
): Promise<PermissionChecker> {
  if (!userId) {
    return permissionManager;
  }
  try {
    const [{ db }, { userSettings }, { eq }] = await Promise.all([
      import("../src/db/index.ts"),
      import("../src/db/schema.ts"),
      import("drizzle-orm"),
    ]);
    const rows = await db
      .select({ permissionsJson: userSettings.permissionsJson })
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    const saved = rows[0]?.permissionsJson;
    if (Array.isArray(saved) && saved.length > 0) {
      const merged = DEFAULT_PERMISSIONS.map((def) => {
        const hit = saved.find((p) => String(p?.key) === def.key);
        const st = hit?.status;
        if (st === "granted" || st === "denied" || st === "prompt") {
          return {
            ...def,
            status: st as PermissionStatus,
            updatedAt: String(hit?.updatedAt || def.updatedAt),
          };
        }
        return { ...def };
      });
      return buildPermissionCheckerFromList(merged);
    }
  } catch {
    // Fallback cleanly to default isolated checklist when DB unavailable
  }
  return buildPermissionCheckerFromList(DEFAULT_PERMISSIONS.map((d) => ({ ...d })));
}

export const permissionManager = new PermissionManager();
