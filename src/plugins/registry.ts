import { FunctionDeclaration, Type } from "@google/genai";
import { desktopBridge, getDesktopHelperSnapshot } from "../lib/desktopBridge";
import { isDesktopToolName } from "../lib/desktopTools";
import { isCapacitorAndroid } from "../lib/mobileRuntime";
import { isHardDestructiveTool, shouldBypassToolConfirm } from "../lib/permissionPrefs";
import {
  connectGoogleService,
  disconnectAllGoogleServices,
  getWorkspaceAccessTokenSync,
  hasServiceScopes,
  isWorkspaceEmergencyStopped,
} from "../lib/workspaceAuth";
import { compileCustomPluginManifest } from "./customLoader";
import { calendarPlugin } from "./manifests/calendarPlugin";
import { chatPlugin } from "./manifests/chatPlugin";
import { classroomPlugin } from "./manifests/classroomPlugin";
import { cloudSqlPlugin } from "./manifests/cloudSqlPlugin";
import { contactsPlugin } from "./manifests/contactsPlugin";
import { desktopPlugin } from "./manifests/desktopPlugin";
import { docsPlugin } from "./manifests/docsPlugin";
import { drivePlugin } from "./manifests/drivePlugin";
import { formsPlugin } from "./manifests/formsPlugin";
import { gmailPlugin } from "./manifests/gmailPlugin";
import { mapsPlugin } from "./manifests/mapsPlugin";
import { meetPlugin } from "./manifests/meetPlugin";
import { memoryPlugin } from "./manifests/memoryPlugin";
import { sheetsPlugin } from "./manifests/sheetsPlugin";
import { slidesPlugin } from "./manifests/slidesPlugin";
import { tasksPlugin } from "./manifests/tasksPlugin";
import { converterPlugin, weatherPlugin } from "./manifests/utilityPlugins";
import { voicePlugin } from "./manifests/voicePlugin";
import {
  addPluginActivity,
  approveCustomDomain,
  getPluginSettings,
  getPluginStoreState,
  getToolPermission,
  hasToolFirstConfirmation,
  isCustomDomainApproved,
  isPluginEnabled,
  markToolFirstConfirmed,
  requestPluginConfirm,
  setPluginEnabled,
} from "./store";
import {
  PluginManifest,
  PluginStatus,
  PluginToolDef,
  PluginToolExecutionOutcome,
  SerializedAiToolDeclaration,
  mapParamTypeToGenAi,
} from "./types";

export const BUILTIN_PLUGINS: PluginManifest[] = [
  gmailPlugin,
  calendarPlugin,
  drivePlugin,
  docsPlugin,
  sheetsPlugin,
  slidesPlugin,
  tasksPlugin,
  contactsPlugin,
  meetPlugin,
  formsPlugin,
  classroomPlugin,
  chatPlugin,
  cloudSqlPlugin,
  mapsPlugin,
  desktopPlugin,
  voicePlugin,
  memoryPlugin,
  weatherPlugin,
  converterPlugin,
];

export function getAllPlugins(): PluginManifest[] {
  const state = getPluginStoreState();
  const custom = state.customPlugins.map(compileCustomPluginManifest);
  return [...BUILTIN_PLUGINS, ...custom];
}

export function getPluginById(pluginId: string): PluginManifest | undefined {
  return getAllPlugins().find((p) => p.id === pluginId);
}

export function getPluginStatus(plugin: PluginManifest): {
  status: PluginStatus;
  reason?: string;
} {
  const enabled = isPluginEnabled(plugin.id, plugin.defaultEnabled ?? true);
  if (!enabled) {
    return { status: "disabled", reason: "Disabled by user" };
  }
  if (isWorkspaceEmergencyStopped()) {
    return { status: "error", reason: "Paused by Emergency Stop" };
  }
  if (plugin.googleServiceId) {
    const token = getWorkspaceAccessTokenSync();
    if (!token) {
      return { status: "not_connected", reason: "Google account not connected" };
    }
    if (!hasServiceScopes(plugin.googleServiceId)) {
      return {
        status: "not_connected",
        reason: `Grant ${plugin.name} OAuth permission`,
      };
    }
    return { status: "connected" };
  }
  if (plugin.id === "desktop") {
    if (isCapacitorAndroid()) {
      return { status: "disabled", reason: "Available on desktop browser" };
    }
    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") return { status: "connected" };
    if (snap.status === "unauthorized") {
      return { status: "error", reason: "Desktop helper token invalid" };
    }
    if (snap.status === "stopped") {
      return { status: "error", reason: "Desktop bridge stopped" };
    }
    return { status: "not_connected", reason: "Desktop helper offline on 127.0.0.1:8765" };
  }
  // Custom plugin without Google/Desktop dependency is ready when enabled
  return { status: "connected" };
}

export async function connectPlugin(plugin: PluginManifest): Promise<{
  ok: boolean;
  error?: string;
}> {
  setPluginEnabled(plugin.id, true);
  if (plugin.googleServiceId) {
    try {
      await connectGoogleService(plugin.googleServiceId);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : `Could not connect ${plugin.name}`,
      };
    }
  }
  if (plugin.id === "desktop") {
    const snap = await desktopBridge.checkHealth();
    if (snap.status === "connected") return { ok: true };
    return {
      ok: false,
      error:
        snap.lastError ||
        "Kali Desktop Helper is offline on 127.0.0.1:8765. Start it with ./desktop-helper/install.sh and save your token.",
    };
  }
  if (plugin.id === "cloudsql") {
    try {
      const r = await fetch("/api/plugins/cloudsql/overview", { credentials: "include" });
      if (!r.ok) return { ok: false, error: `Cloud SQL returned HTTP ${r.status}` };
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Could not reach Cloud SQL API",
      };
    }
  }
  return { ok: true };
}

export function disconnectPlugin(plugin: PluginManifest): void {
  if (plugin.googleServiceId) {
    disconnectAllGoogleServices();
    return;
  }
  if (plugin.id === "desktop") {
    desktopBridge.emergencyStop();
    return;
  }
  setPluginEnabled(plugin.id, false);
}

export function isPluginToolPermitted(
  plugin: PluginManifest,
  tool: PluginToolDef
): boolean {
  if (!isPluginEnabled(plugin.id, plugin.defaultEnabled ?? true)) {
    return false;
  }
  if (plugin.id === "desktop" && isCapacitorAndroid()) {
    return false;
  }
  const perm = getToolPermission(plugin.id, tool.name, tool.riskTier);
  return perm !== "disabled";
}

export function getExposedPluginTools(opts?: {
  forcedPluginId?: string;
  onlyNonDesktop?: boolean;
}): Array<{ plugin: PluginManifest; tool: PluginToolDef }> {
  const plugins = getAllPlugins();
  const list: Array<{ plugin: PluginManifest; tool: PluginToolDef }> = [];
  for (const plugin of plugins) {
    if (opts?.forcedPluginId && plugin.id !== opts.forcedPluginId) continue;
    if (!isPluginEnabled(plugin.id, plugin.defaultEnabled ?? true)) continue;
    // When user has NOT explicitly @mentioned an unconnected Google service,
    // only expose Google tools if that service is actually connected (reduces hallucinated failures)
    if (!opts?.forcedPluginId && plugin.googleServiceId && !hasServiceScopes(plugin.googleServiceId)) {
      continue;
    }
    if (plugin.id === "desktop" && isCapacitorAndroid()) continue;
    for (const tool of plugin.tools) {
      if (opts?.onlyNonDesktop && isDesktopToolName(tool.name)) continue;
      if (!isPluginToolPermitted(plugin, tool)) continue;
      list.push({ plugin, tool });
    }
  }
  return list;
}

export function getSerializedPluginAiTools(opts?: {
  forcedPluginId?: string;
  onlyNonDesktop?: boolean;
}): SerializedAiToolDeclaration[] {
  return getExposedPluginTools(opts).map(({ tool }) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }));
}

export function getGeminiPluginFunctionDeclarations(opts?: {
  forcedPluginId?: string;
  onlyNonDesktop?: boolean;
}): FunctionDeclaration[] {
  return getExposedPluginTools(opts).map(({ tool }) => {
    const rawProps = tool.parameters?.properties || {};
    const properties = Object.fromEntries(
      Object.entries(rawProps).map(([k, v]) => [
        k,
        {
          type: mapParamTypeToGenAi(v.type),
          description: v.description || "",
        },
      ])
    );
    const validRequired = (tool.parameters?.required || []).filter((k) =>
      Object.prototype.hasOwnProperty.call(properties, k)
    );
    return {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: Type.OBJECT,
        properties,
        ...(validRequired.length > 0 ? { required: validRequired } : {}),
      },
    };
  });
}

export function getGroqPluginToolDefinitions(opts?: {
  forcedPluginId?: string;
  onlyNonDesktop?: boolean;
}) {
  return getExposedPluginTools(opts).map(({ tool }) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: "object",
        properties: Object.fromEntries(
          Object.entries(tool.parameters.properties || {}).map(([k, v]) => [
            k,
            {
              type: v.type,
              description: v.description,
            },
          ])
        ),
        required: tool.parameters.required || [],
      },
    },
  }));
}

export function getEnabledDesktopToolNames(): string[] {
  const desktop = getPluginById("desktop");
  if (!desktop || !isPluginEnabled("desktop", true) || isCapacitorAndroid()) {
    return [];
  }
  return desktop.tools
    .filter((t) => isPluginToolPermitted(desktop, t))
    .map((t) => t.name);
}

export function findPluginAndTool(toolName: string): {
  plugin: PluginManifest;
  tool: PluginToolDef;
} | null {
  for (const plugin of getAllPlugins()) {
    const hit = plugin.tools.find((t) => t.name === toolName);
    if (hit) return { plugin, tool: hit };
  }
  return null;
}

export function isClientPluginToolName(toolName: string): boolean {
  if (isDesktopToolName(toolName)) return true;
  return Boolean(findPluginAndTool(toolName));
}

export function parsePluginMention(rawPrompt: string): {
  forcedPluginId?: string;
  cleanedPrompt: string;
  matchedPlugin?: PluginManifest;
} {
  const trimmed = rawPrompt.trim();
  const match = trimmed.match(/^@([a-z0-9_-]+)(?:\s+([\s\S]*))?$/i);
  if (!match) {
    return { cleanedPrompt: rawPrompt };
  }
  const tag = match[1].toLowerCase();
  const plugins = getAllPlugins();
  const found =
    plugins.find((p) => p.id.toLowerCase() === tag) ||
    plugins.find((p) => p.name.toLowerCase().replace(/\s+/g, "") === tag) ||
    plugins.find((p) => p.id.toLowerCase().replace(/^custom_/, "") === tag);
  if (!found) {
    return { cleanedPrompt: rawPrompt };
  }
  const rest = (match[2] || "").trim() || `Help me use the ${found.name} plugin.`;
  return {
    forcedPluginId: found.id,
    cleanedPrompt: rest,
    matchedPlugin: found,
  };
}

export async function executePluginToolCall(
  toolName: string,
  args: Record<string, unknown>,
  execMeta?: { toolCallId?: string }
): Promise<PluginToolExecutionOutcome> {
  const found = findPluginAndTool(toolName);
  if (!found) {
    return {
      toolResponse: { ok: false, error: `Unknown plugin tool: ${toolName}` },
    };
  }
  const { plugin, tool } = found;

  if (!isPluginEnabled(plugin.id, plugin.defaultEnabled ?? true)) {
    addPluginActivity(
      {
        pluginId: plugin.id,
        pluginName: plugin.name,
        toolName: tool.name,
        summary: "Blocked: plugin is disabled",
        status: "denied",
      },
      plugin.pageId
    );
    return {
      toolResponse: {
        ok: false,
        disabled: true,
        error: `Plugin "${plugin.name}" is disabled. Enable it on the Plugins page to run ${tool.name}.`,
      },
    };
  }

  if (isWorkspaceEmergencyStopped()) {
    addPluginActivity(
      {
        pluginId: plugin.id,
        pluginName: plugin.name,
        toolName: tool.name,
        summary: "Blocked by global Emergency Stop",
        status: "denied",
      },
      plugin.pageId
    );
    return {
      toolResponse: {
        ok: false,
        stopped: true,
        error: "Emergency Stop is active. Resume plugins/bridge before executing tools.",
      },
    };
  }

  const perm = getToolPermission(plugin.id, tool.name, tool.riskTier);
  if (perm === "disabled") {
    addPluginActivity(
      {
        pluginId: plugin.id,
        pluginName: plugin.name,
        toolName: tool.name,
        summary: "Blocked: tool disabled in plugin settings",
        status: "denied",
      },
      plugin.pageId
    );
    return {
      toolResponse: {
        ok: false,
        disabled: true,
        error: `Tool "${tool.name}" is disabled in ${plugin.name} Settings -> Tool Permissions.`,
      },
    };
  }

  const bypassedByAlwaysAllow =
    !isHardDestructiveTool(tool.name) && shouldBypassToolConfirm(tool.name, plugin.id);

  // Safety rule: truly destructive tools ALWAYS confirm on first execution;
  // safe click/scroll/type/open tools honor the user's Always Allow preference.
  const needsFirstConfirm =
    !bypassedByAlwaysAllow &&
    tool.riskTier === "confirm-required" &&
    !hasToolFirstConfirmation(plugin.id, tool.name);

  if (!bypassedByAlwaysAllow && (perm === "ask" || needsFirstConfirm)) {
    const preview = tool.previewBuilder
      ? tool.previewBuilder(args)
      : {
          title: `Allow ${plugin.name} -> ${tool.name}?`,
          description: tool.description,
          payloadPreview: JSON.stringify(args || {}, null, 2),
          destructive: tool.riskTier === "confirm-required",
        };
    const approved = await requestPluginConfirm({
      id: `pconf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pluginId: plugin.id,
      pluginName: plugin.name,
      toolName: tool.name,
      riskTier: tool.riskTier,
      isFirstTimeUnlock: perm === "always_allow" && needsFirstConfirm,
      title: preview.title,
      description: preview.description,
      payloadPreview: preview.payloadPreview,
      destructive: preview.destructive,
    });
    if (!approved) {
      addPluginActivity(
        {
          pluginId: plugin.id,
          pluginName: plugin.name,
          toolName: tool.name,
          summary: "Cancelled by user at confirmation prompt",
          status: "denied",
        },
        plugin.pageId
      );
      return {
        toolResponse: {
          ok: false,
          cancelled: true,
          error: `User declined confirmation for ${tool.name}.`,
        },
      };
    }
    if (tool.riskTier === "confirm-required") {
      markToolFirstConfirmed(plugin.id, tool.name);
    }
  }

  const settings = getPluginSettings(plugin);
  try {
    const outcome = await tool.execute(args || {}, {
      pluginId: plugin.id,
      settings,
      toolCallId: execMeta?.toolCallId,
      requestDomainApproval: async (domain, purpose) => {
        if (isCustomDomainApproved(plugin.id, domain)) return true;
        const ok = await requestPluginConfirm({
          id: `dom-${Date.now()}`,
          pluginId: plugin.id,
          pluginName: plugin.name,
          toolName: tool.name,
          riskTier: "confirm-required",
          title: `Approve Domain "${domain}"?`,
          description: purpose,
          payloadPreview: `Custom plugin "${plugin.name}" requests HTTPS access to:\n${domain}\n\nNote: Your Google & Desktop tokens remain strictly inaccessible to this plugin.`,
        });
        if (ok) approveCustomDomain(plugin.id, domain);
        return ok;
      },
    });

    const isOk = outcome.toolResponse?.ok !== false;
    addPluginActivity(
      {
        pluginId: plugin.id,
        pluginName: plugin.name,
        toolName: tool.name,
        summary:
          outcome.summary ||
          (isOk
            ? `Executed ${tool.name}`
            : String(outcome.toolResponse?.error || "Tool returned error")),
        status: isOk ? "ok" : "error",
        undoAuditId: outcome.undoAuditId,
      },
      plugin.pageId
    );
    return outcome;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addPluginActivity(
      {
        pluginId: plugin.id,
        pluginName: plugin.name,
        toolName: tool.name,
        summary: msg,
        status: "error",
      },
      plugin.pageId
    );
    return {
      toolResponse: { ok: false, error: msg },
    };
  }
}
