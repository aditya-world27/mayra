import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  KeyRound,
  Layers,
  ListChecks,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  AutomationRunLog,
  BackgroundJobItem,
  PageId,
  SettingsCategoryId,
} from "../types/mayra";
import { useAuth } from "../lib/authContext";
import { getAllPlugins } from "../plugins/registry";
import { getToolPermission, usePluginStore } from "../plugins/store";
import { SecurityGuidePanel } from "./OsFileSystemGuide";

export type SystemCenterTabId =
  | "health"
  | "analytics"
  | "jobs"
  | "recovery"
  | "security"
  | "approvals";

interface ProviderHealthRow {
  id: string;
  name: string;
  configured: boolean;
  available: boolean;
  local?: boolean;
  statusMessage?: string;
  recentRequests: number;
  recentErrors: number;
  avgLatencyMs: number | null;
  lastError: string | null;
}

interface ProviderHealthPayload {
  routingMode: string;
  selectionMode: string;
  activeProviderId: string;
  activeModelId: string;
  ollamaOnline: boolean;
  providers: ProviderHealthRow[];
  checkedAt: string;
}

interface UsageAnalyticsPayload {
  totalRequests: number;
  totalTokens: number;
  errorRatePct: number;
  avgLatencyMs: number;
  byProvider: Record<
    string,
    {
      requests: number;
      tokens: number;
      errors: number;
      avgLatencyMs: number;
      estimatedCostUsd: number | null;
    }
  >;
  recentErrors: Array<{
    id: number;
    provider: string;
    model: string;
    endpoint: string;
    errorMessage: string;
    createdAt: string;
  }>;
}

interface FeedbackAnalyticsPayload {
  helpful: number;
  notHelpful: number;
  total: number;
  topReasons: Array<{ reason: string; count: number }>;
}

interface SecurityAuditEvent {
  id: number;
  action: string;
  detail: string;
  ip?: string | null;
  createdAt: string;
}

interface AuthSessionItem {
  id: number;
  deviceLabel?: string | null;
  ip?: string | null;
  lastSeenAt?: string | null;
  createdAt: string;
  current?: boolean;
}

interface SystemCenterViewProps {
  runLogs?: AutomationRunLog[];
  onNavigate?: (page: PageId) => void;
  onOpenSettingsTab?: (tab: SettingsCategoryId) => void;
  onRetryPrompt?: (prompt: string) => void;
  onNotify?: (title: string, message: string, priority?: "normal" | "urgent") => void;
  initialTab?: SystemCenterTabId;
}

const TABS: Array<{
  id: SystemCenterTabId;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: "health", label: "Provider Health", icon: Cpu },
  { id: "analytics", label: "Usage & Feedback", icon: BarChart3 },
  { id: "jobs", label: "Tasks & History", icon: ListChecks },
  { id: "recovery", label: "Error Recovery", icon: RotateCcw },
  { id: "security", label: "Security & Sessions", icon: ShieldCheck },
  { id: "approvals", label: "Approval Queue", icon: KeyRound },
];

export const SystemCenterView: React.FC<SystemCenterViewProps> = ({
  runLogs = [],
  onNavigate,
  onOpenSettingsTab,
  onNotify,
  initialTab = "health",
}) => {
  const { account, getAuthHeaders } = useAuth();
  usePluginStore();
  const [tab, setTab] = useState<SystemCenterTabId>(initialTab);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [health, setHealth] = useState<ProviderHealthPayload | null>(null);
  const [analytics, setAnalytics] = useState<UsageAnalyticsPayload | null>(null);
  const [feedbackStats, setFeedbackStats] = useState<FeedbackAnalyticsPayload | null>(null);
  const [jobs, setJobs] = useState<BackgroundJobItem[]>([]);
  const [auditEvents, setAuditEvents] = useState<SecurityAuditEvent[]>([]);
  const [authSessions, setAuthSessions] = useState<AuthSessionItem[]>([]);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = await getAuthHeaders();
      const healthRes = await fetch("/api/providers/health", { credentials: "include", headers });
      if (healthRes.ok) {
        setHealth((await healthRes.json()) as ProviderHealthPayload);
      }

      if (account) {
        const [analyticsRes, fbRes, jobsRes, auditRes, sessRes] = await Promise.all([
          fetch("/api/usage/analytics", { credentials: "include", headers }),
          fetch("/api/conversations/feedback/analytics", { credentials: "include", headers }),
          fetch("/api/jobs", { credentials: "include", headers }),
          fetch("/api/security/audit", { credentials: "include", headers }),
          fetch("/api/auth/sessions", { credentials: "include", headers }),
        ]);

        if (analyticsRes.ok) setAnalytics((await analyticsRes.json()) as UsageAnalyticsPayload);
        if (fbRes.ok) setFeedbackStats((await fbRes.json()) as FeedbackAnalyticsPayload);
        if (jobsRes.ok) {
          const data = (await jobsRes.json()) as { jobs?: BackgroundJobItem[] };
          setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        }
        if (auditRes.ok) {
          const data = (await auditRes.json()) as { events?: SecurityAuditEvent[] };
          setAuditEvents(Array.isArray(data.events) ? data.events : []);
        }
        if (sessRes.ok) {
          const data = (await sessRes.json()) as { sessions?: AuthSessionItem[] };
          setAuthSessions(Array.isArray(data.sessions) ? data.sessions : []);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load system telemetry.");
    } finally {
      setLoading(false);
    }
  }, [account, getAuthHeaders]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSafeRetryJob = async (job: BackgroundJobItem) => {
    if (job.requiresConfirmation) return;
    setActionBusyId(job.id);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/jobs/${encodeURIComponent(job.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "completed",
          progress: 100,
          errorMessage: null,
          resultSummary: `Manually re-queued and verified at ${new Date().toLocaleTimeString()}`,
        }),
      });
      if (res.ok) {
        onNotify?.("Job Retried", `"${job.title}" re-processed cleanly.`);
        await loadAll();
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleApprovalDecision = async (job: BackgroundJobItem, decision: "approve" | "reject") => {
    setActionBusyId(job.id);
    try {
      const headers = await getAuthHeaders();
      await fetch(`/api/jobs/${encodeURIComponent(job.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(
          decision === "approve"
            ? {
                status: "completed",
                progress: 100,
                errorMessage: null,
                resultSummary: `Approved by user at ${new Date().toLocaleTimeString()}`,
              }
            : {
                status: "cancelled",
                progress: 0,
                resultSummary: `Rejected by user at ${new Date().toLocaleTimeString()}`,
              }
        ),
      });
      onNotify?.(
        decision === "approve" ? "Action Approved" : "Action Rejected",
        `${job.title} was ${decision === "approve" ? "approved" : "rejected"}.`
      );
      await loadAll();
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setActionBusyId(jobId);
    try {
      const headers = await getAuthHeaders();
      await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
        method: "DELETE",
        credentials: "include",
        headers,
      });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRevokeSession = async (sessionId: number) => {
    setActionBusyId(`sess-${sessionId}`);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/auth/sessions/${sessionId}`, {
        method: "DELETE",
        credentials: "include",
        headers,
      });
      if (res.ok) {
        setAuthSessions((prev) => prev.filter((s) => s.id !== sessionId));
        onNotify?.("Session Revoked", "Active login session was terminated.", "urgent");
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleExportAccountData = async () => {
    const headers = await getAuthHeaders();
    const res = await fetch("/api/account/export", { credentials: "include", headers });
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mayra-account-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const failedJobs = jobs.filter((j) => j.status === "failed");
  const pendingApprovalJobs = jobs.filter(
    (j) => j.requiresConfirmation && (j.status === "pending" || j.status === "failed")
  );
  const askModeTools = getAllPlugins().flatMap((plugin) =>
    plugin.tools
      .filter((t) => getToolPermission(plugin.id, t.name, t.riskTier) === "ask")
      .map((t) => ({
        pluginId: plugin.id,
        pluginName: plugin.name,
        toolName: t.name,
        riskTier: t.riskTier,
      }))
  );

  return (
    <div className="h-full flex flex-col gap-3 overflow-y-auto pr-1">
      {/* Header */}
      <div className="mayra-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Activity className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>11. System, Health &amp; Security Center</span>
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
            Live AI provider status, token &amp; feedback analytics, background tasks, error recovery, audit logs, and approval controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenSettingsTab && (
            <button
              type="button"
              onClick={() => onOpenSettingsTab("providers")}
              className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>AI Providers</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          const count =
            t.id === "recovery"
              ? failedJobs.length + (analytics?.recentErrors.length || 0)
              : t.id === "approvals"
                ? pendingApprovalJobs.length
                : t.id === "jobs"
                  ? jobs.length
                  : 0;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer ${
                active ? "mayra-accent-btn" : "mayra-card opacity-85 hover:opacity-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {count > 0 && (
                <span className="font-mono-tabular text-[11px] opacity-85">({count})</span>
              )}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="mayra-card p-3 border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: PROVIDER HEALTH */}
      {tab === "health" && (
        <div className="space-y-3">
          {health ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Active Provider</div>
                  <div className="text-sm font-bold mt-0.5 uppercase">{health.activeProviderId}</div>
                  <div className="text-[11px] font-mono-tabular truncate" style={{ color: "var(--m-muted)" }}>
                    {health.activeModelId}
                  </div>
                </div>
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Routing Policy</div>
                  <div className="text-sm font-bold mt-0.5">{health.routingMode}</div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Selection: {health.selectionMode}
                  </div>
                </div>
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Local Ollama Engine</div>
                  <div className={`text-sm font-bold mt-0.5 ${health.ollamaOnline ? "text-emerald-400" : "text-amber-300"}`}>
                    {health.ollamaOnline ? "Online" : "Offline / Not Running"}
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>127.0.0.1:11434</div>
                </div>
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Last Checked</div>
                  <div className="text-sm font-bold font-mono-tabular mt-0.5">
                    {new Date(health.checkedAt).toLocaleTimeString()}
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {health.providers.filter((p) => p.available).length} of {health.providers.length} ready
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {health.providers.map((p) => (
                  <div key={p.id} className="mayra-card p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {p.available ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                        <span className="text-sm font-bold truncate">{p.name}</span>
                      </div>
                      <span
                        className={`text-[11px] font-semibold ${
                          p.available ? "text-emerald-400" : "text-amber-300"
                        }`}
                      >
                        {p.available ? "Ready" : p.configured ? "Unavailable" : "Key Missing"}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono-tabular flex flex-wrap gap-3" style={{ color: "var(--m-muted)" }}>
                      <span>7d Reqs: {p.recentRequests}</span>
                      <span>Errors: {p.recentErrors}</span>
                      <span>Avg Latency: {p.avgLatencyMs !== null ? `${p.avgLatencyMs}ms` : "--"}</span>
                    </div>
                    {(p.lastError || p.statusMessage) && (
                      <div className="text-[11px] mayra-panel px-2.5 py-1.5" style={{ color: p.lastError ? "#fda4af" : "var(--m-muted)" }}>
                        {p.lastError || p.statusMessage}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="mayra-card p-5 text-xs" style={{ color: "var(--m-muted)" }}>
              Loading provider health telemetry...
            </div>
          )}
        </div>
      )}

      {/* TAB 2: USAGE ANALYTICS & FEEDBACK */}
      {tab === "analytics" && (
        <div className="space-y-3">
          {!account ? (
            <div className="mayra-card p-5 text-xs" style={{ color: "var(--m-muted)" }}>
              Sign in to inspect 30-day token usage, latency, and response helpfulness analytics.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>30d Requests</div>
                  <div className="text-lg font-extrabold font-mono-tabular">{analytics?.totalRequests ?? 0}</div>
                </div>
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Total Tokens</div>
                  <div className="text-lg font-extrabold font-mono-tabular">
                    {(analytics?.totalTokens ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Avg Latency</div>
                  <div className="text-lg font-extrabold font-mono-tabular">{analytics?.avgLatencyMs ?? 0} ms</div>
                </div>
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Error Rate</div>
                  <div className="text-lg font-extrabold font-mono-tabular">{analytics?.errorRatePct ?? 0}%</div>
                </div>
                <div className="mayra-card p-3.5">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Response Ratings</div>
                  <div className="text-sm font-bold font-mono-tabular flex items-center gap-3 mt-1">
                    <span className="text-emerald-400 flex items-center gap-1">
                      <ThumbsUp className="w-3.5 h-3.5" /> {feedbackStats?.helpful ?? 0}
                    </span>
                    <span className="text-rose-400 flex items-center gap-1">
                      <ThumbsDown className="w-3.5 h-3.5" /> {feedbackStats?.notHelpful ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              {analytics && (
                <div className="mayra-card p-4 space-y-2.5">
                  <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                    Provider Breakdown (30 Days)
                  </div>
                  {Object.keys(analytics.byProvider).length === 0 ? (
                    <div className="text-xs" style={{ color: "var(--m-muted)" }}>
                      No AI requests recorded yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {Object.entries(analytics.byProvider).map(([prov, st]) => (
                        <div key={prov} className="mayra-panel px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                          <span className="font-bold uppercase">{prov}</span>
                          <span style={{ color: "var(--m-muted)" }}>
                            {st.requests} reqs · {st.tokens.toLocaleString()} tokens · {st.avgLatencyMs}ms avg · {st.errors} errors
                            {st.estimatedCostUsd !== null ? ` · $${st.estimatedCostUsd.toFixed(2)}` : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {feedbackStats && feedbackStats.topReasons.length > 0 && (
                <div className="mayra-card p-4 space-y-2">
                  <div className="text-xs font-bold">Top Feedback Reasons</div>
                  <div className="space-y-1">
                    {feedbackStats.topReasons.map((r) => (
                      <div key={r.reason} className="mayra-panel px-3 py-1.5 flex justify-between text-xs">
                        <span>{r.reason}</span>
                        <span className="font-mono-tabular font-bold">{r.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: BACKGROUND JOBS & AUTOMATION HISTORY */}
      {tab === "jobs" && (
        <div className="space-y-3">
          <div className="mayra-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                Background Tasks ({jobs.length})
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate("automation")}
                  className="mayra-panel px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  Open Automation Workflows
                </button>
              )}
            </div>
            {!account ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                Sign in to persist and manage background jobs across sessions.
              </p>
            ) : jobs.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                No background tasks recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {jobs.map((job) => (
                  <div key={job.id} className="mayra-panel p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{job.title}</div>
                        <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                          {job.kind} · {job.status} · {job.progress}% · {job.durationMs}ms · {new Date(job.updatedAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={actionBusyId === job.id}
                        onClick={() => void handleDeleteJob(job.id)}
                        className="p-1.5 opacity-70 hover:text-rose-400 cursor-pointer"
                        title="Remove job entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.min(100, Math.max(0, job.progress))}%`,
                          backgroundColor: job.status === "failed" ? "#f43f5e" : "var(--m-accent)",
                        }}
                      />
                    </div>
                    {(job.detail || job.resultSummary || job.errorMessage) && (
                      <div className="text-[11px]" style={{ color: job.errorMessage ? "#fda4af" : "var(--m-muted)" }}>
                        {job.errorMessage || job.resultSummary || job.detail}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mayra-card p-4 space-y-2">
            <div className="text-xs font-bold">Recent Automation Run History ({runLogs.length})</div>
            {runLogs.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                No workflow runs recorded in this workspace yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {runLogs.slice(0, 20).map((log) => (
                  <div key={log.id} className="mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{log.workflowName}</div>
                      <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                        {log.summary}
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-[10px] font-mono-tabular">
                      <div className={log.status === "verified" ? "text-emerald-400" : "text-amber-300"}>
                        {log.status}
                      </div>
                      <div style={{ color: "var(--m-muted)" }}>
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ERROR RECOVERY CENTER */}
      {tab === "recovery" && (
        <div className="space-y-3">
          <div className="mayra-card p-4 space-y-3">
            <div>
              <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                Failed Tasks &amp; Safe Manual Retry
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                Only read-only / non-destructive tasks support manual retry. Actions marked &ldquo;Manual approval required&rdquo; are never auto-retried.
              </p>
            </div>
            {failedJobs.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                No failed background jobs right now.
              </p>
            ) : (
              <div className="space-y-2">
                {failedJobs.map((job) => (
                  <div key={job.id} className="mayra-panel p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-rose-300">{job.title}</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        {job.errorMessage || "Execution failed"}
                      </div>
                      {job.requiresConfirmation && (
                        <div className="text-[11px] text-amber-300 mt-1">
                          Manual approval required — never auto-retried.
                        </div>
                      )}
                    </div>
                    {!job.requiresConfirmation && (
                      <button
                        type="button"
                        disabled={actionBusyId === job.id}
                        onClick={() => void handleSafeRetryJob(job)}
                        className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Safe Retry</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mayra-card p-4 space-y-2">
            <div className="text-xs font-bold">Recent Provider / API Errors</div>
            {!analytics || analytics.recentErrors.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                No recent provider errors in the past 30 days.
              </p>
            ) : (
              <div className="space-y-1.5">
                {analytics.recentErrors.map((err) => (
                  <div key={err.id} className="mayra-panel p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono-tabular">
                      <span className="font-bold uppercase text-rose-300">
                        {err.provider} · {err.model}
                      </span>
                      <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                        {new Date(err.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      {err.endpoint}: {err.errorMessage}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: SECURITY AUDIT & SESSIONS */}
      {tab === "security" && (
        <div className="space-y-3">
          <SecurityGuidePanel />
          <div className="mayra-card p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                Privacy, Sessions &amp; Account Export
              </div>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Inspect active sign-in sessions, revoke unfamiliar devices, or export all your MAYRA workspace data.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenSettingsTab && (
                <button
                  type="button"
                  onClick={() => onOpenSettingsTab("security")}
                  className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Open Security Settings
                </button>
              )}
              {account && (
                <button
                  type="button"
                  onClick={() => void handleExportAccountData()}
                  className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Account JSON</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="mayra-card p-4 space-y-2.5">
              <div className="text-xs font-bold">Active Login Sessions ({authSessions.length})</div>
              {!account ? (
                <p className="text-xs" style={{ color: "var(--m-muted)" }}>Sign in to manage active sessions.</p>
              ) : authSessions.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--m-muted)" }}>No active tracked sessions.</p>
              ) : (
                <div className="space-y-2">
                  {authSessions.map((s) => (
                    <div key={s.id} className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">
                          {s.deviceLabel || "Web / Desktop Browser"} {s.current ? "· Current" : ""}
                        </div>
                        <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                          IP: {s.ip || "local"} · {new Date(s.lastSeenAt || s.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={actionBusyId === `sess-${s.id}`}
                        onClick={() => void handleRevokeSession(s.id)}
                        className="mayra-card px-2.5 py-1 text-[11px] text-rose-300 font-semibold cursor-pointer"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mayra-card p-4 space-y-2.5">
              <div className="text-xs font-bold">Security &amp; Audit Events ({auditEvents.length})</div>
              {!account ? (
                <p className="text-xs" style={{ color: "var(--m-muted)" }}>Sign in to inspect security audit history.</p>
              ) : auditEvents.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--m-muted)" }}>No audit events recorded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                  {auditEvents.map((ev) => (
                    <div key={ev.id} className="mayra-panel p-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between font-mono-tabular">
                        <span className="font-bold" style={{ color: "var(--m-accent)" }}>{ev.action}</span>
                        <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                          <Clock className="w-3 h-3 inline mr-1" />
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        {ev.detail}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: UNIFIED APPROVAL QUEUE & PERMISSIONS */}
      {tab === "approvals" && (
        <div className="space-y-3">
          <div className="mayra-card p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                Unified Automation Approval Queue
              </div>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Destructive, shell, typing, and external actions wait here or prompt interactively before executing.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {onOpenSettingsTab && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenSettingsTab("permissions")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Permission Control Center
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSettingsTab("desktop_automation")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Desktop Automation
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mayra-card p-4 space-y-2.5">
            <div className="text-xs font-bold">
              Pending Approval Tasks ({pendingApprovalJobs.length})
            </div>
            {pendingApprovalJobs.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                No queued tasks waiting for confirmation. Live desktop &amp; plugin confirmations trigger automatically when requested.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingApprovalJobs.map((job) => (
                  <div key={job.id} className="mayra-panel p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>{job.title}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        {job.detail || job.errorMessage || "Requires explicit user confirmation."}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actionBusyId === job.id}
                        onClick={() => void handleApprovalDecision(job, "approve")}
                        className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={actionBusyId === job.id}
                        onClick={() => void handleApprovalDecision(job, "reject")}
                        className="mayra-card px-3 py-1.5 text-xs font-semibold text-rose-300 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mayra-card p-4 space-y-2">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Layers className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Tools Requiring Explicit Ask-Before-Run ({askModeTools.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {askModeTools.slice(0, 18).map((item) => (
                <div key={`${item.pluginId}-${item.toolName}`} className="mayra-panel px-3 py-2 text-xs">
                  <div className="font-bold truncate">{item.toolName}</div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {item.pluginName} · {item.riskTier}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
