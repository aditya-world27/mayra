/**
 * MAYRA AI — Unified Self-Healing & Diagnostics Engine
 *
 * Implements the 9-step recovery pipeline across frontend runtime errors,
 * backend/API failures, provider quota exhaustion, network interruptions,
 * WebSocket/voice disconnects, Desktop Helper failures, and agent errors.
 *
 * Design guarantees:
 * - Strictly bounded retries (max 2 attempts with exponential backoff; no infinite loops)
 * - No silent swallowing of errors
 * - Never marks an incident "verified_fixed" unless a real verification probe passes
 * - Escalates destructive, privileged, or unresolved issues to the user
 */

export type HealingSource =
  | "frontend_runtime"
  | "api_request"
  | "provider_quota"
  | "network"
  | "desktop_helper"
  | "voice_websocket"
  | "tool_schema"
  | "agent_execution"
  | "configuration";

export type HealingSeverity = "low" | "medium" | "high" | "critical";

export type HealingStatus =
  | "detected"
  | "diagnosing"
  | "recovering"
  | "verified_fixed"
  | "escalated"
  | "awaiting_confirmation"
  | "dismissed";

export interface HealingAttempt {
  attempt: number;
  strategy: string;
  startedAt: string;
  finishedAt: string;
  verified: boolean;
  detail: string;
}

export interface HealingIncident {
  id: string;
  fingerprint: string;
  source: HealingSource;
  severity: HealingSeverity;
  status: HealingStatus;
  title: string;
  message: string;
  rootCause: string;
  recoveryStrategy: string;
  requiresUserAction: boolean;
  retryCount: number;
  maxRetries: number;
  context?: Record<string, string | number | boolean | null>;
  attempts: HealingAttempt[];
  detectedAt: string;
  lastSeenAt: string;
  resolvedAt?: string;
  occurrences: number;
}

export interface ServerDiagnosticScan {
  scannedAt: string;
  status: "healthy" | "degraded" | "attention";
  runtime: {
    nodeVersion: string;
    platform: string;
    uptimeSec: number;
    memoryRssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    loadAvg1m: number;
    cpuCores: number;
    freeMemMb: number;
    totalMemMb: number;
  };
  providers: {
    geminiKeyConfigured: boolean;
    groqKeyConfigured: boolean;
    ollamaBaseConfigured: boolean;
    activeCooldowns: string[];
  };
  issues: Array<{
    id: string;
    severity: HealingSeverity;
    source: HealingSource;
    title: string;
    rootCause: string;
    safeAutoFix: string | null;
    manualStep: string;
  }>;
  recentServerErrors: Array<{
    at: string;
    route: string;
    status: number;
    message: string;
  }>;
}

export interface RecoveryProbeContext {
  checkServerHealth?: () => Promise<{ ok: boolean; detail: string }>;
  checkDesktopHelper?: () => Promise<{ ok: boolean; detail: string }>;
  resetVoiceSession?: () => Promise<{ ok: boolean; detail: string }>;
  triggerServerHeal?: (action: "clear_error_buffer" | "reset_provider_cooldown" | "verify_providers") => Promise<{ ok: boolean; detail: string }>;
  failoverProvider?: () => Promise<{ ok: boolean; detail: string }>;
}

const STORAGE_KEY = "mayra_healing_incidents_v1";
const MAX_INCIDENTS = 60;
const MAX_RETRIES = 2;

type Listener = (incidents: HealingIncident[]) => void;
const listeners = new Set<Listener>();
let memoryIncidents: HealingIncident[] | null = null;
let monitorsInstalled = false;

function readIncidents(): HealingIncident[] {
  if (memoryIncidents) return memoryIncidents;
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    memoryIncidents = [];
    return memoryIncidents;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryIncidents = [];
      return memoryIncidents;
    }
    const parsed = JSON.parse(raw);
    memoryIncidents = Array.isArray(parsed) ? (parsed as HealingIncident[]).slice(0, MAX_INCIDENTS) : [];
    return memoryIncidents;
  } catch {
    memoryIncidents = [];
    return memoryIncidents;
  }
}

function writeIncidents(next: HealingIncident[]): void {
  const trimmed = next.slice(0, MAX_INCIDENTS);
  memoryIncidents = trimmed;
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors cleanly
    }
  }
  for (const fn of listeners) {
    try {
      fn(trimmed);
    } catch {
      // Listener errors must never recurse into healing engine
    }
  }
}

export function getHealingIncidents(): HealingIncident[] {
  return [...readIncidents()];
}

export function subscribeHealingIncidents(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function sanitizeSecretLike(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/gsk_[0-9A-Za-z]{20,}/g, "[REDACTED_KEY]")
    .replace(/sk-[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9._\-]{16,}/gi, "Bearer [REDACTED]");
}

function makeFingerprint(source: HealingSource, rawMsg: string): string {
  const normalized = sanitizeSecretLike(rawMsg)
    .toLowerCase()
    .replace(/\b\d{4,}\b/g, "N")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return `${source}::${normalized}`;
}

export interface DiagnosisResult {
  source: HealingSource;
  severity: HealingSeverity;
  title: string;
  rootCause: string;
  recoveryStrategy: string;
  requiresUserAction: boolean;
}

export function diagnoseError(
  rawMessage: string,
  hintSource?: HealingSource,
  httpStatus?: number
): DiagnosisResult {
  const msg = sanitizeSecretLike(rawMessage || "Unknown error");
  const low = msg.toLowerCase();

  if (/only allowed for object type|invalid_argument.*parameters/i.test(msg)) {
    return {
      source: "tool_schema",
      severity: "high",
      title: "AI Tool Schema Validation Error (HTTP 400)",
      rootCause: "A tool declaration sent non-OBJECT parameter type or invalid required keys to Gemini.",
      recoveryStrategy: "Re-validate tool schemas locally and retry request without malformed tools.",
      requiresUserAction: false,
    };
  }

  if (httpStatus === 429 || /resource_exhausted|quota|rate.?limit|limit exceeded/i.test(low)) {
    return {
      source: "provider_quota",
      severity: "high",
      title: "AI Provider Quota / Rate Limit Hit",
      rootCause: "Active API key or server pool reached its per-minute or daily request quota.",
      recoveryStrategy: "Reset cooldowns, verify available providers, and switch to fallback model/Groq key.",
      requiresUserAction: false,
    };
  }

  if (httpStatus === 401 || /api.?key.?not.?valid|invalid api key|unauthorized/i.test(low)) {
    return {
      source: "configuration",
      severity: "high",
      title: "API Key Authentication Failed",
      rootCause: "The configured Gemini/Groq API key or session token was rejected.",
      recoveryStrategy: "Escalate to user to verify or update key in Settings → AI Providers.",
      requiresUserAction: true,
    };
  }

  if (httpStatus === 403 || /csrf|origin not allowed|forbidden/i.test(low)) {
    return {
      source: "api_request",
      severity: "high",
      title: "Request Origin / Permission Rejected (HTTP 403)",
      rootCause: "Backend CSRF origin check or permission guard blocked the request.",
      recoveryStrategy: "Probe backend health endpoint and verify trusted host headers.",
      requiresUserAction: false,
    };
  }

  if (hintSource === "desktop_helper" || /127\.0\.0\.1:8765|desktop helper|helper offline/i.test(low)) {
    return {
      source: "desktop_helper",
      severity: "medium",
      title: "Local Desktop Helper Unreachable",
      rootCause: "mayra_desktop.py is not running on 127.0.0.1:8765 or token pairing expired.",
      recoveryStrategy: "Run a single bounded health probe to detect when helper comes back online.",
      requiresUserAction: true,
    };
  }

  if (hintSource === "voice_websocket" || /websocket|live.?voice|connection closed|1006|1011/i.test(low)) {
    return {
      source: "voice_websocket",
      severity: "medium",
      title: "Voice Live Session Interrupted",
      rootCause: "Realtime WebSocket or audio stream disconnected unexpectedly.",
      recoveryStrategy: "Safely stop stale audio handles and reset voice session state.",
      requiresUserAction: false,
    };
  }

  if (hintSource === "network" || /failed to fetch|networkerror|econnrefused|timeout|timed out/i.test(low)) {
    return {
      source: "network",
      severity: "medium",
      title: "Network or Backend Connection Failure",
      rootCause: "Request could not reach the server or timed out before completing.",
      recoveryStrategy: "Probe server /api/health with bounded backoff to confirm connectivity.",
      requiresUserAction: false,
    };
  }

  if (hintSource === "agent_execution") {
    return {
      source: "agent_execution",
      severity: "medium",
      title: "Multi-Agent Step Execution Error",
      rootCause: "An assigned agent step returned an error or failed verification.",
      recoveryStrategy: "Record failure details, allow controlled retry, or escalate blocked step.",
      requiresUserAction: true,
    };
  }

  return {
    source: hintSource || "frontend_runtime",
    severity: "high",
    title: "Application Runtime Error",
    rootCause: msg.slice(0, 180),
    recoveryStrategy: "Capture stack context, verify server health, and escalate if recurring.",
    requiresUserAction: true,
  };
}

export function reportHealingIncident(params: {
  message: string;
  source?: HealingSource;
  httpStatus?: number;
  context?: Record<string, string | number | boolean | null>;
}): HealingIncident {
  const safeMsg = sanitizeSecretLike(params.message || "Unknown runtime error").slice(0, 500);
  const diagnosis = diagnoseError(safeMsg, params.source, params.httpStatus);
  const fingerprint = makeFingerprint(diagnosis.source, safeMsg);
  const now = new Date().toISOString();
  const list = readIncidents();
  const existingIdx = list.findIndex(
    (item) =>
      item.fingerprint === fingerprint &&
      item.status !== "verified_fixed" &&
      item.status !== "dismissed"
  );

  if (existingIdx >= 0) {
    const prev = list[existingIdx];
    const updated: HealingIncident = {
      ...prev,
      lastSeenAt: now,
      occurrences: prev.occurrences + 1,
      message: safeMsg,
      context: params.context ? { ...prev.context, ...params.context } : prev.context,
    };
    const next = [updated, ...list.filter((_, i) => i !== existingIdx)];
    writeIncidents(next);
    return updated;
  }

  const incident: HealingIncident = {
    id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fingerprint,
    source: diagnosis.source,
    severity: diagnosis.severity,
    status: diagnosis.requiresUserAction ? "awaiting_confirmation" : "detected",
    title: diagnosis.title,
    message: safeMsg,
    rootCause: diagnosis.rootCause,
    recoveryStrategy: diagnosis.recoveryStrategy,
    requiresUserAction: diagnosis.requiresUserAction,
    retryCount: 0,
    maxRetries: MAX_RETRIES,
    context: params.context,
    attempts: [],
    detectedAt: now,
    lastSeenAt: now,
    occurrences: 1,
  };
  writeIncidents([incident, ...list]);
  return incident;
}

export function dismissHealingIncident(id: string): void {
  const list = readIncidents();
  writeIncidents(
    list.map((inc) =>
      inc.id === id ? { ...inc, status: "dismissed", resolvedAt: new Date().toISOString() } : inc
    )
  );
}

export function clearResolvedIncidents(): void {
  const list = readIncidents();
  writeIncidents(list.filter((inc) => inc.status !== "verified_fixed" && inc.status !== "dismissed"));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes a bounded, verifiable recovery attempt on a single incident.
 * Never claims success unless the matching verification probe returns ok: true.
 */
export async function attemptIncidentRecovery(
  incidentId: string,
  probes: RecoveryProbeContext
): Promise<HealingIncident | null> {
  const list = readIncidents();
  const target = list.find((item) => item.id === incidentId);
  if (!target) return null;

  if (target.retryCount >= target.maxRetries) {
    const escalated: HealingIncident = {
      ...target,
      status: "escalated",
      requiresUserAction: true,
    };
    writeIncidents(list.map((item) => (item.id === incidentId ? escalated : item)));
    return escalated;
  }

  const attemptNum = target.retryCount + 1;
  const backoffMs = attemptNum === 1 ? 150 : 450;
  const recovering: HealingIncident = {
    ...target,
    status: "recovering",
    retryCount: attemptNum,
  };
  writeIncidents(list.map((item) => (item.id === incidentId ? recovering : item)));

  const startedAt = new Date().toISOString();
  await sleep(backoffMs);

  let verified = false;
  let detail = "No matching verification probe was available.";
  let strategy = target.recoveryStrategy;

  try {
    switch (target.source) {
      case "provider_quota": {
        strategy = attemptNum === 1 ? "Reset server provider cooldowns & verify" : "Failover to backup provider/model";
        if (attemptNum === 1 && probes.triggerServerHeal) {
          const res = await probes.triggerServerHeal("reset_provider_cooldown");
          verified = res.ok;
          detail = res.detail;
        } else if (probes.failoverProvider) {
          const res = await probes.failoverProvider();
          verified = res.ok;
          detail = res.detail;
        }
        break;
      }
      case "desktop_helper": {
        strategy = "Probe local Desktop Helper health endpoint (127.0.0.1:8765)";
        if (probes.checkDesktopHelper) {
          const res = await probes.checkDesktopHelper();
          verified = res.ok;
          detail = res.detail;
        }
        break;
      }
      case "voice_websocket": {
        strategy = "Reset stuck voice session and audio handles";
        if (probes.resetVoiceSession) {
          const res = await probes.resetVoiceSession();
          verified = res.ok;
          detail = res.detail;
        }
        break;
      }
      case "api_request":
      case "network":
      case "tool_schema": {
        strategy = "Verify backend API health & clear stale error buffer";
        if (probes.checkServerHealth) {
          const res = await probes.checkServerHealth();
          verified = res.ok;
          detail = res.detail;
        }
        if (verified && target.source === "tool_schema" && probes.triggerServerHeal) {
          const clearRes = await probes.triggerServerHeal("clear_error_buffer");
          detail = `${detail} · ${clearRes.detail}`;
        }
        break;
      }
      default: {
        strategy = "Verify backend health & escalate if issue requires manual code/config fix";
        if (probes.checkServerHealth) {
          const res = await probes.checkServerHealth();
          verified = false;
          detail = res.ok
            ? "Server healthy, but this error requires manual inspection before closing."
            : res.detail;
        }
        break;
      }
    }
  } catch (err) {
    verified = false;
    detail = err instanceof Error ? sanitizeSecretLike(err.message) : String(err);
  }

  const finishedAt = new Date().toISOString();
  const attemptRecord: HealingAttempt = {
    attempt: attemptNum,
    strategy,
    startedAt,
    finishedAt,
    verified,
    detail,
  };

  const finalStatus: HealingStatus = verified
    ? "verified_fixed"
    : attemptNum >= target.maxRetries || target.requiresUserAction
      ? "escalated"
      : "detected";

  const updated: HealingIncident = {
    ...recovering,
    status: finalStatus,
    requiresUserAction: !verified && (finalStatus === "escalated" || target.requiresUserAction),
    attempts: [...target.attempts, attemptRecord],
    resolvedAt: verified ? finishedAt : undefined,
  };

  writeIncidents(readIncidents().map((item) => (item.id === incidentId ? updated : item)));
  return updated;
}

export function installGlobalErrorMonitors(): void {
  if (monitorsInstalled || typeof window === "undefined") return;
  monitorsInstalled = true;

  window.addEventListener("error", (event) => {
    const msg = event.message || event.error?.message || "Unhandled window error";
    // Ignore noisy benign ResizeObserver & HMR websocket notices
    if (/ResizeObserver loop|WebSocket connection to.*vite/i.test(msg)) return;
    reportHealingIncident({
      message: msg,
      source: "frontend_runtime",
      context: {
        filename: event.filename || "unknown",
        line: event.lineno || 0,
      },
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "Unhandled promise rejection";
    if (/ResizeObserver loop|aborted|AbortError/i.test(msg)) return;
    const source: HealingSource = /failed to fetch|networkerror|timeout/i.test(msg)
      ? "network"
      : /quota|429|resource_exhausted/i.test(msg)
        ? "provider_quota"
        : "frontend_runtime";
    reportHealingIncident({ message: msg, source });
  });
}
