/**
 * MAYRA AI — Official Gmail OAuth Metadata Alert Bridge & WhatsApp Web Alert Helper
 *
 * Strictly least-privilege & free-first:
 * - Reads ONLY Gmail metadata using client-side in-memory OAuth token (gmail.readonly)
 * - Polls at >= 120s interval and automatically pauses during active voice calls
 * - WhatsApp uses browser/Web alert notifications ONLY (NO scraping or unofficial automation)
 */

import { getWorkspaceAccessTokenSync } from "./workspaceAuth";

export interface PriorityEmailAlert {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  date: string;
  priority: "urgent" | "important" | "normal";
}

export interface NotificationBridgePrefs {
  gmailPollingEnabled: boolean;
  pollIntervalSec: number; // enforced >= 120
  priorityKeywords: string[];
  whatsappWebAlertsEnabled: boolean;
}

const PREFS_KEY = "mayra_notif_bridge_prefs_v1";
export const MIN_GMAIL_POLL_SECONDS = 120;

export const DEFAULT_BRIDGE_PREFS: NotificationBridgePrefs = {
  gmailPollingEnabled: false,
  pollIntervalSec: 180,
  priorityKeywords: ["urgent", "important", "interview", "deadline", "otp", "security", "invoice"],
  whatsappWebAlertsEnabled: false,
};

export function loadBridgePrefs(): NotificationBridgePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_BRIDGE_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationBridgePrefs>;
    return {
      gmailPollingEnabled: Boolean(parsed.gmailPollingEnabled),
      pollIntervalSec: Math.max(MIN_GMAIL_POLL_SECONDS, Number(parsed.pollIntervalSec || 180)),
      priorityKeywords: Array.isArray(parsed.priorityKeywords) && parsed.priorityKeywords.length > 0
        ? parsed.priorityKeywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
        : DEFAULT_BRIDGE_PREFS.priorityKeywords,
      whatsappWebAlertsEnabled: Boolean(parsed.whatsappWebAlertsEnabled),
    };
  } catch {
    return DEFAULT_BRIDGE_PREFS;
  }
}

export function saveBridgePrefs(prefs: NotificationBridgePrefs): void {
  try {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        ...prefs,
        pollIntervalSec: Math.max(MIN_GMAIL_POLL_SECONDS, prefs.pollIntervalSec),
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function classifyAlertPriority(subject: string, snippet: string, keywords: string[]): PriorityEmailAlert["priority"] {
  const hay = `${subject} ${snippet}`.toLowerCase();
  if (/\b(urgent|asap|security alert|action required|deadline|interview)\b/i.test(hay)) return "urgent";
  if (keywords.some((kw) => kw && hay.includes(kw.toLowerCase()))) return "important";
  return "normal";
}

export async function pollUnreadPriorityGmail(params: {
  voiceCallActive: boolean;
  keywords?: string[];
  maxResults?: number;
}): Promise<{ ok: boolean; paused?: boolean; alerts: PriorityEmailAlert[]; error?: string }> {
  if (params.voiceCallActive) {
    return { ok: true, paused: true, alerts: [] };
  }
  const token = getWorkspaceAccessTokenSync();
  if (!token) {
    return {
      ok: false,
      alerts: [],
      error: "Gmail OAuth not connected in this session. Connect Google Gmail (readonly) first.",
    };
  }

  const maxRes = Math.max(1, Math.min(10, params.maxResults || 5));
  const keywords = params.keywords || DEFAULT_BRIDGE_PREFS.priorityKeywords;
  try {
    const listRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent("is:unread newer_than:2d")}&maxResults=${maxRes}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!listRes.ok) {
      return { ok: false, alerts: [], error: `Gmail API HTTP ${listRes.status}` };
    }
    const listJson = (await listRes.json()) as { messages?: Array<{ id: string }> };
    const ids = (listJson.messages || []).map((m) => m.id).slice(0, maxRes);
    const alerts: PriorityEmailAlert[] = [];

    for (const id of ids) {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!msgRes.ok) continue;
      const msg = (await msgRes.json()) as {
        id: string;
        snippet?: string;
        payload?: { headers?: Array<{ name: string; value: string }> };
      };
      const hdrs = msg.payload?.headers || [];
      const getH = (n: string) => hdrs.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || "";
      const subject = getH("Subject") || "(No Subject)";
      const from = getH("From") || "Unknown";
      const date = getH("Date") || "";
      const snippet = (msg.snippet || "").slice(0, 180);
      alerts.push({
        id: msg.id,
        from,
        subject,
        snippet,
        date,
        priority: classifyAlertPriority(subject, snippet, keywords),
      });
    }

    return { ok: true, alerts };
  } catch (err) {
    return { ok: false, alerts: [], error: err instanceof Error ? err.message : String(err) };
  }
}

export function openWhatsAppWebSafely(): void {
  if (typeof window !== "undefined") {
    window.open("https://web.whatsapp.com", "_blank", "noopener,noreferrer");
  }
}
