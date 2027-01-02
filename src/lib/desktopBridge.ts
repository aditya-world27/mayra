import { useEffect, useState } from "react";
import { ClientActionPayload } from "../types/mayra";
import { isCapacitorAndroid, resolveApiUrl } from "./mobileRuntime";
import { logMayraIssue } from "./mayraIssuesLog";
import { checkAutomationAllowed } from "./permissionPrefs";
import {
  BROWSER_INTELLIGENCE_TOOLS,
  BrowserIntelligenceToolName,
  mapBrowserToolToPayload,
} from "./browserAutomationEngine";

const BROWSER_TOOL_SET = new Set<string>(BROWSER_INTELLIGENCE_TOOLS);

const STORAGE_URL_KEY = "mayra_desktop_helper_url_v1";
const STORAGE_TOKEN_KEY = "mayra_desktop_helper_token_v1";
const STORAGE_STOPPED_KEY = "mayra_desktop_helper_stopped_v1";
const DEFAULT_BASE_URL = "http://127.0.0.1:8765";

export type DesktopHelperConnectionStatus =
  | "connected"
  | "unauthorized"
  | "offline"
  | "stopped";

export interface DesktopHealthInfo {
  ok: boolean;
  service?: string;
  version?: string;
  platform?: "linux" | "windows" | string;
  host?: string;
  port?: number;
  mic_available?: boolean;
  clap_enabled?: boolean;
  clap_running?: boolean;
  wake_word_enabled?: boolean;
  wake_running?: boolean;
  wake_engine?: string;
  wake_model_ready?: boolean;
  wake_error?: string | null;
  hotkey_enabled?: boolean;
  hotkey_running?: boolean;
  hotkey_combo?: string;
  hotkey_error?: string | null;
  mini_orb_enabled?: boolean;
  auto_sleep_sec?: number;
  screen_context_enabled?: boolean;
  clipboard_enabled?: boolean;
  clipboard_history_count?: number;
  agent_mode_enabled?: boolean;
  agent_max_steps?: number;
  agent_task_timeout_sec?: number;
  audit_count?: number;
  voice_phase?: string;
  voice_status_text?: string;
  last_greeting?: string;
  activation_seq?: number;
  activation_source?: string;
  activation_ts?: number;
  silence_remaining_sec?: number | null;
  allow_shell?: boolean;
  allow_outside_home?: boolean;
  display?: string;
  autostart_enabled?: boolean;
  autostart_start_server?: boolean;
  autostart_open_app?: boolean;
  server_installed?: boolean;
  token_valid?: boolean | null;
}

export type AgentTier = 0 | 1 | 2;

export interface AuditLogEntry {
  id: string;
  task_id?: string;
  step_index?: number | null;
  endpoint: string;
  tier: AgentTier;
  status: string;
  summary: string;
  undoable: boolean;
  undo_spec?: Record<string, unknown> | null;
  undone: boolean;
  undone_at?: string;
  timestamp: string;
}

export interface ClipboardHistoryItem {
  id: string;
  text: string;
  preview: string;
  chars: number;
  captured_at: string;
}

export interface ScreenContextCaptureResult {
  tool?: string;
  mode?: "full_screen" | "region";
  geometry?: string;
  active_window_title?: string;
  text?: string;
  ocr_warning?: string;
  image_base64?: string;
  mime_type?: string;
  image_bytes?: number;
  captured_at?: string;
}

export interface DesktopBridgeSnapshot {
  baseUrl: string;
  token: string;
  emergencyStopped: boolean;
  status: DesktopHelperConnectionStatus;
  health: DesktopHealthInfo | null;
  lastError: string | null;
  checkedAt: number | null;
}

export interface DesktopSafetyPrompt {
  id: string;
  endpoint: string;
  title: string;
  description: string;
  payloadPreview: string;
  riskLevel: "high" | "medium";
}

export interface DesktopCallResult<T = Record<string, unknown>> {
  ok: boolean;
  offline?: boolean;
  unauthorized?: boolean;
  stopped?: boolean;
  cancelled?: boolean;
  duplicate?: boolean;
  error?: string;
  data?: T & Record<string, unknown>;
}

export const DESKTOP_OFFLINE_INSTALL_GUIDE = [
  "Kali Linux Desktop Helper is not reachable on http://127.0.0.1:8765.",
  "Install & start it on your Kali desktop:",
  "  cd desktop-helper && chmod +x install.sh && ./install.sh",
  "Then copy your token:",
  "  cat ~/.config/mayra/token",
  "Paste it into MAYRA Settings -> Desktop Automation -> Desktop Helper token.",
].join("\n");

type ConfirmationHandler = (prompt: DesktopSafetyPrompt) => Promise<boolean>;
type AuthHeadersGetter = () => Promise<Record<string, string>>;
type ActivityLogger = (entry: {
  title: string;
  detail: string;
  status: "ok" | "error" | "restricted";
}) => void;

let confirmationHandler: ConfirmationHandler | null = null;
let activityLogger: ActivityLogger | null = null;
let authHeadersGetter: AuthHeadersGetter | null = null;
let activeControllers = new Set<AbortController>();
const listeners = new Set<(snap: DesktopBridgeSnapshot) => void>();
const recentToolCallIds = new Map<string, number>();
export const DUPLICATE_CALL_WINDOW_MS = 2200;

export function isDuplicateDesktopCall(
  endpoint: string,
  body: Record<string, unknown>,
  toolCallId?: string
): boolean {
  // Never block read-only health/state polling or screenshots
  if (
    endpoint === "/screen_read" ||
    endpoint === "/screen_context" ||
    endpoint === "/voice/state" ||
    endpoint === "/list_windows" ||
    endpoint === "/agent/audit"
  ) {
    return false;
  }
  const effectiveId = String(
    toolCallId || body?._tool_call_id || body?.tool_call_id || ""
  ).trim();
  // Only block exact duplicate tool call IDs so repeated actions like pressing Enter twice always work.
  if (!effectiveId) {
    return false;
  }
  const now = Date.now();
  const prev = recentToolCallIds.get(effectiveId);
  // Prune stale entries lightly
  if (recentToolCallIds.size > 40) {
    for (const [k, ts] of recentToolCallIds.entries()) {
      if (now - ts > DUPLICATE_CALL_WINDOW_MS * 2) recentToolCallIds.delete(k);
    }
  }
  if (prev && now - prev < DUPLICATE_CALL_WINDOW_MS) {
    return true;
  }
  recentToolCallIds.set(effectiveId, now);
  return false;
}

function readUrl(): string {
  if (typeof window === "undefined") return DEFAULT_BASE_URL;
  const saved = window.localStorage.getItem(STORAGE_URL_KEY)?.trim();
  if (!saved) return DEFAULT_BASE_URL;
  return saved.replace(/\/+$/, "");
}

function readToken(): string {
  if (typeof window === "undefined") return "";
  return (window.localStorage.getItem(STORAGE_TOKEN_KEY) || "").trim();
}

function readStopped(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(STORAGE_STOPPED_KEY) === "true";
}

let currentSnapshot: DesktopBridgeSnapshot = {
  baseUrl: readUrl(),
  token: readToken(),
  emergencyStopped: readStopped(),
  status: readStopped() ? "stopped" : "offline",
  health: null,
  lastError: null,
  checkedAt: null,
};

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn(currentSnapshot);
    } catch {
      // Ignore subscriber errors
    }
  }
}

function updateSnapshot(patch: Partial<DesktopBridgeSnapshot>) {
  currentSnapshot = {
    ...currentSnapshot,
    ...patch,
  };
  notifyListeners();
}

export function getDesktopHelperSnapshot(): DesktopBridgeSnapshot {
  return currentSnapshot;
}

export function getDesktopHelperConfig(): {
  baseUrl: string;
  token: string;
  emergencyStopped: boolean;
} {
  return {
    baseUrl: readUrl(),
    token: readToken(),
    emergencyStopped: readStopped(),
  };
}

export function saveDesktopHelperConfig(patch: {
  baseUrl?: string;
  token?: string;
}): DesktopBridgeSnapshot {
  if (typeof window !== "undefined") {
    if (patch.baseUrl !== undefined) {
      const cleanUrl = patch.baseUrl.trim().replace(/\/+$/, "") || DEFAULT_BASE_URL;
      window.localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
    }
    if (patch.token !== undefined) {
      window.localStorage.setItem(STORAGE_TOKEN_KEY, patch.token.trim());
    }
  }
  const baseUrl = readUrl();
  const token = readToken();
  const emergencyStopped = readStopped();
  updateSnapshot({
    baseUrl,
    token,
    emergencyStopped,
    status: emergencyStopped ? "stopped" : currentSnapshot.status,
  });
  return currentSnapshot;
}

export function subscribeDesktopBridge(
  cb: (snap: DesktopBridgeSnapshot) => void
): () => void {
  listeners.add(cb);
  cb(currentSnapshot);
  return () => {
    listeners.delete(cb);
  };
}

let hashPairConsumed = false;

export function consumeUrlHashPairingToken(): boolean {
  if (typeof window === "undefined" || isCapacitorAndroid() || hashPairConsumed) {
    return false;
  }
  hashPairConsumed = true;
  try {
    const rawHash = window.location.hash || "";
    if (!rawHash.includes("mayra_pair_token=")) return false;
    const params = new URLSearchParams(rawHash.replace(/^#/, ""));
    const token = (params.get("mayra_pair_token") || "").trim();
    params.delete("mayra_pair_token");
    const nextHash = params.toString();
    const nextUrl =
      window.location.pathname + window.location.search + (nextHash ? `#${nextHash}` : "");
    // Immediately remove token from URL bar & history so it never leaks
    window.history.replaceState(null, "", nextUrl);
    if (!/^[A-Za-z0-9._~-]{16,128}$/.test(token)) return false;
    saveDesktopHelperConfig({
      baseUrl: readUrl() || DEFAULT_BASE_URL,
      token,
    });
    void checkDesktopHelperHealth(3500);
    return true;
  } catch {
    return false;
  }
}

export function useDesktopBridgeStatus(): DesktopBridgeSnapshot {
  const [snap, setSnap] = useState<DesktopBridgeSnapshot>(() => getDesktopHelperSnapshot());
  useEffect(() => {
    consumeUrlHashPairingToken();
    return subscribeDesktopBridge(setSnap);
  }, []);
  return snap;
}

export function registerDesktopConfirmationHandler(handler: ConfirmationHandler | null): void {
  confirmationHandler = handler;
}

export function registerDesktopActivityLogger(logger: ActivityLogger | null): void {
  activityLogger = logger;
}

export function registerDesktopAuthHeadersGetter(getter: AuthHeadersGetter | null): void {
  authHeadersGetter = getter;
}

function logDesktopEvent(
  title: string,
  detail: string,
  status: "ok" | "error" | "restricted"
) {
  try {
    activityLogger?.({ title, detail, status });
  } catch {
    // Ignore logger errors
  }
}

export function isDesktopBridgeUsable(): boolean {
  if (isCapacitorAndroid()) return false;
  return !currentSnapshot.emergencyStopped && currentSnapshot.status === "connected";
}

export function isDesktopBridgeConfigured(): boolean {
  if (isCapacitorAndroid()) return false;
  return Boolean(readToken()) && !readStopped();
}

let autoPairAttempted = false;

export async function autoPairLocalDesktopToken(): Promise<string | null> {
  if (typeof window === "undefined" || isCapacitorAndroid()) return null;
  const h = window.location.hostname;
  if (h !== "127.0.0.1" && h !== "localhost") return null;
  try {
    const res = await fetch("/api/desktop/local-token", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; token?: string };
    const tok = String(data?.token || "").trim();
    if (data?.ok && tok) {
      saveDesktopHelperConfig({ token: tok });
      return tok;
    }
  } catch {
    // Ignore when server is remote or endpoint unavailable
  }
  return null;
}

let inflightHealthCheck: Promise<DesktopBridgeSnapshot> | null = null;
let consecutiveHealthFailures = 0;
let nextHealthRetryAt = 0;
const HEALTH_CONNECTED_TTL_MS = 2500;
const HEALTH_BACKOFF_BASE_MS = 1500;
const HEALTH_BACKOFF_MAX_MS = 15000;

export function getDesktopHelperBackoffState(): {
  consecutiveFailures: number;
  nextRetryAt: number;
} {
  return {
    consecutiveFailures: consecutiveHealthFailures,
    nextRetryAt: nextHealthRetryAt,
  };
}

export function resetDesktopHelperHealthCache(): void {
  nextHealthRetryAt = 0;
  consecutiveHealthFailures = 0;
  inflightHealthCheck = null;
}

export async function checkDesktopHelperHealth(
  timeoutMs = 1200,
  options?: { force?: boolean }
): Promise<DesktopBridgeSnapshot> {
  const baseUrl = readUrl();
  let token = readToken();
  const emergencyStopped = readStopped();

  if (emergencyStopped) {
    updateSnapshot({
      baseUrl,
      token,
      emergencyStopped: true,
      status: "stopped",
      lastError: "Bridge paused by Emergency Stop.",
      checkedAt: Date.now(),
    });
    return currentSnapshot;
  }

  const now = Date.now();
  if (!options?.force) {
    if (inflightHealthCheck) return inflightHealthCheck;
    if (
      currentSnapshot.status === "connected" &&
      currentSnapshot.baseUrl === baseUrl &&
      currentSnapshot.checkedAt &&
      now - currentSnapshot.checkedAt < HEALTH_CONNECTED_TTL_MS
    ) {
      return currentSnapshot;
    }
    if (currentSnapshot.status === "offline" && now < nextHealthRetryAt) {
      return currentSnapshot;
    }
  }

  const runProbe = (async (): Promise<DesktopBridgeSnapshot> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const fetchHealth = async (tok: string) => {
        const headers: Record<string, string> = {};
        if (tok) headers["X-Mayra-Token"] = tok;
        return fetch(`${baseUrl}/health`, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
      };

      let res = await fetchHealth(token);
      window.clearTimeout(timer);

      if (!res.ok) {
        consecutiveHealthFailures += 1;
        const delay = Math.min(
          HEALTH_BACKOFF_MAX_MS,
          HEALTH_BACKOFF_BASE_MS * Math.pow(2, Math.min(4, consecutiveHealthFailures - 1))
        );
        nextHealthRetryAt = Date.now() + delay;
        updateSnapshot({
          baseUrl,
          token,
          emergencyStopped: false,
          status: "offline",
          health: null,
          lastError: `Helper HTTP ${res.status}`,
          checkedAt: Date.now(),
        });
        return currentSnapshot;
      }

      let health = (await res.json()) as DesktopHealthInfo;
      if ((!token || health.token_valid !== true) && !autoPairAttempted) {
        autoPairAttempted = true;
        const paired = await autoPairLocalDesktopToken();
        if (paired && paired !== token) {
          token = paired;
          res = await fetchHealth(token);
          if (res.ok) {
            health = (await res.json()) as DesktopHealthInfo;
          }
        }
      }

      consecutiveHealthFailures = 0;
      nextHealthRetryAt = 0;

      const tokenOk = Boolean(token) && health.token_valid === true;
      const nextStatus: DesktopHelperConnectionStatus = tokenOk
        ? "connected"
        : "unauthorized";
      const lastError = !token
        ? "Helper reachable, but Desktop Helper token is empty. Run: cat ~/.config/mayra/token"
        : health.token_valid === false
          ? "Token rejected by helper. Check cat ~/.config/mayra/token"
          : null;

      updateSnapshot({
        baseUrl,
        token,
        emergencyStopped: false,
        status: nextStatus,
        health,
        lastError,
        checkedAt: Date.now(),
      });
      return currentSnapshot;
    } catch (err: unknown) {
      window.clearTimeout(timer);
      consecutiveHealthFailures += 1;
      const delay = Math.min(
        HEALTH_BACKOFF_MAX_MS,
        HEALTH_BACKOFF_BASE_MS * Math.pow(2, Math.min(4, consecutiveHealthFailures - 1))
      );
      nextHealthRetryAt = Date.now() + delay;
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? "Timed out connecting to 127.0.0.1:8765"
          : err instanceof Error
            ? err.message
            : "Desktop helper unreachable";
      updateSnapshot({
        baseUrl,
        token,
        emergencyStopped: false,
        status: "offline",
        health: null,
        lastError: msg,
        checkedAt: Date.now(),
      });
      return currentSnapshot;
    }
  })();

  inflightHealthCheck = runProbe;
  try {
    return await runProbe;
  } finally {
    if (inflightHealthCheck === runProbe) {
      inflightHealthCheck = null;
    }
  }
}

export async function fetchDesktopSystemTelemetry(): Promise<{
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
}> {
  return callDesktopHelper<Record<string, unknown>>("/system/telemetry", {}, {
    skipConfirm: true,
    silent: true,
    timeoutMs: 3000,
    allowDuplicate: true,
  });
}

export async function fetchDesktopSystemProcesses(): Promise<{
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
}> {
  return callDesktopHelper<Record<string, unknown>>("/system/processes", {}, {
    skipConfirm: true,
    silent: true,
    timeoutMs: 3000,
    allowDuplicate: true,
  });
}

export async function fetchDesktopNetworkDiagnostics(): Promise<{
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
}> {
  return callDesktopHelper<Record<string, unknown>>("/system/network", {}, {
    skipConfirm: true,
    silent: true,
    timeoutMs: 3500,
    allowDuplicate: true,
  });
}

export async function fetchDesktopDisplayInfo(): Promise<{
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
}> {
  return callDesktopHelper<Record<string, unknown>>("/system/display", {}, {
    skipConfirm: true,
    silent: true,
    timeoutMs: 3000,
    allowDuplicate: true,
  });
}

function sendHelperStopSignal(source: "button" | "voice" | "hotkey"): void {
  if (typeof window === "undefined") return;
  const baseUrl = readUrl();
  const token = readToken();
  if (!baseUrl || !token) return;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 1500);
  void fetch(`${baseUrl}/stop`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Mayra-Token": token,
    },
    body: JSON.stringify({
      source,
      reason: `STOP triggered via ${source}.`,
    }),
    signal: ctrl.signal,
    keepalive: true,
  })
    .catch(() => {
      // Ignore offline errors during stop
    })
    .finally(() => window.clearTimeout(timer));
}

let softCancelledAt = 0;

/**
 * Cancels any currently running desktop/browser task without permanently locking
 * the bridge in localStorage (used for conversational voice "stop"/"ruko").
 */
export function cancelActiveDesktopTask(source: "voice" | "button" = "voice"): void {
  softCancelledAt = Date.now();
  if (typeof window !== "undefined") {
    sendHelperStopSignal(source);
  }
  for (const ctrl of activeControllers) {
    try {
      ctrl.abort();
    } catch {
      // Ignore abort errors
    }
  }
  activeControllers.clear();
  logDesktopEvent(
    "Active Desktop Task Cancelled",
    `Sent STOP to helper (${source}) without disabling the bridge.`,
    "restricted"
  );
}

/**
 * Clears a previous conversational soft-cancel on the Python helper when the user
 * explicitly issues a new command. Never overrides a hard Emergency Stop.
 */
export async function resumeAfterSoftCancel(): Promise<void> {
  if (!softCancelledAt || readStopped()) return;
  softCancelledAt = 0;
  if (typeof window === "undefined") return;
  const baseUrl = readUrl();
  const token = readToken();
  if (!baseUrl || !token) return;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 1500);
  try {
    await fetch(`${baseUrl}/resume`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Mayra-Token": token,
      },
      body: JSON.stringify({}),
      signal: ctrl.signal,
    });
  } catch {
    // Best-effort resume; subsequent action reports connectivity errors honestly.
  } finally {
    window.clearTimeout(timer);
  }
}

export function emergencyStopDesktopBridge(source: "button" | "voice" | "hotkey" = "button"): void {
  softCancelledAt = 0;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_STOPPED_KEY, "true");
    sendHelperStopSignal(source);
  }
  for (const ctrl of activeControllers) {
    try {
      ctrl.abort();
    } catch {
      // Ignore abort errors
    }
  }
  activeControllers.clear();
  updateSnapshot({
    emergencyStopped: true,
    status: "stopped",
    lastError: "Desktop bridge disabled via Emergency Stop.",
    checkedAt: Date.now(),
  });
  logDesktopEvent(
    "Desktop Bridge Emergency Stop",
    `All Kali desktop helper calls disabled immediately (${source}).`,
    "restricted"
  );
}

export async function resumeDesktopBridge(): Promise<DesktopBridgeSnapshot> {
  softCancelledAt = 0;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_STOPPED_KEY, "false");
    const baseUrl = readUrl();
    const token = readToken();
    if (baseUrl && token) {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 1500);
      try {
        await fetch(`${baseUrl}/resume`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Mayra-Token": token,
          },
          body: JSON.stringify({}),
          signal: ctrl.signal,
        });
      } catch {
        // Health check below will report offline state if unreachable
      } finally {
        window.clearTimeout(timer);
      }
    }
  }
  updateSnapshot({
    emergencyStopped: false,
    status: "offline",
    lastError: null,
  });
  logDesktopEvent(
    "Desktop Bridge Resumed",
    "Re-enabling Kali desktop helper connection.",
    "ok"
  );
  resetDesktopHelperHealthCache();
  return checkDesktopHelperHealth(1200, { force: true });
}

function isDestructiveOrOverwriteAction(path: string, body: Record<string, unknown>): {
  needsConfirm: boolean;
  reason: string;
  risk: "high" | "medium";
} {
  if (path === "/run_shell") {
    const cmd = String(body.command || "");
    const destructiveShell = /\b(rm|rmdir|unlink|shred|mkfs|dd|fdisk|parted|wipefs|truncate|chmod\s+-R|chown\s+-R|mv\s+-f|cp\s+-f|killall|pkill|shutdown|reboot)\b|>|>>/.test(
      cmd
    );
    return {
      needsConfirm: true,
      risk: destructiveShell ? "high" : "medium",
      reason: destructiveShell
        ? "This shell command can modify, overwrite, or delete files/processes on your Kali system."
        : "Execute shell command on your Kali Linux desktop.",
    };
  }

  if (path === "/type_text" || path === "/press_key") {
    return {
      needsConfirm: true,
      risk: "medium",
      reason:
        path === "/type_text"
          ? "MAYRA will simulate real keyboard typing into your currently focused desktop window."
          : `MAYRA will press keyboard key/shortcut (${String(body.key || "")}) on your desktop.`,
    };
  }

  if (path === "/mouse_click") {
    const desc = body.target_element
      ? `element "${String(body.target_element)}"`
      : body.x_pct !== undefined && body.y_pct !== undefined
        ? `screen (${Number(body.x_pct).toFixed(1)}%, ${Number(body.y_pct).toFixed(1)}%)`
        : `(${String(body.x ?? 0)}, ${String(body.y ?? 0)})`;
    return {
      needsConfirm: true,
      risk: "medium",
      reason:
        Number(body.scroll_y || 0) !== 0
          ? `MAYRA will scroll at ${desc} on your desktop.`
          : `MAYRA will perform a ${String(body.button || "left")} mouse click at ${desc}.`,
    };
  }

  if (path === "/browser_task") {
    const act = String(body.action || "").toLowerCase();
    if (
      act === "click_text" ||
      act === "click_element" ||
      act === "fill" ||
      act === "select_option" ||
      act === "submit_form" ||
      act === "upload_file" ||
      act === "download_file" ||
      act === "multi_step"
    ) {
      const isHigh = act === "submit_form" || act === "upload_file" || act === "download_file";
      return {
        needsConfirm: true,
        risk: isHigh ? "high" : "medium",
        reason:
          act === "submit_form"
            ? `MAYRA will submit a browser form (${String(body.selector_or_text || body.url || "active page")}).`
            : act === "upload_file"
              ? `MAYRA will upload local file "${String(body.file_path || "")}" to the active webpage.`
              : act === "download_file"
                ? `MAYRA will download "${String(body.url || "")}" into ~/Downloads (max 25 MB).`
                : act === "multi_step"
                  ? "MAYRA will run a multi-step browser automation workflow."
                  : act === "select_option"
                    ? `MAYRA will select option "${String(body.input_text || "")}" in "${String(body.selector_or_text || "")}".`
                    : act === "click_text" || act === "click_element"
                      ? `MAYRA will click browser element "${String(body.selector_or_text || "")}".`
                      : `MAYRA will fill text into browser field "${String(body.selector_or_text || "active input")}".`,
      };
    }
  }

  if (path === "/automation/routines" && String(body.action || "").toLowerCase() === "run") {
    return {
      needsConfirm: true,
      risk: "medium",
      reason: `MAYRA will execute saved Kali automation routine "${String(body.id || "")}".`,
    };
  }

  if (path === "/delete_path") {
    return {
      needsConfirm: true,
      risk: "high",
      reason: `Tier 2 Safe Trash Delete: moves "${String(body.path || "")}" into ~/.local/share/mayra/trash (undoable, never permanent).`,
    };
  }

  if (path === "/move_path") {
    return {
      needsConfirm: true,
      risk: "medium",
      reason: `Tier 2 Move/Rename: "${String(body.src || "")}" -> "${String(body.dst || "")}".`,
    };
  }

  if (path === "/write_file") {
    return {
      needsConfirm: true,
      risk: "medium",
      reason: `Tier 2 Write File: ${body.append ? "append to" : "write/overwrite"} "${String(body.path || "")}". Overwritten files are backed up to trash.`,
    };
  }

  if (path === "/organize_dir" && !body.dry_run) {
    return {
      needsConfirm: true,
      risk: "medium",
      reason: `Tier 2 Organize Folder: categorize & move files inside "${String(body.path || "~/Downloads")}" (batch undoable).`,
    };
  }

  if (path === "/clipboard/write") {
    return {
      needsConfirm: true,
      risk: "medium",
      reason: "Tier 2 Clipboard Write: replace your Kali X11 clipboard contents.",
    };
  }

  const serialized = JSON.stringify(body || {}).toLowerCase();
  if (/\b(delete|remove|erase|overwrite|truncate|rm\s+-rf|unlink)\b/.test(serialized)) {
    return {
      needsConfirm: true,
      risk: "high",
      reason: "This desktop operation mentions deleting or overwriting data.",
    };
  }

  return { needsConfirm: false, risk: "medium", reason: "" };
}

export async function callDesktopHelper<T = Record<string, unknown>>(
  path: string,
  body: Record<string, unknown> = {},
  options?: {
    skipConfirm?: boolean;
    timeoutMs?: number;
    silent?: boolean;
    allowDuplicate?: boolean;
    toolCallId?: string;
  }
): Promise<DesktopCallResult<T>> {
  const normPath = path.startsWith("/") ? path : `/${path}`;
  const baseUrl = readUrl();
  const token = readToken();

  if (!options?.allowDuplicate && isDuplicateDesktopCall(normPath, body || {}, options?.toolCallId)) {
    const msg = `Blocked duplicate tool call ID (${options?.toolCallId || body?.tool_call_id || normPath}) within ${DUPLICATE_CALL_WINDOW_MS}ms.`;
    logDesktopEvent(`Duplicate blocked: ${normPath}`, msg, "restricted");
    return { ok: false, duplicate: true, error: msg };
  }

  if (readStopped()) {
    const msg = "Desktop Helper is disabled by Emergency Stop. Click Resume Bridge to re-enable.";
    logDesktopEvent(`Blocked: ${normPath}`, msg, "restricted");
    return { ok: false, stopped: true, error: msg };
  }

  const autoCheck = checkAutomationAllowed(normPath);
  if (!autoCheck.allowed) {
    const msg = autoCheck.reason || "Automation Permissions is OFF.";
    logDesktopEvent(`Blocked by Automation Permissions: ${normPath}`, msg, "restricted");
    return { ok: false, cancelled: true, error: msg };
  }

  if (!token) {
    const msg = `Desktop Helper token is missing.\n${DESKTOP_OFFLINE_INSTALL_GUIDE}`;
    updateSnapshot({ status: "unauthorized", lastError: "Desktop Helper token is empty." });
    logDesktopEvent(`Token missing: ${normPath}`, "Desktop Helper token not configured", "restricted");
    logMayraIssue({
      command: `${normPath} ${JSON.stringify(body || {}).slice(0, 120)}`,
      step: normPath,
      error: "Desktop Helper token is missing.",
      status: "blocked",
      source: "desktopBridge",
    });
    return { ok: false, unauthorized: true, offline: true, error: msg };
  }

  const requestBody: Record<string, unknown> = { ...(body || {}) };
  if (!options?.skipConfirm) {
    const check = isDestructiveOrOverwriteAction(normPath, requestBody);
    if (check.needsConfirm) {
      let approved = false;
      if (confirmationHandler) {
        approved = await confirmationHandler({
          id: `confirm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          endpoint: normPath,
          title:
            normPath === "/type_text"
              ? "Confirm Keyboard Typing on Kali Desktop"
              : normPath === "/run_shell"
                ? "Confirm Kali Shell Command Execution"
                : `Confirm Desktop Action (${normPath})`,
          description: check.reason,
          payloadPreview:
            normPath === "/type_text"
              ? String(requestBody.text || "")
              : normPath === "/run_shell"
                ? String(requestBody.command || "")
                : JSON.stringify(requestBody, null, 2),
          riskLevel: check.risk,
        });
      }
      if (!approved) {
        const msg = `Cancelled by user before executing ${normPath}.`;
        logDesktopEvent(`Cancelled: ${normPath}`, msg, "restricted");
        return { ok: false, cancelled: true, error: msg };
      }
      if (normPath === "/browser_task" || normPath === "/automation/routines") {
        requestBody.confirmed = true;
      }
    }
  }

  const controller = new AbortController();
  activeControllers.add(controller);
  const defaultTimeout =
    normPath === "/screen_region"
      ? 48000
      : normPath === "/screen_read" ||
          normPath === "/screen_context" ||
          normPath === "/run_shell" ||
          normPath === "/find_files" ||
          normPath === "/organize_dir" ||
          normPath === "/browser_task"
        ? 32000
        : 12000;
  const timeoutMs = options?.timeoutMs ?? defaultTimeout;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}${normPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Mayra-Token": token,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    activeControllers.delete(controller);

    const json = (await res.json().catch(() => ({}))) as T & {
      ok?: boolean;
      error?: string;
    };

    if (res.status === 401) {
      const errMsg = json.error || "Invalid X-Mayra-Token. Check: cat ~/.config/mayra/token";
      updateSnapshot({ status: "unauthorized", lastError: errMsg });
      logDesktopEvent(`Desktop ${normPath}`, errMsg, "restricted");
      logMayraIssue({
        command: `${normPath} ${JSON.stringify(requestBody).slice(0, 120)}`,
        step: normPath,
        error: errMsg,
        status: "blocked",
        source: "desktopBridge",
      });
      return { ok: false, unauthorized: true, error: errMsg, data: json };
    }

    if (!res.ok || json.ok === false) {
      const errMsg = json.error || `Desktop helper returned HTTP ${res.status}`;
      logDesktopEvent(`Desktop ${normPath}`, errMsg, res.status === 403 ? "restricted" : "error");
      logMayraIssue({
        command: `${normPath} ${JSON.stringify(requestBody).slice(0, 120)}`,
        step: normPath,
        error: errMsg,
        status: res.status === 403 ? "blocked" : "open",
        source: "desktopBridge",
      });
      return { ok: false, error: errMsg, data: json };
    }

    updateSnapshot({ status: "connected", lastError: null, checkedAt: Date.now() });
    if (!options?.silent) {
      const summary =
        normPath === "/screen_read" || normPath === "/screen_context" || normPath === "/screen_region"
          ? `Captured ${normPath === "/screen_region" ? "region" : "screen"} OCR & Vision (${String((json as Record<string, unknown>).text || "").length} chars)`
          : normPath === "/clipboard/read"
            ? `Read clipboard (${String((json as Record<string, unknown>).chars || 0)} chars, secret-checked)`
            : normPath === "/type_text"
              ? `Typed ${String((json as Record<string, unknown>).typed_chars || 0)} chars`
              : JSON.stringify(body).slice(0, 140);
      logDesktopEvent(`Desktop ${normPath}`, summary, "ok");
    }

    return { ok: true, data: json };
  } catch (err: unknown) {
    window.clearTimeout(timer);
    activeControllers.delete(controller);
    const rawMsg = err instanceof Error ? err.message : String(err);
    const isAbort = err instanceof Error && err.name === "AbortError";
    if (currentSnapshot.emergencyStopped) {
      return {
        ok: false,
        stopped: true,
        error: "Request aborted by Emergency Stop.",
      };
    }
    const errMsg = isAbort
      ? `Desktop helper request timed out (${normPath}).`
      : `Could not reach Kali Desktop Helper at ${baseUrl} (${rawMsg}).\n${DESKTOP_OFFLINE_INSTALL_GUIDE}`;
    updateSnapshot({
      status: "offline",
      lastError: isAbort ? errMsg : `Offline (${rawMsg})`,
      checkedAt: Date.now(),
    });
    logDesktopEvent(`Offline: ${normPath}`, rawMsg, "error");
    if (!options?.silent) {
      logMayraIssue({
        command: `${normPath} ${JSON.stringify(requestBody).slice(0, 120)}`,
        step: normPath,
        error: errMsg,
        status: "open",
        source: "desktopBridge",
      });
    }
    return { ok: false, offline: true, error: errMsg };
  }
}

export function getTimeAwareHinglishGreeting(userName?: string): string {
  const hour = new Date().getHours();
  const cleanName = userName?.trim() ? ` ${userName.trim()}` : "";
  if (hour >= 5 && hour < 12) {
    return `Good morning${cleanName}! Main MAYRA hoon, batao aaj kya kaam karein?`;
  }
  if (hour >= 12 && hour < 17) {
    return `Good afternoon${cleanName}! Haan bolo, main sun rahi hoon.`;
  }
  if (hour >= 17 && hour < 22) {
    return `Good evening${cleanName}! Batao kya help chahiye?`;
  }
  return `Late night mode${cleanName}! Haan bolo, kya karna hai?`;
}

export async function updateDesktopHelperConfig(
  patch: Record<string, unknown>
): Promise<DesktopCallResult<{ health?: DesktopHealthInfo }>> {
  const res = await callDesktopHelper<{ health?: DesktopHealthInfo }>("/config", patch, {
    skipConfirm: true,
    timeoutMs: 6000,
  });
  if (res.ok && res.data?.health) {
    updateSnapshot({
      health: res.data.health,
      status: "connected",
      lastError: null,
      checkedAt: Date.now(),
    });
  }
  return res;
}

export async function pushDesktopVoiceState(payload: {
  phase: "idle" | "listening" | "thinking" | "speaking" | "interrupted";
  status_text?: string;
  greeting?: string;
}): Promise<void> {
  if (!isDesktopBridgeUsable()) return;
  const baseUrl = readUrl();
  const token = readToken();
  if (!token) return;
  try {
    await fetch(`${baseUrl}/voice/state`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Mayra-Token": token,
      },
      body: JSON.stringify({ ...payload, heartbeat: true }),
    });
  } catch {
    // Ignore transient sync failures when helper is offline
  }
}

export async function activateDesktopVoice(
  source = "web",
  openOrb = true
): Promise<DesktopCallResult> {
  return callDesktopHelper("/voice/activate", { source, open_orb: openOrb }, { skipConfirm: true, silent: true });
}

export async function sleepDesktopVoice(reason = "Auto-slept after silence"): Promise<DesktopCallResult> {
  return callDesktopHelper("/voice/sleep", { reason }, { skipConfirm: true, silent: true });
}

export async function openMiniOrbWindow(): Promise<DesktopCallResult> {
  return { ok: true, data: { disabled: true } };
}

export async function closeMiniOrbWindow(): Promise<DesktopCallResult> {
  return callDesktopHelper("/orb/close", {}, { skipConfirm: true });
}

const CLIPBOARD_CACHE_KEY = "mayra_clipboard_history_v1";

function luhnCheckClient(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function looksLikeSecretClient(text: string): string | null {
  if (!text) return null;
  const helperTok = readToken();
  if (helperTok && text.includes(helperTok)) {
    return "MAYRA desktop helper token";
  }
  const checks: Array<[string, RegExp]> = [
    ["Google / Gemini API key", /\bAIza[0-9A-Za-z\-_]{20,}\b/],
    ["OpenAI / Stripe secret key", /\bsk-(?:proj-|live-|test-)?[0-9A-Za-z\-_]{20,}\b/],
    ["Groq API key", /\bgsk_[0-9A-Za-z]{20,}\b/],
    ["GitHub access token", /\b(?:gh[pousr]_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,})\b/],
    ["Slack token", /\bxox[baprs]-[0-9A-Za-z\-]{10,}\b/],
    ["AWS access key ID", /\bAKIA[0-9A-Z]{16}\b/],
    ["Private key block", /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/],
    ["JWT token", /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/],
    ["Bearer token", /\bBearer\s+[A-Za-z0-9\-_.~+/]{16,}=*/i],
    [
      "Password or secret assignment",
      /\b(?:password|passwd|pwd|api_?key|secret_?key|access_?token|refresh_?token|auth_?token)\b\s*[:=]\s*\S{4,}/i,
    ],
  ];
  for (const [label, regex] of checks) {
    if (regex.test(text)) return label;
  }
  const cardMatches = text.match(/\b(?:\d[ -]?){13,19}\b/g) || [];
  for (const cand of cardMatches) {
    const digits = cand.replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19 && luhnCheckClient(digits)) {
      return "payment card number";
    }
  }
  return null;
}

export function getLocalClipboardCache(): ClipboardHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CLIPBOARD_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ClipboardHistoryItem =>
          Boolean(item && typeof item.text === "string" && !looksLikeSecretClient(item.text))
      )
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveLocalClipboardCache(items: ClipboardHistoryItem[]): ClipboardHistoryItem[] {
  const safe = items
    .filter((item) => item && typeof item.text === "string" && !looksLikeSecretClient(item.text))
    .slice(0, 50);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CLIPBOARD_CACHE_KEY, JSON.stringify(safe));
    } catch {
      // Ignore storage quota errors
    }
  }
  return safe;
}

export async function captureScreenContext(
  includeImage = true
): Promise<DesktopCallResult<ScreenContextCaptureResult>> {
  return callDesktopHelper<ScreenContextCaptureResult>(
    "/screen_context",
    { include_image: includeImage },
    { skipConfirm: true, timeoutMs: 32000 }
  );
}

export async function captureScreenRegion(
  includeImage = true
): Promise<DesktopCallResult<ScreenContextCaptureResult>> {
  return callDesktopHelper<ScreenContextCaptureResult>(
    "/screen_region",
    { include_image: includeImage },
    { skipConfirm: true, timeoutMs: 48000 }
  );
}

export async function readDesktopClipboard(): Promise<
  DesktopCallResult<{ text: string; chars: number; secret_blocked?: boolean; secret_reason?: string }>
> {
  return callDesktopHelper("/clipboard/read", {}, { skipConfirm: true, timeoutMs: 8000 });
}

export async function writeDesktopClipboard(
  text: string
): Promise<DesktopCallResult<{ chars: number }>> {
  return callDesktopHelper("/clipboard/write", { text }, { skipConfirm: true, timeoutMs: 8000 });
}

export async function getDesktopClipboardHistory(): Promise<
  DesktopCallResult<{ items: ClipboardHistoryItem[]; count: number }>
> {
  const res = await callDesktopHelper<{ items: ClipboardHistoryItem[]; count: number }>(
    "/clipboard/history",
    { action: "list" },
    { skipConfirm: true, silent: true, timeoutMs: 8000 }
  );
  if (res.ok && Array.isArray(res.data?.items)) {
    const safe = saveLocalClipboardCache(res.data.items);
    res.data.items = safe;
    res.data.count = safe.length;
  }
  return res;
}

export async function clearDesktopClipboardHistory(): Promise<
  DesktopCallResult<{ cleared: number; items: ClipboardHistoryItem[]; count: number }>
> {
  saveLocalClipboardCache([]);
  return callDesktopHelper(
    "/clipboard/history",
    { action: "clear" },
    { skipConfirm: true, timeoutMs: 8000 }
  );
}

export async function getAgentAuditLog(): Promise<
  DesktopCallResult<{ count: number; entries: AuditLogEntry[] }>
> {
  return callDesktopHelper<{ count: number; entries: AuditLogEntry[] }>(
    "/agent/audit",
    { action: "list" },
    { skipConfirm: true, silent: true, timeoutMs: 8000 }
  );
}

export async function clearAgentAuditLog(): Promise<
  DesktopCallResult<{ cleared: number; count: number; entries: AuditLogEntry[] }>
> {
  return callDesktopHelper(
    "/agent/audit",
    { action: "clear" },
    { skipConfirm: true, timeoutMs: 8000 }
  );
}

export async function recordAgentAuditStep(payload: {
  endpoint: string;
  tier: AgentTier;
  status: "ok" | "error" | "skipped" | "stopped";
  summary: string;
  task_id?: string;
  step_index?: number;
}): Promise<DesktopCallResult<{ entry: AuditLogEntry }>> {
  return callDesktopHelper(
    "/agent/audit",
    { action: "record", ...payload },
    { skipConfirm: true, silent: true, timeoutMs: 6000 }
  );
}

export async function undoAgentAuditEntry(
  auditId: string
): Promise<DesktopCallResult<{ audit_id: string; detail: string }>> {
  return callDesktopHelper(
    "/agent/undo",
    { audit_id: auditId },
    { skipConfirm: true, timeoutMs: 15000 }
  );
}

export async function systemPowerDesktop(
  action: "restart" | "poweroff",
  confirm: boolean,
  delaySec = 5
): Promise<DesktopCallResult<{ action: string; message?: string; delay_sec?: number; requires_confirmation?: boolean }>> {
  return callDesktopHelper(
    "/system_power",
    { action, confirm, delay_sec: delaySec },
    { skipConfirm: true, timeoutMs: 10000 }
  );
}

export async function lockScreenDesktop(): Promise<DesktopCallResult<{ message?: string }>> {
  return callDesktopHelper("/lock_screen", {}, { skipConfirm: true, timeoutMs: 8000 });
}

const SAFE_DIRECT_HELPER_PATHS = new Set([
  "/tutor/attempt",
  "/tutor/progress",
  "/db/backup",
  "/db/restore",
  "/db/memories/save",
  "/db/memories/approve",
  "/db/memories/delete",
  "/db/memories/search",
  "/focus/start",
  "/focus/stop",
  "/focus/emergency_exit",
  "/focus/override",
  "/repair/scan",
  "/repair/run",
  "/xfce/wallpaper",
  "/xfce/setting",
]);

export async function postDesktopHelper<T = Record<string, unknown>>(
  path: string,
  body: Record<string, unknown> = {},
  timeoutMs = 15000
): Promise<DesktopCallResult<T>> {
  const norm = path.startsWith("/") ? path : `/${path}`;
  return callDesktopHelper<T>(norm, body, {
    skipConfirm: SAFE_DIRECT_HELPER_PATHS.has(norm),
    timeoutMs,
  });
}

export const desktopBridge = {
  getConfig: getDesktopHelperConfig,
  saveConfig: saveDesktopHelperConfig,
  getSnapshot: getDesktopHelperSnapshot,
  subscribe: subscribeDesktopBridge,
  checkHealth: checkDesktopHelperHealth,
  emergencyStop: emergencyStopDesktopBridge,
  resume: resumeDesktopBridge,
  call: callDesktopHelper,
  updateConfig: updateDesktopHelperConfig,
  pushVoiceState: pushDesktopVoiceState,
  activateVoice: activateDesktopVoice,
  sleepVoice: sleepDesktopVoice,
  openMiniOrb: openMiniOrbWindow,
  closeMiniOrb: closeMiniOrbWindow,
  captureScreenContext,
  captureScreenRegion,
  readClipboard: readDesktopClipboard,
  writeClipboard: writeDesktopClipboard,
  getClipboardHistory: getDesktopClipboardHistory,
  clearClipboardHistory: clearDesktopClipboardHistory,
  getAgentAuditLog,
  clearAgentAuditLog,
  recordAgentAuditStep,
  undoAgentAuditEntry,
  systemPower: systemPowerDesktop,
  lockScreen: lockScreenDesktop,
};

export const AGENT_TOOL_TIERS: Record<string, AgentTier> = {
  desktop_list_dir: 0,
  desktop_read_file: 0,
  desktop_find_files: 0,
  desktop_list_windows: 0,
  desktop_screen_read: 0,
  desktop_screen_context: 0,
  desktop_screen_region: 0,
  desktop_clipboard_read: 0,
  desktop_clipboard_history: 0,
  ai_synthesize: 0,
  web_research: 0,
  desktop_search_apps: 0,
  desktop_check_app: 0,
  desktop_open_app: 1,
  desktop_open_path: 1,
  desktop_open_url: 1,
  desktop_web_search: 1,
  desktop_focus_window: 1,
  desktop_window_control: 1,
  desktop_close_tab: 1,
  desktop_close_app: 2,
  desktop_volume: 1,
  desktop_media: 1,
  desktop_notify: 1,
  desktop_type_text: 2,
  desktop_press_key: 2,
  desktop_click: 2,
  desktop_scroll: 1,
  desktop_browser_task: 1,
  browser_open: 1,
  browser_click: 1,
  browser_type: 1,
  browser_press: 1,
  browser_scroll: 1,
  browser_extract_text: 0,
  browser_get_page_info: 0,
  browser_get_accessibility_tree: 0,
  browser_get_tabs: 0,
  browser_switch_tab: 1,
  browser_close_tab: 1,
  browser_wait: 0,
  browser_screenshot: 0,
  browser_execute_task: 2,
  desktop_automation_routines: 2,
  desktop_clipboard_write: 2,
  desktop_move_path: 2,
  desktop_delete_path: 2,
  desktop_write_file: 2,
  desktop_organize_dir: 2,
  desktop_run_shell: 2,
  desktop_system_power: 2,
};

export function getAgentToolTier(
  toolName: string,
  args?: Record<string, unknown>
): AgentTier {
  if (toolName === "desktop_organize_dir" && args?.dry_run === true) {
    return 0;
  }
  if (toolName === "desktop_automation_routines" && (args?.action === "list" || !args?.action)) {
    return 0;
  }
  if (
    toolName === "desktop_browser_task" &&
    (args?.action === "click_text" ||
      args?.action === "click_element" ||
      args?.action === "fill" ||
      args?.action === "select_option" ||
      args?.action === "submit_form" ||
      args?.action === "upload_file" ||
      args?.action === "download_file" ||
      args?.action === "multi_step")
  ) {
    return 2;
  }
  if (
    toolName === "desktop_browser_task" &&
    (args?.action === "read_page" ||
      args?.action === "analyze_page" ||
      args?.action === "extract_structured" ||
      args?.action === "detect_forms" ||
      args?.action === "inspect_dom" ||
      args?.action === "list_tabs" ||
      args?.action === "screenshot")
  ) {
    return 0;
  }
  if (toolName === "desktop_window_control" && String(args?.action || "").toLowerCase() === "close") {
    return 2;
  }
  return AGENT_TOOL_TIERS[toolName] ?? 2;
}

const TOOL_TO_ENDPOINT: Record<string, string> = {
  desktop_open_app: "/open_app",
  desktop_search_apps: "/search_apps",
  desktop_check_app: "/check_app",
  desktop_open_path: "/open_path",
  desktop_list_dir: "/list_dir",
  desktop_read_file: "/read_file",
  desktop_find_files: "/find_files",
  desktop_move_path: "/move_path",
  desktop_delete_path: "/delete_path",
  desktop_write_file: "/write_file",
  desktop_organize_dir: "/organize_dir",
  desktop_web_search: "/web_search",
  desktop_open_url: "/open_url",
  desktop_screen_read: "/screen_read",
  desktop_screen_context: "/screen_context",
  desktop_screen_region: "/screen_region",
  desktop_clipboard_read: "/clipboard/read",
  desktop_clipboard_write: "/clipboard/write",
  desktop_clipboard_history: "/clipboard/history",
  desktop_type_text: "/type_text",
  desktop_press_key: "/press_key",
  desktop_click: "/mouse_click",
  desktop_scroll: "/scroll",
  desktop_browser_task: "/browser_task",
  browser_open: "/browser_task",
  browser_click: "/browser_task",
  browser_type: "/browser_task",
  browser_press: "/browser_task",
  browser_scroll: "/browser_task",
  browser_extract_text: "/browser_task",
  browser_get_page_info: "/browser_task",
  browser_get_accessibility_tree: "/browser_task",
  browser_get_tabs: "/browser_task",
  browser_switch_tab: "/browser_task",
  browser_close_tab: "/browser_task",
  browser_wait: "/browser_task",
  browser_screenshot: "/browser_task",
  browser_execute_task: "/browser_task",
  desktop_automation_routines: "/automation/routines",
  desktop_list_windows: "/list_windows",
  desktop_focus_window: "/focus_window",
  desktop_window_control: "/window/control",
  desktop_close_tab: "/close_tab",
  desktop_close_app: "/close_app",
  desktop_volume: "/volume",
  desktop_media: "/media",
  desktop_notify: "/notify",
  desktop_run_shell: "/run_shell",
  desktop_system_power: "/system_power",
};

export interface ExecutedDesktopToolOutput {
  toolResponse: Record<string, unknown>;
  action: ClientActionPayload;
  screenshotBase64?: string;
  screenshotMime?: string;
}

export async function executeDesktopToolCall(
  toolName: string,
  args: Record<string, unknown>,
  agentMeta?: { taskId?: string; stepIndex?: number; skipConfirm?: boolean; toolCallId?: string }
): Promise<ExecutedDesktopToolOutput> {
  const endpoint = TOOL_TO_ENDPOINT[toolName];
  if (!endpoint) {
    return {
      toolResponse: { ok: false, error: `Unknown desktop tool: ${toolName}` },
      action: {
        type: "desktop_action",
        title: `Desktop: ${toolName}`,
        subtitle: "Unknown tool",
        verified: false,
      },
    };
  }

  const payload: Record<string, unknown> = BROWSER_TOOL_SET.has(toolName)
    ? mapBrowserToolToPayload(toolName as BrowserIntelligenceToolName, args || {})
    : { ...(args || {}) };
  if (agentMeta?.taskId) payload._agent_task_id = agentMeta.taskId;
  if (typeof agentMeta?.stepIndex === "number") payload._agent_step = agentMeta.stepIndex;
  if (
    (toolName === "desktop_browser_task" || toolName === "desktop_automation_routines") &&
    typeof payload.steps === "string"
  ) {
    try {
      const parsedSteps = JSON.parse(payload.steps);
      if (Array.isArray(parsedSteps)) {
        payload.steps = parsedSteps;
      }
    } catch {
      // Keep original string so Python returns clean validation error
    }
  }
  if (
    (toolName === "desktop_screen_read" ||
      toolName === "desktop_screen_context" ||
      toolName === "desktop_screen_region") &&
    payload.include_image === undefined
  ) {
    payload.include_image = true;
  }

  // If desktop_click received a natural-language target_element without explicit coordinates,
  // capture the screen and locate the UI element visually via /api/vision/locate first.
  if (
    toolName === "desktop_click" &&
    typeof payload.target_element === "string" &&
    payload.target_element.trim() &&
    payload.x === undefined &&
    payload.y === undefined &&
    payload.x_pct === undefined &&
    payload.y_pct === undefined
  ) {
    const capture = await callDesktopHelper<ScreenContextCaptureResult>(
      "/screen_read",
      { include_image: true },
      { skipConfirm: true, silent: true, timeoutMs: 25000 }
    );
    if (!capture.ok || !capture.data?.image_base64) {
      return {
        toolResponse: {
          ok: false,
          offline: Boolean(capture.offline),
          error: capture.error || "Could not capture screen to locate the requested target_element.",
        },
        action: {
          type: "desktop_action",
          title: "Desktop Click Failed",
          subtitle: capture.error || "Screen capture unavailable",
          verified: false,
          desktopOffline: Boolean(capture.offline),
          desktopEndpoint: endpoint,
        },
      };
    }

    try {
      const headers = authHeadersGetter ? await authHeadersGetter() : {};
      const locateRes = await fetch(resolveApiUrl("/api/vision/locate"), {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: capture.data.image_base64,
          mimeType: capture.data.mime_type || "image/png",
          targetElement: payload.target_element.trim(),
          clickTarget: false,
        }),
      });
      const locateData = (await locateRes.json().catch(() => ({}))) as {
        ok?: boolean;
        detail?: string;
        detectedElements?: Array<{ xPct?: number; yPct?: number; label?: string }>;
        error?: string;
      };
      const firstHit = Array.isArray(locateData.detectedElements) ? locateData.detectedElements[0] : undefined;
      if (
        !locateRes.ok ||
        !locateData.ok ||
        typeof firstHit?.xPct !== "number" ||
        typeof firstHit?.yPct !== "number"
      ) {
        return {
          toolResponse: {
            ok: false,
            error:
              locateData.error ||
              locateData.detail ||
              `Could not find "${payload.target_element}" on screen.`,
          },
          action: {
            type: "desktop_action",
            title: `Element Not Found`,
            subtitle: String(payload.target_element),
            verified: false,
            desktopEndpoint: endpoint,
          },
        };
      }
      payload.x_pct = firstHit.xPct;
      payload.y_pct = firstHit.yPct;
    } catch (err: unknown) {
      return {
        toolResponse: {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to locate UI element visually.",
        },
        action: {
          type: "desktop_action",
          title: "Visual Locate Error",
          subtitle: String(payload.target_element),
          verified: false,
          desktopEndpoint: endpoint,
        },
      };
    }
  }

  // For desktop_scroll, take a fast lightweight pre-scroll screenshot fingerprint (no slow OCR)
  // so scrolling feels instant while still confirming whether the screen moved.
  let preScrollSig: string | null = null;
  if (endpoint === "/scroll") {
    const preCap = await callDesktopHelper<ScreenContextCaptureResult>(
      "/screen_read",
      { include_image: true },
      { skipConfirm: true, silent: true, timeoutMs: 2500, allowDuplicate: true }
    );
    const b64 = preCap.ok && typeof preCap.data?.image_base64 === "string" ? preCap.data.image_base64 : "";
    if (b64) {
      preScrollSig = `${b64.length}:${b64.slice(0, 64)}:${b64.slice(b64.length >> 1, (b64.length >> 1) + 64)}:${b64.slice(-64)}`;
    }
  }

  let res = await callDesktopHelper<Record<string, unknown>>(endpoint, payload, {
    skipConfirm: Boolean(agentMeta?.skipConfirm || endpoint === "/scroll"),
    toolCallId: agentMeta?.toolCallId,
  });

  // Compatibility fallback if the user's local Kali PC still runs an older mayra_desktop.py without /scroll, /close_tab, or /close_app
  if (!res.ok && /unknown endpoint/i.test(String(res.error || ""))) {
    if (endpoint === "/scroll") {
      const dir = String(payload.direction || "down").toLowerCase();
      const amt = Math.max(1, Math.min(20, Math.abs(Math.round(Number(payload.amount ?? payload.scroll_y ?? 5) || 5))));
      const scrollY = dir === "up" || dir === "top" ? amt : -amt;
      res = await callDesktopHelper<Record<string, unknown>>(
        "/mouse_click",
        {
          x_pct: typeof payload.x_pct === "number" ? payload.x_pct : 50,
          y_pct: typeof payload.y_pct === "number" ? payload.y_pct : 50,
          scroll_y: scrollY,
        },
        { skipConfirm: true, allowDuplicate: true }
      );
      if (res.ok && res.data) {
        res.data.fallback_method = "legacy_mouse_click_scroll";
      }
    } else if (endpoint === "/close_tab") {
      res = await callDesktopHelper<Record<string, unknown>>("/press_key", { key: "ctrl+w" }, { skipConfirm: true });
    } else if (endpoint === "/close_app") {
      res = await callDesktopHelper<Record<string, unknown>>(
        "/window/control",
        { action: "close", title: payload.app || payload.title || "", confirmed: Boolean(payload.confirmed) },
        { skipConfirm: Boolean(agentMeta?.skipConfirm) }
      );
    }
  }

  if (!res.ok) {
    const label = endpoint.replace("/", "").replace(/_/g, " ");
    return {
      toolResponse: {
        ok: false,
        offline: Boolean(res.offline),
        unauthorized: Boolean(res.unauthorized),
        stopped: Boolean(res.stopped),
        cancelled: Boolean(res.cancelled),
        error: res.error || "Desktop helper action failed",
        install_hint: res.offline ? "./desktop-helper/install.sh & cat ~/.config/mayra/token" : undefined,
      },
      action: {
        type: "desktop_action",
        title: res.offline
          ? "Kali Desktop Helper Offline"
          : res.stopped
            ? "Desktop Bridge Paused (Emergency Stop)"
            : res.cancelled
              ? `Cancelled: ${label}`
              : `Desktop Error: ${label}`,
        subtitle: (res.error || "Action failed").split("\n")[0],
        verified: false,
        desktopOffline: Boolean(res.offline),
        desktopEndpoint: endpoint,
      },
    };
  }

  const data = { ...(res.data || {}) };
  let screenshotBase64: string | undefined;
  let screenshotMime: string | undefined;

  if (endpoint === "/scroll") {
    await new Promise((r) => setTimeout(r, 180));
    const postCap = await callDesktopHelper<ScreenContextCaptureResult>(
      "/screen_read",
      { include_image: true },
      { skipConfirm: true, silent: true, timeoutMs: 3500, allowDuplicate: true }
    );
    if (postCap.ok) {
      const b64 = typeof postCap.data?.image_base64 === "string" ? postCap.data.image_base64 : "";
      const postSig = b64
        ? `${b64.length}:${b64.slice(0, 64)}:${b64.slice(b64.length >> 1, (b64.length >> 1) + 64)}:${b64.slice(-64)}`
        : "";
      if (preScrollSig && postSig) {
        data.scroll_verified = postSig !== preScrollSig;
        data.scroll_check_note =
          postSig !== preScrollSig
            ? "Screen pixels changed after scrolling."
            : "Screen appeared unchanged after scrolling — try focusing the scrollable pane or larger amount.";
      } else {
        data.scroll_verified = true;
        data.scroll_check_note = "Post-scroll screenshot captured.";
      }
      if (b64) {
        screenshotBase64 = b64;
        screenshotMime = typeof postCap.data?.mime_type === "string" ? postCap.data.mime_type : "image/png";
      }
    } else {
      data.scroll_verified = false;
      data.scroll_check_note = "helper_screenshot_unavailable";
    }
  }

  if (
    (endpoint === "/screen_read" ||
      endpoint === "/screen_context" ||
      endpoint === "/screen_region") &&
    typeof data.image_base64 === "string" &&
    data.image_base64
  ) {
    screenshotBase64 = data.image_base64;
    screenshotMime = typeof data.mime_type === "string" ? data.mime_type : "image/png";
    // Strip large base64 from JSON functionResponse; Gemini receives it as inlineData
    delete data.image_base64;
  }

  let title = `Kali Desktop · ${endpoint.slice(1).replace(/_/g, " ")}`;
  let subtitle = "Executed on Kali Linux";
  if (endpoint === "/open_app") {
    title = `Opened App: ${String(args.name || data.app || "")}`;
    subtitle = Array.isArray(data.command) ? `Command: ${data.command.join(" ")}` : "Launched on X11";
  } else if (endpoint === "/search_apps") {
    title = `Installed Apps (${String(data.count ?? 0)})`;
    subtitle = args.query ? `Matched "${String(args.query)}"` : "Scanned desktop & PATH";
  } else if (endpoint === "/check_app") {
    title = data.installed
      ? `Installed: ${String(data.app || args.name || "")}`
      : `Not Installed: ${String(data.app || args.name || "")}`;
    subtitle = data.installed
      ? Array.isArray(data.command)
        ? data.command.join(" ")
        : "Ready"
      : String(data.install_hint || "Missing on system");
  } else if (endpoint === "/automation/routines") {
    title = `Automation Routines (${String(args.action || "list")})`;
    subtitle = String(data.routine || `${String(data.count ?? 0)} saved`);
  } else if (endpoint === "/open_path") {
    title = `Opened Path: ${String(data.path || args.path || "")}`;
    subtitle = "Launched via xdg-open";
  } else if (endpoint === "/list_dir") {
    title = `Listed Folder: ${String(data.path || args.path || "~")}`;
    subtitle = `${String(data.count ?? 0)} item(s)`;
  } else if (endpoint === "/read_file") {
    title = `Read File: ${String(data.path || args.path || "")}`;
    subtitle = `${String(data.chars ?? 0)} chars${data.truncated ? " (truncated to 20k)" : ""}`;
  } else if (endpoint === "/find_files") {
    title = `Found Files (${String(data.count ?? 0)})`;
    subtitle = `Scanned ${String(data.scanned_files ?? 0)} files in ${String(data.root || args.root || "~")}`;
  } else if (endpoint === "/move_path") {
    title = `Moved Path`;
    subtitle = `${String(data.src || args.src || "")} -> ${String(data.dst || args.dst || "")}`;
  } else if (endpoint === "/delete_path") {
    title = `Moved to MAYRA Trash`;
    subtitle = `${String(data.original_path || args.path || "")} (Undoable)`;
  } else if (endpoint === "/write_file") {
    title = `${data.append ? "Appended" : "Saved"} File: ${String(data.path || args.path || "")}`;
    subtitle = `${String(data.chars ?? 0)} chars written`;
  } else if (endpoint === "/organize_dir") {
    title = data.dry_run
      ? `Organize Preview (${String(data.count ?? 0)} files)`
      : `Organized Folder (${String(data.moved_count ?? 0)} moved)`;
    subtitle = String(data.path || args.path || "~/Downloads");
  } else if (endpoint === "/web_search") {
    title = `Browser Search: ${String(args.query || "")}`;
    subtitle = String(data.url || "Opened search in browser");
  } else if (endpoint === "/open_url") {
    title = `Opened URL`;
    subtitle = String(data.url || args.url || "");
  } else if (endpoint === "/screen_read" || endpoint === "/screen_context" || endpoint === "/screen_region") {
    const winTitle = String(data.active_window_title || "").trim();
    title =
      endpoint === "/screen_region"
        ? `Region Capture & Vision (${String(data.tool || "slop")})`
        : endpoint === "/screen_context"
          ? `Screen Context & Vision (${String(data.tool || "scrot")})`
          : `Screen OCR & Vision (${String(data.tool || "scrot")})`;
    const ocrLen = String(data.text || "").trim().length;
    subtitle = [winTitle ? `Window: ${winTitle}` : "", ocrLen > 0 ? `OCR ${ocrLen} chars` : "Screenshot captured"]
      .filter(Boolean)
      .join(" · ");
  } else if (endpoint === "/clipboard/read") {
    title = "Read Kali Clipboard";
    subtitle = `${String(data.chars ?? 0)} chars (secret-checked)`;
  } else if (endpoint === "/clipboard/write") {
    title = "Copied to Kali Clipboard";
    subtitle = `${String(data.chars ?? 0)} chars written`;
  } else if (endpoint === "/clipboard/history") {
    title = args.action === "clear" ? "Cleared Clipboard History" : "Listed Clipboard History";
    subtitle =
      args.action === "clear"
        ? `Removed ${String(data.cleared ?? 0)} local entries`
        : `${String(data.count ?? 0)} non-secret entries`;
  } else if (endpoint === "/type_text") {
    const isUnverified = data.status === "unverified" || data.unverified === true || data.verified_text === false;
    title = `Typed Text (${String(data.typed_chars ?? 0)} chars)`;
    subtitle = isUnverified
      ? `Unverified (${String(data.verification_method || "not confirmed")}) — not retyped`
      : `Verified via ${String(data.verification_method || "screen check")}`;
  } else if (endpoint === "/press_key") {
    title = `Pressed Key: ${String(args.key || "")}`;
    subtitle = "Executed on desktop";
  } else if (endpoint === "/mouse_click") {
    title = Number(args.scroll_y || 0) !== 0
      ? `Scrolled Screen (${String(args.scroll_y)})`
      : `Clicked ${args.target_element ? String(args.target_element) : `(${String(data.x ?? args.x ?? "")}, ${String(data.y ?? args.y ?? "")})`}`;
    subtitle = `Screen pos (${String(data.x ?? "")}, ${String(data.y ?? "")}) · ${String(data.button || "left")}`;
  } else if (endpoint === "/scroll") {
    const dir = String(data.direction || args.direction || "down");
    const ver = data.scroll_verified === true ? "verified moved" : "unconfirmed";
    title = `Scrolled ${dir}`;
    subtitle = `${String(data.scroll_check_note || ver)}`;
  } else if (endpoint === "/browser_task") {
    title = `Browser Task: ${String(args.action || "open_url")}`;
    subtitle = String(data.url || args.url || args.query || data.title || "Executed in browser");
  } else if (endpoint === "/list_windows") {
    title = `Desktop Windows (${String(data.count ?? 0)})`;
    subtitle = "Enumerated via wmctrl";
  } else if (endpoint === "/focus_window") {
    title = `Focused Window: ${String(data.focused || "")}`;
    subtitle = "Activated via wmctrl";
  } else if (endpoint === "/volume") {
    title = `Volume: ${String(args.action || "")}`;
    subtitle = String(data.volume || data.mute || "Updated audio sink");
  } else if (endpoint === "/media") {
    title = `Media: ${String(args.action || "")}`;
    subtitle = String(data.metadata || data.status || "Sent to playerctl");
  } else if (endpoint === "/notify") {
    title = `Notification Sent`;
    subtitle = String(args.message || "");
  } else if (endpoint === "/run_shell") {
    title = `Shell: ${String(args.command || "").slice(0, 48)}`;
    subtitle = `Exit code ${String(data.returncode ?? 0)}${data.truncated ? " (truncated)" : ""}`;
  }

  return {
    toolResponse: data,
    action: {
      type: "desktop_action",
      title,
      subtitle,
      verified: true,
      desktopEndpoint: endpoint,
    },
    screenshotBase64,
    screenshotMime,
  };
}
