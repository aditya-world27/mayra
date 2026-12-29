import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  Flag,
  HelpCircle,
  Keyboard,
  LifeBuoy,
  Mail,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Rocket,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Users,
} from "lucide-react";
import type {
  KeyboardShortcutMap,
  LanguageId,
  ProviderId,
  SupportTicket,
  SystemAnnouncement,
  ThemeId,
  UserAccount,
} from "../types/mayra";
import { useAuth } from "../lib/authContext";
import { readJsonSafe } from "../lib/http";

interface HelpFeedbackViewProps {
  shortcuts: KeyboardShortcutMap;
  onOpenAuthModal: () => void;
  onReplayOnboarding: () => void;
  currentTheme?: ThemeId;
  currentLanguage?: LanguageId;
  currentProvider?: ProviderId;
  geminiConfigured?: boolean;
  groqConfigured?: boolean;
}

const FAQ_ITEMS = [
  {
    q: "How are my Gemini and Groq API keys stored?",
    a: "Your Bring-Your-Own-Keys (BYOK) are encrypted on the server using AES-256-GCM before storage in Cloud SQL PostgreSQL. They are never saved in browser localStorage and never returned to the frontend except in masked form (e.g. AIza...1234).",
  },
  {
    q: "Why does email verification or password reset show a Dev Preview Code?",
    a: "When SMTP_HOST is not configured on the server, MAYRA runs in explicit Development Preview Mode so local verification and password recovery can still be tested. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in the environment for live SMTP email delivery.",
  },
  {
    q: "How do usage quotas work?",
    a: "Every user account has server-enforced daily (24h) and monthly (30d) AI request limits tracked in Settings → Usage & Quotas. Administrators can customize individual limits in the Admin Control Center.",
  },
  {
    q: "Can another user see my chats, memories, or files?",
    a: "No. Every user's workspace, memories, projects, chat sessions, BYOK keys, desktop pairings, and support tickets are isolated by authenticated user ID on the backend. Even administrators cannot view private chat logs or API keys.",
  },
  {
    q: "How do I connect my Linux Desktop Companion safely?",
    a: "Open Settings → Desktop Automation, generate a one-time pairing token, and launch the local Python companion agent on your Linux workstation. Unpaired users operate in strict per-user cloud sandboxes.",
  },
];

export const HelpFeedbackView: React.FC<HelpFeedbackViewProps> = ({
  shortcuts,
  onOpenAuthModal,
  onReplayOnboarding,
  currentTheme = "obsidian-luxe",
  currentLanguage = "English",
  currentProvider = "gemini",
  geminiConfigured = false,
  groqConfigured = false,
}) => {
  const { account, getAuthHeaders, emailDeliveryMode } = useAuth();
  const [section, setSection] = useState<"guide" | "docs" | "faq" | "tickets" | "contact">("guide");
  const [faqQuery, setFaqQuery] = useState("");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("general");
  const [message, setMessage] = useState("");
  const [attachSanitizedDiag, setAttachSanitizedDiag] = useState(false);
  const [showDiagPreview, setShowDiagPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sanitizedDiagnosticPreview = useMemo(
    () => ({
      viewport: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : "unknown",
      platform: typeof navigator !== "undefined" ? navigator.platform || "web" : "web",
      language: currentLanguage,
      theme: currentTheme,
      provider: currentProvider,
      geminiConfigured,
      groqConfigured,
      emailDeliveryMode,
      timestamp: new Date().toISOString().slice(0, 16),
    }),
    [currentLanguage, currentTheme, currentProvider, geminiConfigured, groqConfigured, emailDeliveryMode]
  );

  const filteredFaq = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const loadTickets = useCallback(async () => {
    if (!account) {
      setTickets([]);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/support/tickets", {
        credentials: "include",
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as { tickets?: SupportTicket[] };
        if (Array.isArray(data.tickets)) setTickets(data.tickets);
      }
    } catch {
      // Ignore fetch errors
    }
  }, [account, getAuthHeaders]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!account) {
      onOpenAuthModal();
      return;
    }
    if (!subject.trim() || !message.trim()) {
      setError("Please enter both a subject and a detailed message.");
      return;
    }
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          category,
          message: message.trim(),
          diagnosticReport: attachSanitizedDiag ? sanitizedDiagnosticPreview : null,
          screenshotMeta: attachSanitizedDiag
            ? undefined
            : `${window.innerWidth}x${window.innerHeight}`,
        }),
      });
      const data = (await res.json()) as { ticket?: SupportTicket; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to submit ticket.");
      setSubject("");
      setMessage("");
      setAttachSanitizedDiag(false);
      setFeedback("Support ticket submitted. Track status below.");
      if (data.ticket) setTickets((prev) => [data.ticket!, ...prev]);
      setSection("tickets");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to submit ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <HelpCircle className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>Help &amp; Feedback Center</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Getting started, documentation, FAQ, bug/feature tickets with sanitized diagnostics, and support contact.
          </p>
        </div>
        <button
          type="button"
          onClick={onReplayOnboarding}
          className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>Launch 9-Step Setup Tour</span>
        </button>
      </div>

      {/* Help Center Section Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "guide", label: "Getting Started", icon: Rocket },
            { id: "docs", label: "Documentation", icon: BookOpen },
            { id: "faq", label: "FAQ", icon: HelpCircle },
            { id: "tickets", label: `Feedback & Tickets (${tickets.length})`, icon: MessageSquare },
            { id: "contact", label: "Contact & Support", icon: Mail },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
                section === item.id ? "mayra-accent-btn" : "mayra-card"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. GETTING STARTED */}
      {section === "guide" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="mayra-card p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
              <Rocket className="w-4 h-4" />
              <span>Getting Started Checklist</span>
            </h3>
            <div className="space-y-2 text-xs" style={{ color: "var(--m-muted)" }}>
              <div className="mayra-panel p-3">
                <strong style={{ color: "var(--m-text)" }}>1. Account &amp; Cloud Sync:</strong> Sign in with email/password or Google OAuth to persist conversations, memories, projects, and life goals in Cloud SQL.
              </div>
              <div className="mayra-panel p-3">
                <strong style={{ color: "var(--m-text)" }}>2. Connect AI Providers:</strong> Add personal Gemini or Groq keys (AES-256-GCM encrypted) in <em>Settings → AI Providers</em> or rely on platform defaults.
              </div>
              <div className="mayra-panel p-3">
                <strong style={{ color: "var(--m-text)" }}>3. Multilingual Voice HUD:</strong> Press <kbd className="px-1.5 py-0.5 rounded mayra-card">{shortcuts.voiceMode || "Alt+V"}</kbd> for hands-free Hindi, English, or Japanese conversation.
              </div>
              <div className="mayra-panel p-3">
                <strong style={{ color: "var(--m-text)" }}>4. 10 Workspace Modules:</strong> Track routines (My Day), goals, Pomodoro focus, Linux metrics, learning paths, and automations from the sidebar.
              </div>
            </div>
          </div>

          <div className="mayra-card p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
              <Keyboard className="w-4 h-4" />
              <span>Keyboard Shortcuts</span>
            </h3>
            <div className="space-y-2 text-xs">
              {[
                { label: "New Chat Session", keys: shortcuts.newChat || "Ctrl+N" },
                { label: "Focus Global Search", keys: shortcuts.commandPalette || "Ctrl+K" },
                { label: "Open Hands-Free Voice Mode", keys: shortcuts.voiceMode || "Alt+V" },
                { label: "Open Settings", keys: shortcuts.openSettings || "Alt+S" },
                { label: "Focus Chat Input", keys: shortcuts.focusInput || "/" },
              ].map((row) => (
                <div key={row.label} className="mayra-panel px-3 py-2 flex items-center justify-between">
                  <span>{row.label}</span>
                  <kbd className="px-2 py-0.5 rounded text-[11px] font-mono-tabular mayra-card">
                    {row.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. DOCUMENTATION */}
      {section === "docs" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {[
            {
              title: "AI Providers & Failover",
              body: "Switch dynamically between Google Gemini models and Groq models. Enable Auto-Failover in Settings so requests recover automatically if a primary endpoint is busy.",
            },
            {
              title: "Usage & Quota Protection",
              body: "Track real-time daily and monthly API requests, token consumption, latency, and error rates in Settings → Usage & Quotas. Warnings trigger automatically at 80% utilization.",
            },
            {
              title: "Desktop Companion Security",
              body: "Generate per-user pairing tokens in Settings → Desktop Automation to allow local Kali/Linux app launching and volume control without sharing host access with other users.",
            },
            {
              title: "Data Portability & Privacy",
              body: "Export your complete account JSON backup anytime from the Account Menu or Settings → Data Import & Export. Request or execute permanent account deletion under Privacy & Security.",
            },
          ].map((doc) => (
            <div key={doc.title} className="mayra-card p-4 space-y-1.5">
              <div className="font-bold text-sm" style={{ color: "var(--m-accent)" }}>
                {doc.title}
              </div>
              <p className="leading-relaxed" style={{ color: "var(--m-muted)" }}>
                {doc.body}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 3. FAQ */}
      {section === "faq" && (
        <div className="mayra-card p-4 space-y-3">
          <div className="mayra-input px-3 py-2 flex items-center gap-2">
            <Search className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
            <input
              type="text"
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="Search frequently asked questions..."
              className="bg-transparent w-full text-xs focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            {filteredFaq.map((item) => (
              <div key={item.q} className="mayra-panel p-3.5 space-y-1 text-xs">
                <div className="font-bold">{item.q}</div>
                <p style={{ color: "var(--m-muted)" }}>{item.a}</p>
              </div>
            ))}
            {filteredFaq.length === 0 && (
              <p className="text-xs p-2" style={{ color: "var(--m-muted)" }}>
                No matching FAQ entries. Submit a ticket in the Feedback &amp; Tickets tab.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 4. SUPPORT TICKETS & FEEDBACK */}
      {section === "tickets" && (
        <div className="space-y-4">
          <div className="mayra-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
                <MessageSquare className="w-4 h-4" />
                <span>Submit Bug Report, Feature Request, or Support Ticket</span>
              </h3>
              {!account && (
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="mayra-accent-btn px-3 py-1 text-xs font-bold cursor-pointer"
                >
                  Sign In to Submit
                </button>
              )}
            </div>

            {error && (
              <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {feedback && (
              <div className="p-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            <form onSubmit={submitTicket} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary / subject..."
                  className="mayra-input sm:col-span-2 px-3 py-2 text-xs"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mayra-input px-3 py-2 text-xs"
                >
                  <option value="general">General Feedback</option>
                  <option value="bug">Bug Report</option>
                  <option value="feature">Feature Request</option>
                  <option value="security">Security / Privacy</option>
                  <option value="companion">Desktop Companion</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe steps to reproduce, feature idea, or question..."
                className="mayra-input w-full px-3 py-2 text-xs"
              />

              {/* Opt-in Sanitized Diagnostics */}
              <div className="mayra-panel p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={attachSanitizedDiag}
                      onChange={(e) => setAttachSanitizedDiag(e.target.checked)}
                      className="w-4 h-4 cursor-pointer"
                      style={{ accentColor: "var(--m-accent)" }}
                    />
                    <span>Attach sanitized system diagnostic snapshot (zero API keys, emails, or chat content)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowDiagPreview((v) => !v)}
                    className="text-[11px] underline cursor-pointer"
                    style={{ color: "var(--m-accent)" }}
                  >
                    {showDiagPreview ? "Hide Payload" : "Inspect Payload"}
                  </button>
                </div>
                {showDiagPreview && (
                  <pre className="text-[10px] font-mono-tabular p-2 rounded bg-black/30 overflow-x-auto">
                    {JSON.stringify(sanitizedDiagnosticPreview, null, 2)}
                  </pre>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? "Submitting..." : "Submit Ticket"}</span>
              </button>
            </form>
          </div>

          {account && (
            <div className="mayra-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Your Support Tickets ({tickets.length})</h3>
                <button
                  type="button"
                  onClick={() => void loadTickets()}
                  className="mayra-panel px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Refresh</span>
                </button>
              </div>
              {tickets.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                  No support tickets submitted yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {tickets.map((t) => (
                    <div key={t.id} className="mayra-panel p-3 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{t.subject}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded mayra-card uppercase">
                            {t.category}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            t.status === "resolved" || t.status === "closed"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {t.status.replace("_", " ")}
                        </span>
                      </div>
                      <p style={{ color: "var(--m-muted)" }}>{t.message}</p>
                      {t.screenshotMeta && (
                        <div className="text-[10px] font-mono-tabular opacity-75">
                          Diagnostic Context: {t.screenshotMeta}
                        </div>
                      )}
                      {t.adminReply && (
                        <div className="mayra-card p-2 text-[11px] border-l-2" style={{ borderColor: "var(--m-accent)" }}>
                          <strong>Support Reply:</strong> {t.adminReply}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. CONTACT & SUPPORT */}
      {section === "contact" && (
        <div className="mayra-card p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
            <LifeBuoy className="w-4 h-4" />
            <span>Contact &amp; Support Channels</span>
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="mayra-panel p-3.5 space-y-1">
              <div className="font-bold">Support Ticket Desk</div>
              <p style={{ color: "var(--m-muted)" }}>
                Submit tracked bug reports or account inquiries directly inside the Feedback &amp; Tickets tab for fastest response.
              </p>
            </div>
            <div className="mayra-panel p-3.5 space-y-1">
              <div className="font-bold">Direct Support Email</div>
              <p style={{ color: "var(--m-muted)" }}>
                support@mayra-ai.local · Security disclosures: security@mayra-ai.local
              </p>
            </div>
          </div>
          <div className="mayra-panel p-3 text-[11px]" style={{ color: "var(--m-muted)" }}>
            <strong style={{ color: "var(--m-text)" }}>Privacy Guarantee:</strong> Support personnel can only view the message and opt-in diagnostic snapshot attached to a ticket. Private chat transcripts, memories, files, and encrypted BYOK API keys remain inaccessible.
          </div>
        </div>
      )}
    </div>
  );
};

interface AdminOverview {
  totalUsers: number;
  activeUsers24h: number;
  newUsers24h: number;
  newUsers7d: number;
  deletionRequestsCount: number;
  activeSessions: number;
  openTickets: number;
  connectedAgents: number;
  recentRequests: number;
  totalTokens: number;
  avgLatencyMs: number;
  errorCount: number;
  errorRatePct: number;
  emailDeliveryMode?: "production_smtp" | "development_preview";
}

interface AdminUserRow extends UserAccount {
  requestCount?: number;
}

interface AdminAnalytics {
  totalRequests: number;
  totalTokens: number;
  avgLatencyMs: number;
  errorCount: number;
  byProvider: Record<string, { requests: number; tokens: number; errors: number }>;
  byModel: Array<{ provider: string; model: string; requests: number; tokens: number; errors: number }>;
  dailyHistory: Array<{ date: string; requests: number; gemini: number; groq: number; tokens: number; errors: number }>;
}

interface AdminHealth {
  status: string;
  dbOk: boolean;
  dbLatencyMs: number;
  uptimeSeconds: number;
  memoryRssMb: number;
  memoryHeapMb: number;
  nodeVersion: string;
  emailDeliveryMode: string;
  smtpConfigured: boolean;
  platformGeminiConfigured: boolean;
  platformGroqConfigured: boolean;
  googleOAuthConfigured: boolean;
}

interface AdminErrorLog {
  id: number;
  userId?: number | null;
  provider: string;
  model: string;
  endpoint: string;
  status: string;
  errorMessage: string;
  latencyMs: number;
  createdAt: string;
}

interface FeatureFlagRow {
  key: string;
  label: string;
  enabled: boolean;
  description?: string | null;
}

interface AuditLogRow {
  id: number;
  userId?: number | null;
  action: string;
  detail: string;
  ip?: string | null;
  createdAt: string;
}

export const AdminCenterView: React.FC = () => {
  const { account, getAuthHeaders, refreshSession } = useAuth();
  const [tab, setTab] = useState<
    "overview" | "users" | "analytics" | "health" | "tickets" | "flags" | "announcements" | "audit"
  >("overview");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [quotaDrafts, setQuotaDrafts] = useState<Record<number, { daily: string; monthly: string }>>({});
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [health, setHealth] = useState<AdminHealth | null>(null);
  const [systemErrors, setSystemErrors] = useState<AdminErrorLog[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [flags, setFlags] = useState<FeatureFlagRow[]>([]);
  const [announcements, setAnnouncements] = useState<SystemAnnouncement[]>([]);
  const [audit, setAudit] = useState<AuditLogRow[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annLevel, setAnnLevel] = useState<"info" | "warning" | "success">("info");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState<
    "all" | "active" | "suspended" | "deletion_requested" | "admin"
  >("all");

  const loadAll = useCallback(async () => {
    if (account?.role !== "admin") return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const opts = { credentials: "include" as const, headers };
      const [ov, us, anl, hl, er, tk, fl, an, au] = await Promise.all([
        fetch("/api/admin/overview", opts).then((r) => readJsonSafe<AdminOverview & { error?: string }>(r)),
        fetch("/api/admin/users", opts).then((r) => readJsonSafe<{ users?: AdminUserRow[]; error?: string }>(r)),
        fetch("/api/admin/analytics", opts).then((r) => readJsonSafe<AdminAnalytics & { error?: string }>(r)),
        fetch("/api/admin/health", opts).then((r) => readJsonSafe<AdminHealth & { error?: string }>(r)),
        fetch("/api/admin/errors", opts).then((r) => readJsonSafe<{ errors?: AdminErrorLog[]; error?: string }>(r)),
        fetch("/api/admin/tickets", opts).then((r) => readJsonSafe<{ tickets?: SupportTicket[]; error?: string }>(r)),
        fetch("/api/admin/flags", opts).then((r) => readJsonSafe<{ flags?: FeatureFlagRow[]; error?: string }>(r)),
        fetch("/api/admin/announcements", opts).then((r) => readJsonSafe<{ announcements?: SystemAnnouncement[]; error?: string }>(r)),
        fetch("/api/admin/audit", opts).then((r) => readJsonSafe<{ logs?: AuditLogRow[]; error?: string }>(r)),
      ]);
      if (ov && !ov.error) setOverview(ov);
      if (Array.isArray(us?.users)) {
        setUsersList(us.users);
        const drafts: Record<number, { daily: string; monthly: string }> = {};
        for (const u of us.users as AdminUserRow[]) {
          drafts[u.id] = {
            daily: String(u.dailyQuotaLimit ?? 250),
            monthly: String(u.monthlyQuotaLimit ?? 5000),
          };
        }
        setQuotaDrafts(drafts);
      }
      if (anl && !anl.error) setAnalytics(anl);
      if (hl && !hl.error) setHealth(hl);
      if (Array.isArray(er?.errors)) setSystemErrors(er.errors);
      if (Array.isArray(tk?.tickets)) setTickets(tk.tickets);
      if (Array.isArray(fl?.flags)) setFlags(fl.flags);
      if (Array.isArray(an?.announcements)) setAnnouncements(an.announcements);
      if (Array.isArray(au?.logs)) setAudit(au.logs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load admin console.");
    } finally {
      setLoading(false);
    }
  }, [account?.role, getAuthHeaders]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (account?.role !== "admin") {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="mayra-card p-6 max-w-md text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-rose-400 mx-auto" />
          <h2 className="text-base font-bold">Admin Access Required</h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            This control center is strictly restricted to authorized platform administrators.
          </p>
        </div>
      </div>
    );
  }

  const toggleUserSuspend = async (u: AdminUserRow) => {
    setError(null);
    setNotice(null);
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ suspended: !u.suspended }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update user");
      return;
    }
    setUsersList((prev) => prev.map((x) => (x.id === u.id ? { ...x, ...data.user } : x)));
    setNotice(`${u.email} ${data.user.suspended ? "suspended" : "reactivated"}.`);
  };

  const toggleUserRole = async (u: AdminUserRow) => {
    if (u.id === account.id) return;
    setError(null);
    setNotice(null);
    const nextRole = u.role === "admin" ? "user" : "admin";
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update role");
      return;
    }
    setUsersList((prev) => prev.map((x) => (x.id === u.id ? { ...x, ...data.user } : x)));
    setNotice(`${u.email} role updated to ${nextRole}.`);
  };

  const saveUserQuotas = async (u: AdminUserRow) => {
    setError(null);
    setNotice(null);
    const draft = quotaDrafts[u.id];
    const dailyQuotaLimit = Number(draft?.daily);
    const monthlyQuotaLimit = Number(draft?.monthly);
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ dailyQuotaLimit, monthlyQuotaLimit }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update quotas");
      return;
    }
    setUsersList((prev) => prev.map((x) => (x.id === u.id ? { ...x, ...data.user } : x)));
    setNotice(`Updated quotas for ${u.email} (${dailyQuotaLimit}/day · ${monthlyQuotaLimit}/mo).`);
  };

  const deleteUserAccount = async (u: AdminUserRow) => {
    setError(null);
    setNotice(null);
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "DELETE",
      credentials: "include",
      headers,
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to delete user");
      return;
    }
    setUsersList((prev) => prev.filter((x) => x.id !== u.id));
    setNotice(`Removed user account ${u.email}.`);
    void loadAll();
  };

  const toggleFlag = async (flag: FeatureFlagRow) => {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/flags", {
      method: "PUT",
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ key: flag.key, enabled: !flag.enabled }),
    });
    const data = await res.json();
    if (res.ok && data.flag) {
      setFlags((prev) => prev.map((f) => (f.key === flag.key ? data.flag : f)));
      await refreshSession();
    }
  };

  const updateTicket = async (t: SupportTicket, nextStatus: SupportTicket["status"]) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/tickets/${t.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        adminReply: replyDrafts[t.id] ?? t.adminReply ?? "",
      }),
    });
    const data = await res.json();
    if (res.ok && data.ticket) {
      setTickets((prev) => prev.map((x) => (x.id === t.id ? data.ticket : x)));
    }
  };

  const createAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ title: annTitle.trim(), body: annBody.trim(), level: annLevel }),
    });
    const data = await res.json();
    if (res.ok && data.announcement) {
      setAnnouncements((prev) => [data.announcement, ...prev]);
      setAnnTitle("");
      setAnnBody("");
      await refreshSession();
    }
  };

  const deleteAnnouncement = async (id: number) => {
    const headers = await getAuthHeaders();
    await fetch(`/api/admin/announcements/${id}`, {
      method: "DELETE",
      credentials: "include",
      headers,
    });
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    await refreshSession();
  };

  const maxDailyPlatformReq = Math.max(
    1,
    ...(analytics?.dailyHistory || []).map((d) => d.requests)
  );

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>Admin Control Center</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Platform telemetry, user &amp; quota management, API health, sanitized errors, support queue, feature flags, and audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "overview", label: "Overview", icon: Terminal },
            { id: "users", label: `Users & Quotas (${usersList.length})`, icon: Users },
            { id: "analytics", label: "Usage Analytics", icon: BarChart3 },
            { id: "health", label: `API Health & Errors (${systemErrors.length})`, icon: Activity },
            { id: "tickets", label: `Tickets (${tickets.length})`, icon: MessageSquare },
            { id: "flags", label: "Feature Flags", icon: Flag },
            { id: "announcements", label: "Announcements", icon: Megaphone },
            { id: "audit", label: "Audit Logs", icon: Bell },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
                tab === item.id ? "mayra-accent-btn" : "mayra-card"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total Users", value: overview.totalUsers },
            { label: "Active Users (24h)", value: overview.activeUsers24h },
            { label: "New Signups (24h / 7d)", value: `${overview.newUsers24h} / ${overview.newUsers7d}` },
            { label: "Deletion Requests", value: overview.deletionRequestsCount },
            { label: "Active Sessions", value: overview.activeSessions },
            { label: "Open Support Tickets", value: overview.openTickets },
            { label: "Recent AI Requests", value: overview.recentRequests },
            { label: "Total Tokens Tracked", value: overview.totalTokens.toLocaleString() },
            { label: "Avg AI Latency", value: `${overview.avgLatencyMs} ms` },
            { label: "API Error Rate", value: `${overview.errorRatePct}% (${overview.errorCount})` },
            { label: "Connected Companions", value: overview.connectedAgents },
            {
              label: "Email Delivery Mode",
              value: overview.emailDeliveryMode === "production_smtp" ? "Live SMTP" : "Dev Preview",
            },
          ].map((stat) => (
            <div key={stat.label} className="mayra-card p-4">
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {stat.label}
              </div>
              <div className="text-lg font-extrabold font-mono-tabular mt-1" style={{ color: "var(--m-accent)" }}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* USERS, QUOTAS & DELETION REQUESTS */}
      {tab === "users" && (
        <div className="mayra-card p-4 space-y-3">
          <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            Privacy enforcement: Admins can manage account roles, status, quotas, and deletion requests. Private chats, BYOK keys, memories, and sandbox files are never exposed here.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="mayra-input px-3 py-1.5 text-xs flex-1 min-w-[200px]"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "active", label: "Active" },
                  { id: "admin", label: "Admins" },
                  { id: "suspended", label: "Suspended" },
                  { id: "deletion_requested", label: "Deletion Req" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserStatusFilter(f.id)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer ${
                    userStatusFilter === f.id ? "mayra-accent-btn" : "mayra-panel"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {usersList
            .filter((u) => {
              const q = userSearch.trim().toLowerCase();
              const matchesSearch =
                !q ||
                u.email.toLowerCase().includes(q) ||
                u.displayName.toLowerCase().includes(q);
              if (!matchesSearch) return false;
              if (userStatusFilter === "active") return !u.suspended;
              if (userStatusFilter === "suspended") return u.suspended;
              if (userStatusFilter === "admin") return u.role === "admin";
              if (userStatusFilter === "deletion_requested") return Boolean(u.deletionRequestedAt);
              return true;
            })
            .map((u) => (
            <div key={u.id} className="mayra-panel p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold flex flex-wrap items-center gap-2">
                    <span>{u.displayName}</span>
                    <span
                      className={`font-mono-tabular text-[10px] px-1.5 py-0.5 rounded ${
                        u.role === "admin"
                          ? "bg-sky-500/20 text-sky-300"
                          : "mayra-card"
                      }`}
                    >
                      {u.role}
                    </span>
                    {!u.suspended ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                        Active
                      </span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                        Suspended
                      </span>
                    )}
                    {u.deletionRequestedAt && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Deletion Requested</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {u.email} · {u.emailVerified ? "Verified" : "Unverified"} · {u.requestCount ?? 0} total AI requests
                  </div>
                  {u.deletionRequestedAt && u.deletionReason && (
                    <div className="text-[11px] text-amber-300 mt-0.5">
                      Reason: {u.deletionReason}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={u.id === account.id}
                    onClick={() => void toggleUserRole(u)}
                    className="mayra-card px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {u.role === "admin" ? "Set User" : "Make Admin"}
                  </button>
                  <button
                    type="button"
                    disabled={u.id === account.id}
                    onClick={() => void toggleUserSuspend(u)}
                    className="mayra-card px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {u.suspended ? "Reactivate" : "Suspend"}
                  </button>
                  {u.id !== account.id && (
                    <button
                      type="button"
                      onClick={() => void deleteUserAccount(u)}
                      className="px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/40 cursor-pointer"
                    >
                      {u.deletionRequestedAt ? "Approve & Delete" : "Delete User"}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t" style={{ borderColor: "var(--m-border)" }}>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <span style={{ color: "var(--m-muted)" }}>Daily Limit:</span>
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    value={quotaDrafts[u.id]?.daily ?? ""}
                    onChange={(e) =>
                      setQuotaDrafts((p) => ({
                        ...p,
                        [u.id]: { daily: e.target.value, monthly: p[u.id]?.monthly ?? "5000" },
                      }))
                    }
                    className="mayra-input w-24 px-2 py-1 text-[11px] font-mono-tabular"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <span style={{ color: "var(--m-muted)" }}>Monthly Limit:</span>
                  <input
                    type="number"
                    min={1}
                    max={10000000}
                    value={quotaDrafts[u.id]?.monthly ?? ""}
                    onChange={(e) =>
                      setQuotaDrafts((p) => ({
                        ...p,
                        [u.id]: { daily: p[u.id]?.daily ?? "250", monthly: e.target.value },
                      }))
                    }
                    className="mayra-input w-28 px-2 py-1 text-[11px] font-mono-tabular"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void saveUserQuotas(u)}
                  className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                >
                  Save Quotas
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* USAGE ANALYTICS */}
      {tab === "analytics" && analytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Object.entries(analytics.byProvider).map(([prov, stats]) => (
              <div key={prov} className="mayra-card p-4 space-y-1 text-xs">
                <div className="font-extrabold uppercase" style={{ color: "var(--m-accent)" }}>
                  {prov}
                </div>
                <div className="flex items-center justify-between font-mono-tabular">
                  <span>Requests: <strong>{stats.requests}</strong></span>
                  <span>Tokens: <strong>{stats.tokens.toLocaleString()}</strong></span>
                  <span>Errors: <strong className={stats.errors > 0 ? "text-rose-400" : ""}>{stats.errors}</strong></span>
                </div>
              </div>
            ))}
            {Object.keys(analytics.byProvider).length === 0 && (
              <div className="mayra-card p-4 text-xs" style={{ color: "var(--m-muted)" }}>
                No platform API usage recorded in the last 30 days.
              </div>
            )}
          </div>

          <div className="mayra-card p-4 space-y-3">
            <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
              14-Day Request History (Gemini vs Groq)
            </div>
            <div className="grid grid-cols-14 gap-1.5 items-end h-32 pt-2">
              {analytics.dailyHistory.map((d) => {
                const hPct = Math.round((d.requests / maxDailyPlatformReq) * 100);
                return (
                  <div key={d.date} className="flex flex-col items-center gap-1 h-full justify-end" title={`${d.date}: ${d.requests} reqs (${d.errors} err)`}>
                    <div className="w-full max-w-[20px] rounded-t overflow-hidden flex flex-col justify-end bg-white/5 h-24">
                      <div
                        className="w-full transition-all"
                        style={{
                          height: `${hPct}%`,
                          background: "linear-gradient(180deg, var(--m-accent), var(--m-accent-2))",
                        }}
                      />
                    </div>
                    <span className="text-[9px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mayra-card p-4 space-y-2 text-xs">
            <div className="font-bold" style={{ color: "var(--m-accent)" }}>Model Breakdown (30d)</div>
            {analytics.byModel.length === 0 ? (
              <p style={{ color: "var(--m-muted)" }}>No model telemetry recorded yet.</p>
            ) : (
              <div className="space-y-1.5">
                {analytics.byModel.map((m) => (
                  <div key={`${m.provider}-${m.model}`} className="mayra-panel px-3 py-2 flex items-center justify-between font-mono-tabular text-[11px]">
                    <span>
                      <strong className="uppercase">{m.provider}</strong> · {m.model}
                    </span>
                    <span>
                      {m.requests} req · {m.tokens.toLocaleString()} tok · {m.errors} err
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* API HEALTH & SANITIZED ERROR LOGS */}
      {tab === "health" && (
        <div className="space-y-4">
          {health && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="mayra-card p-3.5">
                <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--m-muted)" }}>
                  <Database className="w-3.5 h-3.5" />
                  <span>PostgreSQL DB</span>
                </div>
                <div className={`text-sm font-extrabold mt-1 ${health.dbOk ? "text-emerald-400" : "text-rose-400"}`}>
                  {health.dbOk ? `Healthy (${health.dbLatencyMs}ms)` : "Degraded"}
                </div>
              </div>
              <div className="mayra-card p-3.5">
                <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--m-muted)" }}>
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Platform Keys</span>
                </div>
                <div className="text-xs font-bold mt-1">
                  Gemini: {health.platformGeminiConfigured ? "Ready" : "Unset"} · Groq:{" "}
                  {health.platformGroqConfigured ? "Ready" : "Unset"}
                </div>
              </div>
              <div className="mayra-card p-3.5">
                <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Process Memory / Uptime</div>
                <div className="text-xs font-bold font-mono-tabular mt-1">
                  {health.memoryRssMb} MB RSS · {health.uptimeSeconds}s
                </div>
              </div>
              <div className="mayra-card p-3.5">
                <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>SMTP &amp; OAuth</div>
                <div className="text-xs font-bold mt-1">
                  SMTP: {health.smtpConfigured ? "Live" : "Dev Preview"} · Google:{" "}
                  {health.googleOAuthConfigured ? "Configured" : "Unset"}
                </div>
              </div>
            </div>
          )}

          <div className="mayra-card p-4 space-y-2">
            <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
              Sanitized API Error Logs (Zero Prompts / Keys)
            </div>
            {systemErrors.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                No failed API telemetry entries recorded.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-80 overflow-y-auto">
                {systemErrors.map((errRow) => (
                  <div key={errRow.id} className="mayra-panel px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono-tabular font-bold uppercase text-rose-400">
                        {errRow.provider} · {errRow.model}
                      </span>{" "}
                      <span style={{ color: "var(--m-muted)" }}>({errRow.endpoint})</span>
                      <div className="truncate">{errRow.errorMessage}</div>
                    </div>
                    <span className="text-[10px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                      {new Date(errRow.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TICKETS */}
      {tab === "tickets" && (
        <div className="space-y-2.5">
          {tickets.map((t) => (
            <div key={t.id} className="mayra-card p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold">{t.subject}</span>
                  <span className="ml-2 text-[11px]" style={{ color: "var(--m-muted)" }}>
                    from {t.userEmail} ({t.category})
                  </span>
                </div>
                <span className="text-[10px] font-bold uppercase" style={{ color: "var(--m-accent)" }}>
                  {t.status}
                </span>
              </div>
              <p style={{ color: "var(--m-muted)" }}>{t.message}</p>
              {t.screenshotMeta && (
                <div className="mayra-panel px-2.5 py-1.5 text-[10px] font-mono-tabular overflow-x-auto">
                  Sanitized Diagnostics: {t.screenshotMeta}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={replyDrafts[t.id] ?? t.adminReply ?? ""}
                  onChange={(e) => setReplyDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                  placeholder="Write support reply..."
                  className="mayra-input flex-1 min-w-[200px] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void updateTicket(t, "in_progress")}
                  className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                >
                  Mark In Progress
                </button>
                <button
                  type="button"
                  onClick={() => void updateTicket(t, "resolved")}
                  className="mayra-accent-btn px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                >
                  Resolve &amp; Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* FEATURE FLAGS */}
      {tab === "flags" && (
        <div className="mayra-card p-4 space-y-2">
          {flags.map((f) => (
            <label
              key={f.key}
              className="mayra-panel p-3 flex items-center justify-between gap-3 cursor-pointer text-xs"
            >
              <div>
                <div className="font-bold">{f.label}</div>
                <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  {f.description || f.key}
                </div>
              </div>
              <input
                type="checkbox"
                checked={f.enabled}
                onChange={() => void toggleFlag(f)}
                className="w-4 h-4 cursor-pointer"
                style={{ accentColor: "var(--m-accent)" }}
              />
            </label>
          ))}
        </div>
      )}

      {/* ANNOUNCEMENTS */}
      {tab === "announcements" && (
        <div className="space-y-3">
          <form onSubmit={createAnnouncement} className="mayra-card p-4 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement headline..."
                className="mayra-input sm:col-span-2 px-3 py-2 text-xs"
              />
              <select
                value={annLevel}
                onChange={(e) => setAnnLevel(e.target.value as "info" | "warning" | "success")}
                className="mayra-input px-3 py-2 text-xs"
              >
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Announcement details shown to all users..."
              className="mayra-input w-full px-3 py-2 text-xs"
            />
            <button type="submit" className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer">
              Publish Announcement
            </button>
          </form>

          <div className="space-y-2">
            {announcements.map((a) => (
              <div key={a.id} className="mayra-card p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{a.title}</div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {a.body}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteAnnouncement(a.id)}
                  className="p-1.5 text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {tab === "audit" && (
        <div className="mayra-card p-4 space-y-1.5 max-h-[60vh] overflow-y-auto">
          {audit.map((log) => (
            <div key={log.id} className="mayra-panel px-3 py-2 text-[11px] flex items-center justify-between gap-2">
              <div className="min-w-0 truncate">
                <strong className="font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                  {log.action}
                </strong>{" "}
                · {log.detail}
              </div>
              <span className="text-[10px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
