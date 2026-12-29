/**
 * Safe browser-side client & fallback helpers for MAYRA Visual Desktop Intelligence.
 * Communicates with the optional standalone local visual runtime (127.0.0.1:8771)
 * ONLY when running on a local HTTP origin (avoids mixed-content errors on HTTPS cloud previews),
 * and falls back honestly with "Unavailable" sensor values when the local helper is absent.
 */

import {
  DEFAULT_VISUAL_SETTINGS,
  VISUAL_SETTINGS_STORAGE_KEY,
  type HonestSystemMetrics,
  type ParsedVoiceIntent,
  type VisualFeatureFlags,
  type VisualFeatureKey,
} from "../types/visualIntelligence";

export const VISUAL_HELPER_BASE_URL = "http://127.0.0.1:8771";

const BLOCKED_COMMAND_RE =
  /\b(delete\s+all|rm\s+-rf|format\s+disk|wipe|password|passwd|cvv|credit\s+card|bank\s+otp|captcha|bypass\s+auth|purchase|checkout|pay\s+now|place\s+order|sudo\s+rm)\b/i;

const CONFIRM_ACTION_SET = new Set([
  "click",
  "double_click",
  "type_text",
  "send_message",
  "submit_form",
  "close_window",
  "file_move",
]);

export function canReachLocalHelperFromBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  const isLocalHost = host === "127.0.0.1" || host === "localhost" || host === "::1";
  // Avoid HTTPS -> HTTP mixed-content blocks on cloud preview origins.
  return isLocalHost && window.location.protocol === "http:";
}

export function loadVisualSettings(): VisualFeatureFlags {
  if (typeof window === "undefined") {
    return { ...DEFAULT_VISUAL_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(VISUAL_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VISUAL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VisualFeatureFlags>;
    const merged: VisualFeatureFlags = { ...DEFAULT_VISUAL_SETTINGS };
    (Object.keys(DEFAULT_VISUAL_SETTINGS) as VisualFeatureKey[]).forEach((key) => {
      if (typeof parsed[key] === "boolean") {
        merged[key] = parsed[key] as boolean;
      }
    });
    return merged;
  } catch {
    return { ...DEFAULT_VISUAL_SETTINGS };
  }
}

export function saveVisualSettings(next: VisualFeatureFlags): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VISUAL_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 1400,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function syncFeatureToggleToHelper(
  key: VisualFeatureKey,
  enabled: boolean,
): Promise<{ synced: boolean; mode: "helper" | "browser"; error?: string }> {
  if (!canReachLocalHelperFromBrowser()) {
    return { synced: false, mode: "browser" };
  }
  const resp = await fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(
    `${VISUAL_HELPER_BASE_URL}/visual/feature`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, enabled }),
    },
    1200,
  );
  if (!resp) {
    return { synced: false, mode: "browser" };
  }
  return { synced: Boolean(resp.ok), mode: "helper", error: resp.error };
}

export async function fetchHonestMetrics(): Promise<HonestSystemMetrics> {
  const networkOnline =
    typeof navigator !== "undefined" && typeof navigator.onLine === "boolean"
      ? navigator.onLine
        ? "Online"
        : "Offline"
      : "Unavailable";

  if (!canReachLocalHelperFromBrowser()) {
    return {
      cpuPercent: "Unavailable",
      ramPercent: "Unavailable",
      diskPercent: "Unavailable",
      diskFreeGb: "Unavailable",
      gpuPercent: "Unavailable",
      gpuTempC: "Unavailable",
      cpuTempC: "Unavailable",
      networkStatus: networkOnline,
      helperConnected: false,
      displaySession: "Browser Mode (HTTPS)",
    };
  }

  const data = await fetchJsonWithTimeout<{
    ok?: boolean;
    system?: {
      cpu_percent?: number | "Unavailable";
      ram_percent?: number | "Unavailable";
      disk_percent?: number | "Unavailable";
      disk_free_gb?: number | "Unavailable";
      cpu_temp_c?: number | "Unavailable";
      network_status?: string;
    };
    gpu?: {
      usage_percent?: number | "Unavailable";
      temperature_c?: number | "Unavailable";
    };
    display?: { session?: string };
  }>(`${VISUAL_HELPER_BASE_URL}/visual/status`, { method: "GET" }, 1400);

  if (!data || !data.ok) {
    return {
      cpuPercent: "Unavailable",
      ramPercent: "Unavailable",
      diskPercent: "Unavailable",
      diskFreeGb: "Unavailable",
      gpuPercent: "Unavailable",
      gpuTempC: "Unavailable",
      cpuTempC: "Unavailable",
      networkStatus: networkOnline,
      helperConnected: false,
      displaySession: "Browser Mode",
    };
  }

  return {
    cpuPercent: data.system?.cpu_percent ?? "Unavailable",
    ramPercent: data.system?.ram_percent ?? "Unavailable",
    diskPercent: data.system?.disk_percent ?? "Unavailable",
    diskFreeGb: data.system?.disk_free_gb ?? "Unavailable",
    gpuPercent: data.gpu?.usage_percent ?? "Unavailable",
    gpuTempC: data.gpu?.temperature_c ?? "Unavailable",
    cpuTempC: data.system?.cpu_temp_c ?? "Unavailable",
    networkStatus: data.system?.network_status || networkOnline,
    helperConnected: true,
    displaySession: data.display?.session || "Unavailable",
  };
}

/** Lightweight client-side parser mirroring Python VoiceCommandRouter safety rules. */
export function previewVoiceIntent(raw: string): ParsedVoiceIntent {
  const text = raw.trim();
  const low = text.toLowerCase();
  if (!low) {
    return { intent: "unknown", action: "none", target: "", confidence: 0, safety: "allow" };
  }

  if (BLOCKED_COMMAND_RE.test(low)) {
    return {
      intent: "sensitive_action",
      action: "blocked",
      target: text,
      confidence: 0.9,
      safety: "blocked",
      reason: "Blocked by MAYRA safety policy.",
    };
  }

  let intent = "fallback_chat";
  let action = "pass_through";
  let target = text;
  let confidence = 0.5;

  if (/\b(hud|mini\s*hud|status\s*bar)\b/.test(low)) {
    intent = "hud_toggle";
    action = /\b(hide|close|band|off)\b/.test(low) ? "hide_hud" : "show_hud";
    target = "mini_hud";
    confidence = 0.94;
  } else if (/\b(test\s+cursor|show\s+cursor|cursor\s+dikhao)\b/.test(low)) {
    intent = "visual_point";
    action = "test_cursor";
    target = "cursor_demo";
    confidence = 0.95;
  } else if (/\b(hide\s+cursor|cursor\s+band|cursor\s+hide|clear\s+overlay)\b/.test(low)) {
    intent = "visual_clear";
    action = "clear_overlay";
    target = "overlay";
    confidence = 0.94;
  } else if (/\b(scroll|niche|neeche|upar|top|bottom)\b/.test(low)) {
    intent = "scroll";
    action = "scroll";
    if (/\b(top|sabse\s+upar)\b/.test(low)) target = "top";
    else if (/\b(bottom|sabse\s+niche|sabse\s+neeche)\b/.test(low)) target = "bottom";
    else if (/\b(up|upar)\b/.test(low)) target = "up";
    else target = "down";
    confidence = 0.92;
  } else if (/\b(highlight|point\s+to|dikhao|dikha|kahan\s+hai|where\s+is|explain|samjhao)\b/.test(low)) {
    const isExplain = /\b(explain|samjhao)\b/.test(low);
    intent = isExplain ? "visual_explain" : "visual_point";
    action = isExplain ? "explain_screen" : "point_to_element";
    target = text
      .replace(/\b(highlight|point\s+to|dikhao|dikha|kahan\s+hai|where\s+is|explain|samjhao|ko|mujhe|ye|yeh)\b/gi, "")
      .trim() || "active_screen";
    confidence = 0.89;
  } else if (/\b(close\s+window|window\s+close|band\s+karo\s+window)\b/.test(low)) {
    intent = "window_control";
    action = "close_window";
    target = "active_window";
    confidence = 0.9;
  } else if (/\b(open|kholo|launch|start)\b/.test(low)) {
    intent = "open_target";
    action = "open";
    target = text.replace(/\b(open|kholo|launch|start|karo)\b/gi, "").trim() || text;
    confidence = 0.87;
  } else if (/\b(click|dabao)\b/.test(low)) {
    intent = "ui_click";
    action = "click";
    target = text;
    confidence = 0.68;
  }

  if (action === "click" && confidence < 0.72) {
    return {
      intent,
      action,
      target,
      confidence,
      safety: "blocked",
      reason: "Confidence below safe threshold (0.72); use AI Cursor highlight instead.",
    };
  }

  if (CONFIRM_ACTION_SET.has(action)) {
    return {
      intent,
      action,
      target,
      confidence,
      safety: "confirm",
      reason: `User confirmation required before '${action}'.`,
    };
  }

  return { intent, action, target, confidence, safety: "allow" };
}
