import { FunctionDeclaration } from "@google/genai";
import { DESKTOP_TOOL_DECLARATIONS } from "./desktopTools";

export type ToolPermissionTier = 0 | 1 | 2;

export interface ToolContract {
  name: string;
  purpose: string;
  category: "desktop" | "browser" | "files" | "screen" | "clipboard" | "system" | "media" | "messaging";
  permission: "read_only" | "desktop_control" | "browser_control" | "clipboard" | "filesystem_write" | "shell" | "power" | "messaging";
  tier: ToolPermissionTier;
  endpoint?: string;
  timeoutMs: number;
  requiresConfirmation: boolean;
  verificationMethod: string;
  inputSchema: FunctionDeclaration["parameters"];
}

interface ToolContractMeta {
  category: ToolContract["category"];
  permission: ToolContract["permission"];
  tier: ToolPermissionTier;
  endpoint?: string;
  timeoutMs: number;
  requiresConfirmation: boolean;
  verificationMethod: string;
}

const DESKTOP_TOOL_META: Record<string, ToolContractMeta> = {
  desktop_open_app: {
    category: "desktop",
    permission: "desktop_control",
    tier: 1,
    endpoint: "/open_app",
    timeoutMs: 8000,
    requiresConfirmation: false,
    verificationMethod: "Verifies binary resolved via PATH/.desktop entry and detached PID returned.",
  },
  desktop_search_apps: {
    category: "desktop",
    permission: "read_only",
    tier: 0,
    endpoint: "/search_apps",
    timeoutMs: 6000,
    requiresConfirmation: false,
    verificationMethod: "Returns matched installed application entries with count.",
  },
  desktop_check_app: {
    category: "desktop",
    permission: "read_only",
    tier: 0,
    endpoint: "/check_app",
    timeoutMs: 5000,
    requiresConfirmation: false,
    verificationMethod: "Checks executable presence and reports exact path or missing status.",
  },
  desktop_open_path: {
    category: "files",
    permission: "desktop_control",
    tier: 1,
    endpoint: "/open_path",
    timeoutMs: 6000,
    requiresConfirmation: false,
    verificationMethod: "Validates path confinement inside home dir and checks xdg-open launch PID.",
  },
  desktop_list_dir: {
    category: "files",
    permission: "read_only",
    tier: 0,
    endpoint: "/list_dir",
    timeoutMs: 6000,
    requiresConfirmation: false,
    verificationMethod: "Returns actual directory entries within home boundary.",
  },
  desktop_read_file: {
    category: "files",
    permission: "read_only",
    tier: 0,
    endpoint: "/read_file",
    timeoutMs: 6000,
    requiresConfirmation: false,
    verificationMethod: "Confirms file exists and returns bounded UTF-8 text content.",
  },
  desktop_find_files: {
    category: "files",
    permission: "read_only",
    tier: 0,
    endpoint: "/find_files",
    timeoutMs: 12000,
    requiresConfirmation: false,
    verificationMethod: "Returns matched file paths and total count within allowed root.",
  },
  desktop_move_path: {
    category: "files",
    permission: "filesystem_write",
    tier: 2,
    endpoint: "/move_path",
    timeoutMs: 8000,
    requiresConfirmation: true,
    verificationMethod: "Verifies source moved to destination and records undo spec in audit log.",
  },
  desktop_delete_path: {
    category: "files",
    permission: "filesystem_write",
    tier: 2,
    endpoint: "/delete_path",
    timeoutMs: 8000,
    requiresConfirmation: true,
    verificationMethod: "Moves to ~/.local/share/mayra/trash (never permanent rm) with undo spec.",
  },
  desktop_write_file: {
    category: "files",
    permission: "filesystem_write",
    tier: 2,
    endpoint: "/write_file",
    timeoutMs: 8000,
    requiresConfirmation: true,
    verificationMethod: "Writes file inside home dir, backs up overwritten file, logs audit entry.",
  },
  desktop_organize_dir: {
    category: "files",
    permission: "filesystem_write",
    tier: 2,
    endpoint: "/organize_dir",
    timeoutMs: 15000,
    requiresConfirmation: true,
    verificationMethod: "dry_run=true returns preview only (Tier 0); live run logs undoable moves.",
  },
  desktop_web_search: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/web_search",
    timeoutMs: 16000,
    requiresConfirmation: false,
    verificationMethod: "Reports direct_play and verified_playback (<video> advancing) truthfully.",
  },
  desktop_open_url: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/open_url",
    timeoutMs: 12000,
    requiresConfirmation: false,
    verificationMethod: "Validates http/https URL scheme and returns opened URL/title or PID.",
  },
  desktop_screen_read: {
    category: "screen",
    permission: "read_only",
    tier: 0,
    endpoint: "/screen_read",
    timeoutMs: 15000,
    requiresConfirmation: false,
    verificationMethod: "Captures screenshot and returns extracted OCR text + image metadata.",
  },
  desktop_screen_context: {
    category: "screen",
    permission: "read_only",
    tier: 0,
    endpoint: "/screen_context",
    timeoutMs: 15000,
    requiresConfirmation: false,
    verificationMethod: "Requires Screen Context Mode enabled; returns active window title, OCR, image.",
  },
  desktop_screen_region: {
    category: "screen",
    permission: "read_only",
    tier: 0,
    endpoint: "/screen_region",
    timeoutMs: 25000,
    requiresConfirmation: false,
    verificationMethod: "Captures user-selected rectangle geometry with OCR text and image.",
  },
  desktop_clipboard_read: {
    category: "clipboard",
    permission: "clipboard",
    tier: 0,
    endpoint: "/clipboard/read",
    timeoutMs: 4000,
    requiresConfirmation: false,
    verificationMethod: "Checks secret-redaction filter before returning clipboard text.",
  },
  desktop_clipboard_write: {
    category: "clipboard",
    permission: "clipboard",
    tier: 2,
    endpoint: "/clipboard/write",
    timeoutMs: 4000,
    requiresConfirmation: true,
    verificationMethod: "Confirms text written to OS clipboard utility.",
  },
  desktop_clipboard_history: {
    category: "clipboard",
    permission: "clipboard",
    tier: 0,
    endpoint: "/clipboard/history",
    timeoutMs: 4000,
    requiresConfirmation: false,
    verificationMethod: "Returns non-secret local clipboard history list or cleared count.",
  },
  desktop_type_text: {
    category: "desktop",
    permission: "desktop_control",
    tier: 2,
    endpoint: "/type_text",
    timeoutMs: 8000,
    requiresConfirmation: true,
    verificationMethod: "Confirms xdotool/input injection exited 0 with character count.",
  },
  desktop_press_key: {
    category: "desktop",
    permission: "desktop_control",
    tier: 2,
    endpoint: "/press_key",
    timeoutMs: 6000,
    requiresConfirmation: true,
    verificationMethod: "Confirms key combination dispatched cleanly.",
  },
  desktop_click: {
    category: "desktop",
    permission: "desktop_control",
    tier: 2,
    endpoint: "/mouse_click",
    timeoutMs: 12000,
    requiresConfirmation: true,
    verificationMethod: "Verifies target coordinates or visual match before clicking.",
  },
  desktop_browser_task: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 30000,
    requiresConfirmation: false,
    verificationMethod: "Validates Playwright DOM action/URL/video state; refuses fake success on fallback.",
  },
  browser_open: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 25000,
    requiresConfirmation: false,
    verificationMethod: "Confirms Playwright persistent context navigated to the target URL.",
  },
  browser_click: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 15000,
    requiresConfirmation: false,
    verificationMethod: "7-layer DOM/accessibility locator checks visibility & enabled state; sensitive actions require confirmation.",
  },
  browser_type: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 15000,
    requiresConfirmation: false,
    verificationMethod: "Blocks sensitive credential fields; verifies value read-back after fill.",
  },
  browser_press: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 10000,
    requiresConfirmation: false,
    verificationMethod: "Dispatches native Playwright keyboard.press event.",
  },
  browser_scroll: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 10000,
    requiresConfirmation: false,
    verificationMethod: "Reports scroll_y_after and scroll_changed flag.",
  },
  browser_extract_text: {
    category: "browser",
    permission: "read_only",
    tier: 0,
    endpoint: "/browser_task",
    timeoutMs: 15000,
    requiresConfirmation: false,
    verificationMethod: "Returns extracted text wrapped as untrusted web data.",
  },
  browser_get_page_info: {
    category: "browser",
    permission: "read_only",
    tier: 0,
    endpoint: "/browser_task",
    timeoutMs: 10000,
    requiresConfirmation: false,
    verificationMethod: "Returns URL, title, readyState, tab count, and DOM counts without cookies/tokens.",
  },
  browser_get_accessibility_tree: {
    category: "browser",
    permission: "read_only",
    tier: 0,
    endpoint: "/browser_task",
    timeoutMs: 12000,
    requiresConfirmation: false,
    verificationMethod: "Returns Playwright accessibility snapshot or structured ARIA DOM tree.",
  },
  browser_get_tabs: {
    category: "browser",
    permission: "read_only",
    tier: 0,
    endpoint: "/browser_task",
    timeoutMs: 8000,
    requiresConfirmation: false,
    verificationMethod: "Lists open tabs with index, URL, and title.",
  },
  browser_switch_tab: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 8000,
    requiresConfirmation: false,
    verificationMethod: "Brings selected tab to front and returns URL/title.",
  },
  browser_close_tab: {
    category: "browser",
    permission: "browser_control",
    tier: 1,
    endpoint: "/browser_task",
    timeoutMs: 8000,
    requiresConfirmation: false,
    verificationMethod: "Closes target tab and reports updated tab_count.",
  },
  browser_wait: {
    category: "browser",
    permission: "read_only",
    tier: 0,
    endpoint: "/browser_task",
    timeoutMs: 22000,
    requiresConfirmation: false,
    verificationMethod: "Intelligent condition wait (load state, url:, text:, or selector).",
  },
  browser_screenshot: {
    category: "browser",
    permission: "read_only",
    tier: 0,
    endpoint: "/browser_task",
    timeoutMs: 18000,
    requiresConfirmation: false,
    verificationMethod: "Fallback-only PNG capture logged separately from DOM actions.",
  },
  browser_execute_task: {
    category: "browser",
    permission: "browser_control",
    tier: 2,
    endpoint: "/browser_task",
    timeoutMs: 45000,
    requiresConfirmation: true,
    verificationMethod: "Runs deterministic multi_step DOM plan with checkpoints and confirmation gates.",
  },
  desktop_automation_routines: {
    category: "system",
    permission: "desktop_control",
    tier: 2,
    endpoint: "/automation/routines",
    timeoutMs: 45000,
    requiresConfirmation: true,
    verificationMethod: "Enforces per-step Tier confirmation and returns step_results.",
  },
  desktop_list_windows: {
    category: "desktop",
    permission: "read_only",
    tier: 0,
    endpoint: "/list_windows",
    timeoutMs: 5000,
    requiresConfirmation: false,
    verificationMethod: "Returns enumerated X11/OS windows with IDs and titles.",
  },
  desktop_focus_window: {
    category: "desktop",
    permission: "desktop_control",
    tier: 1,
    endpoint: "/focus_window",
    timeoutMs: 5000,
    requiresConfirmation: false,
    verificationMethod: "Confirms wmctrl/OS foreground activation exited 0.",
  },
  desktop_window_control: {
    category: "desktop",
    permission: "desktop_control",
    tier: 1,
    endpoint: "/window/control",
    timeoutMs: 6000,
    requiresConfirmation: false,
    verificationMethod: "Supports minimize/maximize/unmaximize/restore/focus/close; close requires confirmation.",
  },
  desktop_volume: {
    category: "media",
    permission: "desktop_control",
    tier: 1,
    endpoint: "/volume",
    timeoutMs: 5000,
    requiresConfirmation: false,
    verificationMethod: "Reports updated audio level/mute state from pactl/OS audio API.",
  },
  desktop_media: {
    category: "media",
    permission: "desktop_control",
    tier: 1,
    endpoint: "/media",
    timeoutMs: 5000,
    requiresConfirmation: false,
    verificationMethod: "Dispatches playerctl/media key command and returns status.",
  },
  desktop_notify: {
    category: "system",
    permission: "desktop_control",
    tier: 1,
    endpoint: "/notify",
    timeoutMs: 5000,
    requiresConfirmation: false,
    verificationMethod: "Confirms notify-send exited 0.",
  },
  desktop_run_shell: {
    category: "system",
    permission: "shell",
    tier: 2,
    endpoint: "/run_shell",
    timeoutMs: 32000,
    requiresConfirmation: true,
    verificationMethod: "Classifies risk (safe/confirm/blocked), returns real returncode, stdout, stderr.",
  },
  desktop_system_power: {
    category: "system",
    permission: "power",
    tier: 2,
    endpoint: "/system_power",
    timeoutMs: 6000,
    requiresConfirmation: true,
    verificationMethod: "Strictly requires explicit confirm=true before issuing restart/poweroff.",
  },
};

export const EXTRA_SERVER_TOOL_CONTRACTS: ToolContract[] = [
  {
    name: "send_whatsapp_message",
    purpose: "Prepare a WhatsApp message draft and enforce preview + confirmation for untrusted contacts.",
    category: "messaging",
    permission: "messaging",
    tier: 2,
    timeoutMs: 5000,
    requiresConfirmation: true,
    verificationMethod: "Returns needs_confirmation + confirm_whatsapp card unless recipient is trusted with phone.",
    inputSchema: undefined,
  },
  {
    name: "desktop_system_power",
    purpose: "Safely restart or power off the host desktop only after explicit confirm=true approval.",
    category: "system",
    permission: "power",
    tier: 2,
    endpoint: "/system_power",
    timeoutMs: 6000,
    requiresConfirmation: true,
    verificationMethod: "Strictly rejects requests without confirm: true.",
    inputSchema: undefined,
  },
];

export const TOOL_REGISTRY: ToolContract[] = [
  ...DESKTOP_TOOL_DECLARATIONS.filter((fn): fn is FunctionDeclaration & { name: string } =>
    typeof fn.name === "string" && fn.name.length > 0
  ).map((fn): ToolContract => {
    const fnName = fn.name;
    const meta = DESKTOP_TOOL_META[fnName] || {
      category: "system" as const,
      permission: "desktop_control" as const,
      tier: 2 as const,
      timeoutMs: 10000,
      requiresConfirmation: true,
      verificationMethod: "Verify ok: true and structured output before reporting completion.",
    };
    return {
      name: fnName,
      purpose: fn.description || fnName,
      category: meta.category,
      permission: meta.permission,
      tier: meta.tier,
      endpoint: meta.endpoint,
      timeoutMs: meta.timeoutMs,
      requiresConfirmation: meta.requiresConfirmation,
      verificationMethod: meta.verificationMethod,
      inputSchema: fn.parameters,
    };
  }),
  ...EXTRA_SERVER_TOOL_CONTRACTS.filter(
    (c) => !DESKTOP_TOOL_DECLARATIONS.some((d) => d.name === c.name)
  ),
];

const TOOL_CONTRACT_MAP = new Map<string, ToolContract>(
  TOOL_REGISTRY.map((c) => [c.name, c])
);

export function getToolContract(name: string): ToolContract | undefined {
  return TOOL_CONTRACT_MAP.get(name);
}

export function isConfirmationRequired(
  name: string,
  args?: Record<string, unknown>
): boolean {
  if (name === "desktop_organize_dir" && args?.dry_run === true) {
    return false;
  }
  if (name === "desktop_automation_routines" && (args?.action === "list" || !args?.action)) {
    return false;
  }
  if (name === "desktop_window_control") {
    return String(args?.action || "").toLowerCase() === "close" && args?.confirmed !== true;
  }
  if (name === "desktop_system_power") {
    return args?.confirm !== true;
  }
  if (name === "desktop_browser_task") {
    const act = String(args?.action || "").toLowerCase();
    return ["click_text", "click_element", "fill", "submit_form", "multi_step"].includes(act);
  }
  return getToolContract(name)?.requiresConfirmation ?? true;
}
