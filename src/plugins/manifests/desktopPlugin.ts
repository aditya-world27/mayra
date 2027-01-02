import { Type } from "@google/genai";
import { executeDesktopToolCall, getDesktopHelperConfig } from "../../lib/desktopBridge";
import { DESKTOP_TOOL_DECLARATIONS } from "../../lib/desktopTools";
import { PluginManifest, PluginRiskTier, PluginToolDef, PluginToolParamProperty } from "../types";

const DESKTOP_RISK_TIERS: Record<string, PluginRiskTier> = {
  desktop_list_dir: "read",
  desktop_read_file: "read",
  desktop_find_files: "read",
  desktop_search_apps: "read",
  desktop_check_app: "read",
  desktop_list_windows: "read",
  desktop_screen_read: "read",
  desktop_screen_context: "read",
  desktop_screen_region: "read",
  desktop_clipboard_read: "read",
  desktop_clipboard_history: "read",
  desktop_open_app: "reversible",
  desktop_open_path: "reversible",
  desktop_open_url: "reversible",
  desktop_web_search: "reversible",
  desktop_focus_window: "reversible",
  desktop_volume: "reversible",
  desktop_media: "reversible",
  desktop_notify: "reversible",
  desktop_move_path: "confirm-required",
  desktop_delete_path: "confirm-required",
  desktop_write_file: "confirm-required",
  desktop_organize_dir: "confirm-required",
  desktop_clipboard_write: "reversible",
  desktop_type_text: "reversible",
  desktop_press_key: "reversible",
  desktop_click: "reversible",
  desktop_scroll: "reversible",
  desktop_close_tab: "reversible",
  desktop_close_app: "confirm-required",
  desktop_browser_task: "reversible",
  browser_open: "reversible",
  browser_click: "reversible",
  browser_type: "reversible",
  browser_press: "reversible",
  browser_scroll: "reversible",
  browser_extract_text: "read",
  browser_get_page_info: "read",
  browser_get_accessibility_tree: "read",
  browser_get_tabs: "read",
  browser_switch_tab: "reversible",
  browser_close_tab: "reversible",
  browser_wait: "read",
  browser_screenshot: "read",
  browser_execute_task: "confirm-required",
  desktop_automation_routines: "reversible",
  desktop_run_shell: "confirm-required",
};

function convertType(t: unknown): PluginToolParamProperty["type"] {
  if (t === Type.NUMBER) return "number";
  if (t === Type.INTEGER) return "integer";
  if (t === Type.BOOLEAN) return "boolean";
  return "string";
}

const DESKTOP_TOOLS: PluginToolDef[] = DESKTOP_TOOL_DECLARATIONS.map((decl) => {
  const name = decl.name || "desktop_unknown";
  const riskTier: PluginRiskTier = DESKTOP_RISK_TIERS[name] || "confirm-required";
  const props: Record<string, PluginToolParamProperty> = {};
  for (const [k, v] of Object.entries(decl.parameters?.properties || {})) {
    props[k] = {
      type: convertType(v.type),
      description: String(v.description || ""),
    };
  }

  return {
    name,
    description: decl.description || "",
    riskTier,
    parameters: {
      type: "object",
      properties: props,
      required: decl.parameters?.required || [],
    },
    previewBuilder(args) {
      return {
        title: `Run ${name.replace(/^desktop_/, "").replace(/_/g, " ")}?`,
        description: `Execute "${name}" on your local Kali Linux desktop helper.`,
        payloadPreview: JSON.stringify(args || {}, null, 2),
        destructive: name === "desktop_delete_path" || name === "desktop_run_shell",
      };
    },
    async execute(args, ctx) {
      const out = await executeDesktopToolCall(name, args, {
        skipConfirm: true,
        toolCallId: ctx?.toolCallId,
      });
      const maybeAuditId =
        typeof out.toolResponse?.audit_id === "string" ? out.toolResponse.audit_id : undefined;
      return {
        toolResponse: out.toolResponse,
        action: out.action,
        screenshotBase64: out.screenshotBase64,
        screenshotMime: out.screenshotMime,
        summary: `${out.action.title}${out.action.subtitle ? ` · ${out.action.subtitle}` : ""}`,
        undoAuditId: maybeAuditId,
      };
    },
  };
});

export const desktopPlugin: PluginManifest = {
  id: "desktop",
  name: "Desktop Helper (Kali & Windows)",
  iconKey: "Terminal",
  category: "Desktop",
  description:
    "Control Kali Linux & Windows apps, files, browser tasks, click-anywhere, OCR screen vision, clipboard, typing, volume & media.",
  version: "3.1.0",
  isBuiltin: true,
  pageId: "linux",
  requiredScopes: ["local:127.0.0.1:8765"],
  permissionsSummary: [
    "Launch apps, read/list/find files in home dir & read OCR/screenshots on request",
    "Type keys, write/move/trash files, adjust volume/media, or run shell (confirm-gated)",
  ],
  dataDisclosure: {
    reads: "Local directory listings, text files (<=20k chars), window titles, clipboard & screenshots",
    writes: "Creates/moves/trashes files in home dir (trash is undoable), types/presses keys",
    sentToModel: "Command/tool JSON output, OCR text & explicitly requested screenshots",
  },
  settingsSchema: [
    {
      key: "helperUrl",
      label: "Desktop Helper URL",
      type: "text",
      defaultValue: getDesktopHelperConfig().baseUrl || "http://127.0.0.1:8765",
      description: "Local HTTP helper address (loopback 127.0.0.1:8765 recommended).",
    },
    {
      key: "allowedFolders",
      label: "Preferred workspace folders",
      type: "list",
      defaultValue: ["~", "~/Downloads", "~/Documents", "~/Desktop"],
    },
    {
      key: "confirmDestructive",
      label: "Always prompt before typing, shell, move, or trash actions",
      type: "toggle",
      defaultValue: true,
    },
    {
      key: "clapTriggerEnabled",
      label: "Clap wake trigger in helper",
      type: "toggle",
      defaultValue: true,
    },
    {
      key: "wakeWordEnabled",
      label: "Offline 'Hey MAYRA' wake word in helper",
      type: "toggle",
      defaultValue: true,
    },
  ],
  quickActions: [
    {
      id: "desk_windows",
      label: "List Windows",
      prompt: "@desktop List all currently open desktop windows on my Kali PC.",
    },
    {
      id: "desk_downloads",
      label: "Check Downloads",
      prompt: "@desktop List the files in ~/Downloads.",
    },
    {
      id: "desk_screen",
      label: "Read Screen",
      prompt: "@desktop Capture my screen and explain what is currently visible.",
    },
  ],
  tools: DESKTOP_TOOLS,
};
