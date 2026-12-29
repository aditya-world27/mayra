import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  ListChecks,
  Loader2,
  OctagonX,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  AgentPlanStep,
  AgentTaskPlan,
  RunAiTextFn,
  Tier2ConfirmDecision,
  executeAgentPlan,
  generateAgentPlan,
} from "../lib/agentRunner";
import {
  AgentTier,
  AuditLogEntry,
  desktopBridge,
  useDesktopBridgeStatus,
} from "../lib/desktopBridge";

interface AgentModeModalProps {
  open: boolean;
  onClose: () => void;
  onRunAiText: RunAiTextFn;
}

const STARTER_GOALS = [
  "Organize my Downloads by file type",
  "Find all PDFs in my home folder about invoice and list them",
  "Research Linux security hardening checklist and save notes to ~/Documents",
];

function tierBadgeMeta(tier: AgentTier): { label: string; color: string; bg: string } {
  if (tier === 0) {
    return {
      label: "Tier 0 · Read-Only",
      color: "#38bdf8",
      bg: "rgba(56, 189, 248, 0.14)",
    };
  }
  if (tier === 1) {
    return {
      label: "Tier 1 · Reversible",
      color: "#34d399",
      bg: "rgba(52, 211, 153, 0.14)",
    };
  }
  return {
    label: "Tier 2 · Confirm Required",
    color: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.16)",
  };
}

function statusPillMeta(status: AgentPlanStep["status"]): {
  label: string;
  color: string;
  bg: string;
} {
  switch (status) {
    case "running":
      return { label: "Running", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.16)" };
    case "awaiting_confirm":
      return { label: "Awaiting Confirm", color: "#fbbf24", bg: "rgba(251, 191, 36, 0.2)" };
    case "completed":
      return { label: "Done", color: "#22c55e", bg: "rgba(34, 197, 94, 0.16)" };
    case "skipped":
      return { label: "Skipped", color: "#94a3b8", bg: "rgba(148, 163, 184, 0.16)" };
    case "failed":
      return { label: "Failed", color: "#fb7185", bg: "rgba(244, 63, 94, 0.18)" };
    case "stopped":
      return { label: "Stopped", color: "#f87171", bg: "rgba(248, 113, 113, 0.16)" };
    default:
      return { label: "Pending", color: "#cbd5e1", bg: "rgba(148, 163, 184, 0.12)" };
  }
}

export const AgentModeModal: React.FC<AgentModeModalProps> = ({
  open,
  onClose,
  onRunAiText,
}) => {
  const snap = useDesktopBridgeStatus();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const [tab, setTab] = useState<"planner" | "audit">("planner");
  const [goal, setGoal] = useState("");
  const [maxSteps, setMaxSteps] = useState<number>(snap.health?.agent_max_steps ?? 12);
  const [timeoutSec, setTimeoutSec] = useState<number>(snap.health?.agent_task_timeout_sec ?? 180);

  const [planning, setPlanning] = useState(false);
  const [plan, setPlan] = useState<AgentTaskPlan | null>(null);
  const [running, setRunning] = useState(false);
  const [runOutcome, setRunOutcome] = useState<{
    status: "completed" | "stopped" | "timed_out" | "failed";
    error?: string;
  } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [enablingAgent, setEnablingAgent] = useState(false);

  const [pendingTier2, setPendingTier2] = useState<{
    step: AgentPlanStep;
    resolve: (decision: Tier2ConfirmDecision) => void;
  } | null>(null);

  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditFeedback, setAuditFeedback] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [copiedStepId, setCopiedStepId] = useState<string | null>(null);

  const planAbortRef = useRef<AbortController | null>(null);
  const execAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof snap.health?.agent_max_steps === "number") {
      setMaxSteps(snap.health.agent_max_steps);
    }
    if (typeof snap.health?.agent_task_timeout_sec === "number") {
      setTimeoutSec(snap.health.agent_task_timeout_sec);
    }
  }, [snap.health?.agent_max_steps, snap.health?.agent_task_timeout_sec]);

  const loadAuditLog = useCallback(async () => {
    if (snap.status !== "connected") return;
    setAuditLoading(true);
    try {
      const res = await desktopBridge.getAgentAuditLog();
      if (res.ok && Array.isArray(res.data?.entries)) {
        setAuditEntries(res.data.entries);
      }
    } finally {
      setAuditLoading(false);
    }
  }, [snap.status]);

  useEffect(() => {
    if (open && snap.status === "connected") {
      void loadAuditLog();
    }
  }, [open, snap.status, loadAuditLog]);

  useEffect(() => {
    if (!running) return;
    const startedAt = Date.now();
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Clean up pending confirmation if execution aborts
  const resolvePendingTier2 = (decision: Tier2ConfirmDecision) => {
    setPendingTier2((cur) => {
      if (cur) cur.resolve(decision);
      return null;
    });
  };

  const handleEnableAgentMode = async () => {
    setEnablingAgent(true);
    setErrorMsg(null);
    try {
      const res = await desktopBridge.updateConfig({
        agent_mode_enabled: true,
        agent_max_steps: maxSteps,
        agent_task_timeout_sec: timeoutSec,
      });
      if (!res.ok) {
        setErrorMsg(res.error || "Failed to enable Agent Mode on Kali helper.");
      }
    } finally {
      setEnablingAgent(false);
    }
  };

  const handleGeneratePlan = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!goal.trim() || planning || running) return;
    setErrorMsg(null);
    setRunOutcome(null);
    setPlanning(true);
    const ctrl = new AbortController();
    planAbortRef.current = ctrl;
    try {
      const generated = await generateAgentPlan({
        goal: goal.trim(),
        maxSteps,
        timeoutSec,
        runAiText: onRunAiText,
        signal: ctrl.signal,
      });
      setPlan(generated);
    } catch (err: unknown) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to generate plan.");
      }
    } finally {
      setPlanning(false);
      planAbortRef.current = null;
    }
  };

  const handleStopAgent = () => {
    execAbortRef.current?.abort();
    resolvePendingTier2("stop");
  };

  const handleApproveAndRun = async () => {
    if (!plan || running) return;
    setErrorMsg(null);
    setRunOutcome(null);

    if (snap.status !== "connected") {
      setErrorMsg("Kali Desktop Helper is offline or unauthorized. Connect it first.");
      return;
    }

    const hasTier2 = plan.steps.some((s) => s.tier === 2);
    if (hasTier2 && !snap.health?.agent_mode_enabled) {
      setErrorMsg(
        "This plan includes Tier 2 actions. Click 'Enable Agent Mode' above before running."
      );
      return;
    }

    const ctrl = new AbortController();
    execAbortRef.current = ctrl;
    setRunning(true);

    try {
      const result = await executeAgentPlan({
        plan: { ...plan, maxSteps, timeoutSec },
        signal: ctrl.signal,
        onUpdate: (updated) => setPlan({ ...updated }),
        requestTier2Confirm: (step) =>
          new Promise<Tier2ConfirmDecision>((resolve) => {
            setPendingTier2({ step, resolve });
          }),
        runAiText: onRunAiText,
      });
      setPlan(result.plan);
      setRunOutcome({ status: result.status, error: result.error });
      void loadAuditLog();
    } finally {
      setRunning(false);
      execAbortRef.current = null;
      setPendingTier2(null);
    }
  };

  const handleUndo = async (auditId: string) => {
    setUndoingId(auditId);
    setAuditFeedback(null);
    try {
      const res = await desktopBridge.undoAgentAuditEntry(auditId);
      if (res.ok) {
        setAuditFeedback(res.data?.detail || `Undone action ${auditId}.`);
        await loadAuditLog();
      } else {
        setAuditFeedback(res.error || "Undo failed.");
      }
    } finally {
      setUndoingId(null);
    }
  };

  const handleClearAudit = async () => {
    setAuditFeedback(null);
    const res = await desktopBridge.clearAgentAuditLog();
    if (res.ok) {
      setAuditEntries([]);
      setAuditFeedback("Audit log cleared.");
    } else {
      setAuditFeedback(res.error || "Failed to clear audit log.");
    }
  };

  if (!open) return null;

  const completedCount =
    plan?.steps.filter((s) => s.status === "completed" || s.status === "skipped").length ?? 0;
  const totalCount = plan?.steps.length ?? 0;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mayra-card w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: "rgba(56, 189, 248, 0.14)", color: "var(--m-accent)" }}
            >
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold flex items-center gap-2">
                <span>MAYRA Agent Mode · Multi-Step Kali Tasks</span>
                {running && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-300 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Running
                  </span>
                )}
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                Tier 0 Auto · Tier 1 Allowed · Tier 2 Confirm + Trash-Only Deletes + Audit Undo
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("planner")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === "planner" ? "mayra-accent-btn" : "mayra-panel"
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>Planner</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("audit");
                void loadAuditLog();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === "audit" ? "mayra-accent-btn" : "mayra-panel"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit &amp; Undo ({auditEntries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (running) handleStopAgent();
                onClose();
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              aria-label="Close Agent Mode modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {snap.status !== "connected" && (
            <div className="mayra-panel p-3.5 border border-amber-500/40 flex items-start gap-2.5 text-xs text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Kali Desktop Helper is {snap.status}</div>
                <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                  Start <code className="font-mono-tabular">mayra_desktop.py</code> on Kali and save your token in Settings before running desktop agent plans.
                </div>
              </div>
            </div>
          )}

          {snap.status === "connected" && !snap.health?.agent_mode_enabled && (
            <div className="mayra-panel p-3.5 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-300">Agent Mode is OFF by default</div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    You can preview Tier 0 plans anytime. Enable Agent Mode to permit file moves, safe trash deletes, file writes, and Audit Undo.
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={enablingAgent}
                onClick={() => void handleEnableAgentMode()}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{enablingAgent ? "Enabling..." : "Enable Agent Mode"}</span>
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="mayra-panel p-3 border border-rose-500/40 text-xs text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {tab === "planner" ? (
            <div className="space-y-4">
              {/* Goal Form */}
              <form onSubmit={(e) => void handleGeneratePlan(e)} className="mayra-panel p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="agent-goal-input" className="text-xs font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>Goal for MAYRA Agent</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <label className="flex items-center gap-1.5">
                      <span style={{ color: "var(--m-muted)" }}>Max steps:</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        disabled={running}
                        value={maxSteps}
                        onChange={(e) => setMaxSteps(Math.max(1, Math.min(25, Number(e.target.value) || 12)))}
                        className="mayra-input w-14 px-2 py-1 text-[11px] font-mono-tabular"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span style={{ color: "var(--m-muted)" }}>Timeout (s):</span>
                      <input
                        type="number"
                        min={15}
                        max={600}
                        disabled={running}
                        value={timeoutSec}
                        onChange={(e) =>
                          setTimeoutSec(Math.max(15, Math.min(600, Number(e.target.value) || 180)))
                        }
                        className="mayra-input w-16 px-2 py-1 text-[11px] font-mono-tabular"
                      />
                    </label>
                  </div>
                </div>

                <textarea
                  id="agent-goal-input"
                  rows={2}
                  disabled={running}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder='e.g. "Organize my Downloads by file type" or "Find all PDFs about GST and list them"'
                  className="mayra-input w-full px-3 py-2 text-xs"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STARTER_GOALS.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        disabled={running}
                        onClick={() => setGoal(sample)}
                        className="mayra-card px-2.5 py-1 text-[10px] hover:border-sky-400/50 cursor-pointer"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {planning && (
                      <button
                        type="button"
                        onClick={() => planAbortRef.current?.abort()}
                        className="mayra-card px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={planning || running || !goal.trim()}
                      className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {planning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ListChecks className="w-3.5 h-3.5" />}
                      <span>{planning ? "Planning..." : "Generate Numbered Plan"}</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Inline Tier 2 Confirmation Gate */}
              {pendingTier2 && (
                <div className="rounded-xl p-4 border-2 border-amber-400/70 bg-amber-500/10 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                          Tier 2 Confirmation Required · Step {pendingTier2.step.index}
                        </div>
                        <div className="text-sm font-bold mt-0.5">{pendingTier2.step.title}</div>
                        <div className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                          Tool: <code className="font-mono-tabular">{pendingTier2.step.tool}</code> · Deletes go to{" "}
                          <code className="font-mono-tabular">~/.local/share/mayra/trash</code> (never permanent). Undoable in Audit Log.
                        </div>
                      </div>
                    </div>
                  </div>
                  <pre className="mayra-card p-2.5 text-[11px] font-mono-tabular overflow-x-auto max-h-32">
                    {JSON.stringify(pendingTier2.step.args, null, 2)}
                  </pre>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resolvePendingTier2("approve")}
                      className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve Tier 2 Step</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => resolvePendingTier2("skip")}
                      className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>Skip Step</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => resolvePendingTier2("stop")}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <OctagonX className="w-3.5 h-3.5" />
                      <span>Stop Agent</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Plan Preview & Live Execution */}
              {plan && (
                <div className="mayra-panel p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold">{plan.summary}</div>
                      <div className="text-[11px] flex items-center gap-3 mt-0.5" style={{ color: "var(--m-muted)" }}>
                        <span>{plan.steps.length} numbered step(s)</span>
                        <span>Limit: {maxSteps} steps · {timeoutSec}s timeout</span>
                        {running && (
                          <span className="text-sky-300 font-mono-tabular flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {elapsedSec}s / {timeoutSec}s
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {running ? (
                        <button
                          type="button"
                          onClick={handleStopAgent}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 text-rose-300 border border-rose-500/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <OctagonX className="w-3.5 h-3.5" />
                          <span>Stop Agent Now</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPlan(null);
                              setRunOutcome(null);
                            }}
                            className="mayra-card px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Discard Plan
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleApproveAndRun()}
                            className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{runOutcome ? "Re-Run Plan" : "Approve & Run Plan"}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  {(running || runOutcome) && (
                    <div className="space-y-1">
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${progressPct}%`,
                            backgroundColor:
                              runOutcome?.status === "failed"
                                ? "#fb7185"
                                : runOutcome?.status === "stopped" || runOutcome?.status === "timed_out"
                                  ? "#fbbf24"
                                  : "var(--m-accent)",
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px]" style={{ color: "var(--m-muted)" }}>
                        <span>
                          Progress: {completedCount}/{totalCount} steps ({progressPct}%)
                        </span>
                        {runOutcome && (
                          <span className="font-bold uppercase">
                            {runOutcome.status === "completed"
                              ? "Plan Completed"
                              : runOutcome.error || runOutcome.status}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Step cards */}
                  <div className="space-y-2.5">
                    {plan.steps.map((step) => {
                      const tierMeta = tierBadgeMeta(step.tier);
                      const statusMeta = statusPillMeta(step.status);
                      return (
                        <div key={step.id} className="mayra-card p-3 space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                                >
                                  {step.index}
                                </span>
                                <span className="text-xs font-bold">{step.title}</span>
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                                  style={{ backgroundColor: tierMeta.bg, color: tierMeta.color }}
                                >
                                  {tierMeta.label}
                                </span>
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                                  style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}
                                >
                                  {statusMeta.label}
                                </span>
                                {typeof step.durationMs === "number" && (
                                  <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                                    {step.durationMs}ms
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>
                                <code className="font-mono-tabular">{step.tool}</code> — {step.reason}
                              </div>
                            </div>
                            {step.auditId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setTab("audit");
                                  void loadAuditLog();
                                }}
                                className="mayra-panel px-2 py-0.5 text-[10px] font-mono-tabular cursor-pointer"
                                title="Inspect in Audit Log"
                              >
                                {step.auditId}
                              </button>
                            )}
                          </div>

                          {Object.keys(step.args || {}).length > 0 && (
                            <pre className="mayra-panel px-2.5 py-1.5 text-[10px] font-mono-tabular overflow-x-auto max-h-24">
                              {JSON.stringify(step.args, null, 2)}
                            </pre>
                          )}

                          {step.output && (
                            <div className="mayra-panel p-2.5 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase text-emerald-400">
                                  Step Output
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard.writeText(step.output || "");
                                    setCopiedStepId(step.id);
                                    window.setTimeout(() => setCopiedStepId(null), 1500);
                                  }}
                                  className="text-[10px] flex items-center gap-1 cursor-pointer"
                                  style={{ color: "var(--m-muted)" }}
                                >
                                  {copiedStepId === step.id ? (
                                    <Check className="w-3 h-3 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>{copiedStepId === step.id ? "Copied" : "Copy"}</span>
                                </button>
                              </div>
                              <pre className="text-[11px] whitespace-pre-wrap break-words max-h-48 overflow-y-auto font-sans">
                                {step.output}
                              </pre>
                            </div>
                          )}

                          {step.error && (
                            <div className="text-[11px] text-rose-300 bg-rose-500/10 px-2.5 py-1.5 rounded border border-rose-500/30">
                              {step.error}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Audit Log & Undo Tab */
            <div className="space-y-3">
              <div className="mayra-panel p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div style={{ color: "var(--m-muted)" }}>
                  Local audit log (<code className="font-mono-tabular">~/.config/mayra/audit_log.json</code>) · Secrets redacted · Trash at{" "}
                  <code className="font-mono-tabular">~/.local/share/mayra/trash</code>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={auditLoading}
                    onClick={() => void loadAuditLog()}
                    className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${auditLoading ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    disabled={auditEntries.length === 0}
                    onClick={() => void handleClearAudit()}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear Log</span>
                  </button>
                </div>
              </div>

              {auditFeedback && (
                <div className="mayra-panel p-2.5 text-xs text-emerald-300 border border-emerald-500/30 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{auditFeedback}</span>
                </div>
              )}

              {auditEntries.length === 0 ? (
                <div className="mayra-panel p-6 text-center text-xs" style={{ color: "var(--m-muted)" }}>
                  No audit entries recorded yet. Run an agent plan or Tier 1/2 desktop action to inspect &amp; undo actions here.
                </div>
              ) : (
                <div className="space-y-2">
                  {auditEntries.map((entry) => {
                    const tierMeta = tierBadgeMeta(entry.tier ?? 1);
                    return (
                      <div key={entry.id} className="mayra-card p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <code className="font-mono-tabular font-bold">{entry.endpoint}</code>
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                              style={{ backgroundColor: tierMeta.bg, color: tierMeta.color }}
                            >
                              Tier {entry.tier}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                entry.status === "ok"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              {entry.status}
                            </span>
                            {entry.undone && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-500/15 text-sky-300">
                                Undone
                              </span>
                            )}
                            <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                              {new Date(entry.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <div className="text-[11px] break-all" style={{ color: "var(--m-muted)" }}>
                            {entry.summary}
                          </div>
                        </div>

                        {entry.undoable && !entry.undone && (
                          <button
                            type="button"
                            disabled={undoingId === entry.id}
                            onClick={() => void handleUndo(entry.id)}
                            className="mayra-accent-btn px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {undoingId === entry.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3 h-3" />
                            )}
                            <span>Undo / Restore</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
