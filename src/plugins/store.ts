import { useEffect, useState } from "react";
import { PageId } from "../types/mayra";
import { shouldBypassToolConfirm } from "../lib/permissionPrefs";
import {
  CustomPluginJsonSpec,
  PluginActivityEntry,
  PluginConfirmationRequest,
  PluginManifest,
  PluginsPersistedState,
  ToolPermissionMode,
} from "./types";

const STORAGE_KEY = "mayra_plugins_state_v1";

const DEFAULT_STATE: PluginsPersistedState = {
  enabledMap: {},
  settingsMap: {},
  toolPermissions: {},
  firstConfirmedTools: {},
  approvedCustomDomains: {},
  customPlugins: [],
  activityLogs: [],
};

function loadState(): PluginsPersistedState {
  if (typeof window === "undefined") return { ...DEFAULT_STATE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<PluginsPersistedState>;
    return {
      enabledMap: parsed.enabledMap && typeof parsed.enabledMap === "object" ? parsed.enabledMap : {},
      settingsMap: parsed.settingsMap && typeof parsed.settingsMap === "object" ? parsed.settingsMap : {},
      toolPermissions:
        parsed.toolPermissions && typeof parsed.toolPermissions === "object"
          ? parsed.toolPermissions
          : {},
      firstConfirmedTools:
        parsed.firstConfirmedTools && typeof parsed.firstConfirmedTools === "object"
          ? parsed.firstConfirmedTools
          : {},
      approvedCustomDomains:
        parsed.approvedCustomDomains && typeof parsed.approvedCustomDomains === "object"
          ? parsed.approvedCustomDomains
          : {},
      customPlugins: Array.isArray(parsed.customPlugins) ? parsed.customPlugins : [],
      activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs.slice(0, 200) : [],
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

let currentState: PluginsPersistedState = loadState();
const listeners = new Set<(state: PluginsPersistedState) => void>();

type PluginConfirmHandler = (req: PluginConfirmationRequest) => Promise<boolean>;
type SmartActivityBridge = (entry: {
  kind: "chat" | "file" | "command" | "automation" | "system";
  title: string;
  detail: string;
  status: "ok" | "error" | "restricted";
  targetPage?: PageId;
}) => void;

let confirmHandler: PluginConfirmHandler | null = null;
let smartActivityBridge: SmartActivityBridge | null = null;

function persistState(next: PluginsPersistedState) {
  currentState = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  for (const fn of listeners) {
    try {
      fn(currentState);
    } catch {
      // Ignore listener errors
    }
  }
}

export function subscribePluginStore(
  listener: (state: PluginsPersistedState) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPluginStoreState(): PluginsPersistedState {
  return currentState;
}

export function usePluginStore(): PluginsPersistedState {
  const [state, setState] = useState<PluginsPersistedState>(currentState);
  useEffect(() => {
    setState(currentState);
    return subscribePluginStore(setState);
  }, []);
  return state;
}

export function registerPluginConfirmHandler(handler: PluginConfirmHandler | null): void {
  confirmHandler = handler;
}

export async function requestPluginConfirm(req: PluginConfirmationRequest): Promise<boolean> {
  if (!confirmHandler) return false;
  return confirmHandler(req);
}

export function registerPluginSmartActivityBridge(fn: SmartActivityBridge | null): void {
  smartActivityBridge = fn;
}

export function isPluginEnabled(pluginId: string, defaultEnabled = true): boolean {
  if (pluginId in currentState.enabledMap) {
    return Boolean(currentState.enabledMap[pluginId]);
  }
  return defaultEnabled;
}

export function setPluginEnabled(pluginId: string, enabled: boolean): void {
  persistState({
    ...currentState,
    enabledMap: {
      ...currentState.enabledMap,
      [pluginId]: enabled,
    },
  });
}

export function disableAllPlugins(pluginIds: string[]): void {
  const nextEnabled: Record<string, boolean> = { ...currentState.enabledMap };
  for (const id of pluginIds) {
    nextEnabled[id] = false;
  }
  persistState({
    ...currentState,
    enabledMap: nextEnabled,
  });
}

export function getPluginSettings(
  plugin: Pick<PluginManifest, "id" | "settingsSchema">
): Record<string, unknown> {
  const saved = currentState.settingsMap[plugin.id] || {};
  const out: Record<string, unknown> = {};
  for (const field of plugin.settingsSchema) {
    out[field.key] =
      field.key in saved && saved[field.key] !== undefined ? saved[field.key] : field.defaultValue;
  }
  return out;
}

export function updatePluginSetting(pluginId: string, key: string, value: unknown): void {
  const prev = currentState.settingsMap[pluginId] || {};
  persistState({
    ...currentState,
    settingsMap: {
      ...currentState.settingsMap,
      [pluginId]: {
        ...prev,
        [key]: value,
      },
    },
  });
}

export function resetPluginSettings(plugin: Pick<PluginManifest, "id" | "settingsSchema">): void {
  const defaults: Record<string, unknown> = {};
  for (const field of plugin.settingsSchema) {
    defaults[field.key] = field.defaultValue;
  }
  const nextPermissions = { ...currentState.toolPermissions };
  delete nextPermissions[plugin.id];
  persistState({
    ...currentState,
    settingsMap: {
      ...currentState.settingsMap,
      [plugin.id]: defaults,
    },
    toolPermissions: nextPermissions,
  });
}

export function getDefaultToolPermission(riskTier: "read" | "reversible" | "confirm-required"): ToolPermissionMode {
  if (riskTier === "confirm-required") return "ask";
  return "always_allow";
}

export function getToolPermission(
  pluginId: string,
  toolName: string,
  riskTier: "read" | "reversible" | "confirm-required"
): ToolPermissionMode {
  const saved = currentState.toolPermissions[pluginId]?.[toolName];
  if (saved === "disabled") return "disabled";
  if (saved === "always_allow") return "always_allow";
  if (saved === "ask") {
    if (shouldBypassToolConfirm(toolName, pluginId)) return "always_allow";
    return "ask";
  }
  if (shouldBypassToolConfirm(toolName, pluginId)) {
    return "always_allow";
  }
  return getDefaultToolPermission(riskTier);
}

export function setToolPermission(
  pluginId: string,
  toolName: string,
  mode: ToolPermissionMode
): void {
  const prev = currentState.toolPermissions[pluginId] || {};
  persistState({
    ...currentState,
    toolPermissions: {
      ...currentState.toolPermissions,
      [pluginId]: {
        ...prev,
        [toolName]: mode,
      },
    },
  });
}

export function hasToolFirstConfirmation(pluginId: string, toolName: string): boolean {
  return Boolean(currentState.firstConfirmedTools[`${pluginId}:${toolName}`]);
}

export function markToolFirstConfirmed(pluginId: string, toolName: string): void {
  const key = `${pluginId}:${toolName}`;
  if (currentState.firstConfirmedTools[key]) return;
  persistState({
    ...currentState,
    firstConfirmedTools: {
      ...currentState.firstConfirmedTools,
      [key]: true,
    },
  });
}

export function isCustomDomainApproved(pluginId: string, domain: string): boolean {
  const norm = domain.toLowerCase();
  const list = currentState.approvedCustomDomains[pluginId] || [];
  return list.includes(norm);
}

export function approveCustomDomain(pluginId: string, domain: string): void {
  const norm = domain.toLowerCase();
  const prev = currentState.approvedCustomDomains[pluginId] || [];
  if (prev.includes(norm)) return;
  persistState({
    ...currentState,
    approvedCustomDomains: {
      ...currentState.approvedCustomDomains,
      [pluginId]: [...prev, norm],
    },
  });
}

export function addOrUpdateCustomPlugin(spec: CustomPluginJsonSpec): void {
  const filtered = currentState.customPlugins.filter((p) => p.id !== spec.id);
  persistState({
    ...currentState,
    customPlugins: [spec, ...filtered],
    enabledMap: {
      ...currentState.enabledMap,
      [spec.id]: true,
    },
  });
}

export function removeCustomPlugin(pluginId: string): void {
  const nextDomains = { ...currentState.approvedCustomDomains };
  delete nextDomains[pluginId];
  const nextSettings = { ...currentState.settingsMap };
  delete nextSettings[pluginId];
  const nextPerms = { ...currentState.toolPermissions };
  delete nextPerms[pluginId];
  persistState({
    ...currentState,
    customPlugins: currentState.customPlugins.filter((p) => p.id !== pluginId),
    approvedCustomDomains: nextDomains,
    settingsMap: nextSettings,
    toolPermissions: nextPerms,
  });
}

export function addPluginActivity(
  entry: Omit<PluginActivityEntry, "id" | "timestamp">,
  targetPage?: PageId
): void {
  const full: PluginActivityEntry = {
    ...entry,
    id: `pa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  persistState({
    ...currentState,
    activityLogs: [full, ...currentState.activityLogs].slice(0, 200),
  });
  try {
    smartActivityBridge?.({
      kind: entry.pluginId === "desktop" ? "command" : "automation",
      title: `${entry.pluginName} · ${entry.toolName}`,
      detail: entry.summary,
      status: entry.status === "ok" ? "ok" : entry.status === "denied" ? "restricted" : "error",
      targetPage: targetPage || "plugins",
    });
  } catch {
    // Ignore bridge errors
  }
}

export function markPluginActivityUndone(activityId: string): void {
  persistState({
    ...currentState,
    activityLogs: currentState.activityLogs.map((a) =>
      a.id === activityId ? { ...a, status: "undone" as const } : a
    ),
  });
}

export function clearPluginActivity(pluginId?: string): void {
  persistState({
    ...currentState,
    activityLogs: pluginId
      ? currentState.activityLogs.filter((a) => a.pluginId !== pluginId)
      : [],
  });
}

const SECRET_KEY_PATTERN = /token|secret|password|apikey|api_key|auth/i;

export function exportPluginSettingsJson(plugin: PluginManifest): string {
  const rawSettings = getPluginSettings(plugin);
  const scrubbed: Record<string, unknown> = {};
  const sensitiveKeys = new Set(
    plugin.settingsSchema.filter((f) => f.sensitive).map((f) => f.key)
  );
  for (const [k, v] of Object.entries(rawSettings)) {
    if (sensitiveKeys.has(k) || SECRET_KEY_PATTERN.test(k)) continue;
    scrubbed[k] = v;
  }
  const perms: Record<string, ToolPermissionMode> = {};
  for (const t of plugin.tools) {
    perms[t.name] = getToolPermission(plugin.id, t.name, t.riskTier);
  }
  return JSON.stringify(
    {
      schemaVersion: 1,
      pluginId: plugin.id,
      pluginName: plugin.name,
      enabled: isPluginEnabled(plugin.id, plugin.defaultEnabled ?? true),
      settings: scrubbed,
      toolPermissions: perms,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function importPluginSettingsJson(
  plugin: PluginManifest,
  jsonText: string
): { ok: true } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as {
      pluginId?: string;
      enabled?: boolean;
      settings?: Record<string, unknown>;
      toolPermissions?: Record<string, ToolPermissionMode>;
    };
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "Invalid JSON object." };
    }
    if (parsed.pluginId && parsed.pluginId !== plugin.id) {
      return {
        ok: false,
        error: `This export belongs to "${parsed.pluginId}", not "${plugin.id}".`,
      };
    }
    const validFieldMap = new Map(plugin.settingsSchema.map((f) => [f.key, f]));
    const nextSettings: Record<string, unknown> = {
      ...(currentState.settingsMap[plugin.id] || {}),
    };
    if (parsed.settings && typeof parsed.settings === "object") {
      for (const [k, v] of Object.entries(parsed.settings)) {
        const field = validFieldMap.get(k);
        if (!field || field.sensitive || SECRET_KEY_PATTERN.test(k)) continue;
        nextSettings[k] = v;
      }
    }

    const validTools = new Set(plugin.tools.map((t) => t.name));
    const nextPerms: Record<string, ToolPermissionMode> = {
      ...(currentState.toolPermissions[plugin.id] || {}),
    };
    if (parsed.toolPermissions && typeof parsed.toolPermissions === "object") {
      for (const [tName, mode] of Object.entries(parsed.toolPermissions)) {
        if (!validTools.has(tName)) continue;
        if (mode === "always_allow" || mode === "ask" || mode === "disabled") {
          nextPerms[tName] = mode;
        }
      }
    }

    persistState({
      ...currentState,
      enabledMap:
        typeof parsed.enabled === "boolean"
          ? { ...currentState.enabledMap, [plugin.id]: parsed.enabled }
          : currentState.enabledMap,
      settingsMap: {
        ...currentState.settingsMap,
        [plugin.id]: nextSettings,
      },
      toolPermissions: {
        ...currentState.toolPermissions,
        [plugin.id]: nextPerms,
      },
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not parse JSON.",
    };
  }
}
