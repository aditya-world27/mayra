import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileText,
  Hand,
  History,
  Monitor,
  MousePointer2,
  OctagonX,
  Pause,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  Square,
  Trash2,
} from "lucide-react";
import {
  computerUseEngine,
  ComputerUseSnapshot,
  ComputerUseTaskRecord,
  generateTaskReport,
  previewWorkflowPermissions,
  SavedVisualWorkflow,
  SmartTaskReport,
} from "../lib/computerUseEngine";
import { isCategoryAlwaysAllowed } from "../lib/permissionPrefs";

interface ComputerUsePanelProps {
  helperConnected: boolean;
  geminiConfigured: boolean;
  groqConfigured: boolean;
  getHeaders: () => Promise<Record<string, string>>;
  onOpenPermissions?: () => void;
}

export const ComputerUsePanel: React.FC<ComputerUsePanelProps> = ({
  helperConnected,
  geminiConfigured,
  groqConfigured,
  getHeaders,
  onOpenPermissions,
}) => {
  const [snap, setSnap] = useState<ComputerUseSnapshot>(() => computerUseEngine.getSnapshot());
  const [goalInput, setGoalInput] = useState("");
  const [maxSteps, setMaxSteps] = useState(5);
  const [workflowName, setWorkflowName] = useState("");
  const [rollbackNotice, setRollbackNotice] = useState<string | null>(null);
  const [previewWorkflow, setPreviewWorkflow] = useState<SavedVisualWorkflow | null>(null);
  const [activeReport, setActiveReport] = useState<SmartTaskReport | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const openTaskReport = (rec: ComputerUseTaskRecord) => {
    setActiveReport(generateTaskReport(rec));
    setCopiedReport(false);
  };

  const handleDownloadReport = (rep: SmartTaskReport) => {
    try {
      const blob = new Blob([rep.markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mayra-task-report-${rep.taskId}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore download errors
    }
  };

  useEffect(() => {
    computerUseEngine.attachEmergencyHotkey();
    return computerUseEngine.subscribe(setSnap);
  }, []);

  const isRunning = ["capturing", "reasoning", "acting", "verifying", "awaiting_confirm"].includes(snap.status);
  const isPaused = snap.status === "paused";
  const progressPct = snap.maxSteps > 0 ? Math.min(100, Math.round((snap.currentStep / snap.maxSteps) * 100)) : 0;
  const screenAllowed = isCategoryAlwaysAllowed("screen_capture");
  const accessAllowed = isCategoryAlwaysAllowed("accessibility");
  const hasAnyAi = geminiConfigured || groqConfigured;

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalInput.trim() || isRunning) return;
    void computerUseEngine.startTask({
      goal: goalInput.trim(),
      maxSteps,
      getHeaders,
    });
  };

  const statusTone: Record<string, string> = {
    idle: "text-slate-300 border-white/15 bg-white/5",
    capturing: "text-sky-200 border-sky-400/40 bg-sky-500/15",
    reasoning: "text-indigo-200 border-indigo-400/40 bg-indigo-500/15",
    acting: "text-amber-200 border-amber-400/40 bg-amber-500/15",
    verifying: "text-cyan-200 border-cyan-400/40 bg-cyan-500/15",
    awaiting_confirm: "text-rose-200 border-rose-400/50 bg-rose-500/20",
    paused: "text-amber-200 border-amber-400/40 bg-amber-500/15",
    manual_takeover: "text-violet-200 border-violet-400/40 bg-violet-500/15",
    completed: "text-emerald-200 border-emerald-400/40 bg-emerald-500/15",
    stopped: "text-rose-200 border-rose-400/40 bg-rose-500/15",
    error: "text-rose-200 border-rose-400/40 bg-rose-500/15",
  };

  return (
    <div className="space-y-4">
      {/* Honest Permission & Capability Status Bar */}
      <div className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--m-text)" }}>
              <MousePointer2 className="w-4 h-4" />
              <span>Computer Use Engine (Perception → Reasoning → Action → Verification)</span>
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Emergency Stop hotkey: <strong className="font-semibold">Ctrl+Shift+Esc</strong> · Sensitive actions always require explicit confirmation.
            </p>
          </div>
          <span className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold uppercase tracking-wide ${statusTone[snap.status] || statusTone.idle}`}>
            {snap.status.replace(/_/g, " ")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className={`px-2 py-1 rounded border ${helperConnected ? "border-emerald-400/40 text-emerald-300 bg-emerald-500/10" : "border-amber-400/40 text-amber-300 bg-amber-500/10"}`}>
            Desktop Helper: {helperConnected ? "Connected (Physical OS control ready)" : "Offline (Preview/planning mode only)"}
          </span>
          <span className={`px-2 py-1 rounded border ${snap.screenActive ? "border-emerald-400/40 text-emerald-300 bg-emerald-500/10" : "border-white/15 text-slate-300 bg-white/5"}`}>
            Screen Frame: {snap.screenActive ? `Live (${snap.screenSource})` : "Not shared"}
          </span>
          <span className={`px-2 py-1 rounded border ${screenAllowed && accessAllowed ? "border-emerald-400/40 text-emerald-300 bg-emerald-500/10" : "border-amber-400/40 text-amber-300 bg-amber-500/10"}`}>
            Prefs: Screen {screenAllowed ? "ON" : "Ask"} · Cursor/Keys {accessAllowed ? "ON" : "Ask"}
          </span>
          {!hasAnyAi && (
            <span className="px-2 py-1 rounded border border-rose-400/40 text-rose-300 bg-rose-500/10">
              AI Key missing (configure Gemini/Groq/Ollama)
            </span>
          )}
          {onOpenPermissions && (
            <button
              type="button"
              onClick={onOpenPermissions}
              className="mayra-panel px-2.5 py-1 text-[11px] font-medium cursor-pointer ml-auto"
            >
              Manage Permissions
            </button>
          )}
        </div>
      </div>

      {/* Sensitive Action Confirmation Banner */}
      {snap.pendingConfirm && (
        <div className="rounded-xl border border-rose-500/60 bg-rose-950/50 p-4 space-y-2.5">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1 min-w-0">
              <div className="text-xs font-bold text-rose-100">
                Confirmation Required: Sensitive Action ({snap.pendingConfirm.type})
              </div>
              <p className="text-xs text-rose-200/90">{snap.pendingConfirm.reason}</p>
              <div className="text-[11px] text-rose-200/80 font-mono break-all">
                {JSON.stringify(snap.pendingConfirm)}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => computerUseEngine.resolvePendingConfirm(true)}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Approve This Step
            </button>
            <button
              type="button"
              onClick={() => computerUseEngine.resolvePendingConfirm(false)}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              Deny &amp; Stop
            </button>
          </div>
        </div>
      )}

      {/* Goal Input & Control Bar + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 mayra-card p-4 space-y-3">
          <form onSubmit={handleStart} className="space-y-3">
            <label className="block text-xs font-semibold" style={{ color: "var(--m-text)" }}>
              Natural Language Goal
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="e.g. Inspect active screen, open Settings, or verify an error dialog"
                className="mayra-input flex-1 min-w-[200px] px-3 py-2 text-xs"
              />
              <select
                aria-label="Max steps"
                value={maxSteps}
                onChange={(e) => setMaxSteps(Number(e.target.value))}
                className="mayra-input px-2.5 py-2 text-xs"
              >
                {[2, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>{n} steps</option>
                ))}
              </select>
              <button
                type="submit"
                disabled={isRunning || !goalInput.trim()}
                className="mayra-accent-btn px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Task</span>
              </button>
            </div>
          </form>

          {/* Primary Lifecycle Controls */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
            <button
              type="button"
              onClick={() =>
                snap.screenSource === "browser"
                  ? computerUseEngine.stopScreenShare()
                  : void computerUseEngine.startBrowserScreenShare()
              }
              className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {snap.screenSource === "browser" ? <Square className="w-3.5 h-3.5 text-rose-400" /> : <Monitor className="w-3.5 h-3.5" />}
              <span>{snap.screenSource === "browser" ? "Stop Screen Share" : "Share Screen"}</span>
            </button>

            <button
              type="button"
              onClick={() => computerUseEngine.setCursorHighlight(!snap.cursorHighlightEnabled)}
              className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>AI Cursor: {snap.cursorHighlightEnabled ? "ON" : "OFF"}</span>
            </button>

            {isPaused ? (
              <button
                type="button"
                onClick={() => computerUseEngine.resume()}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!isRunning}
                onClick={() => computerUseEngine.pause()}
                className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            )}

            <button
              type="button"
              disabled={!isRunning && !isPaused}
              onClick={() => computerUseEngine.manualTakeover()}
              className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Manual Takeover</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const res = await computerUseEngine.undoLastReversibleAction();
                setRollbackNotice(res.message);
              }}
              className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              title="Undo last reversible desktop action (Feature A)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo Last</span>
            </button>

            <button
              type="button"
              onClick={() => computerUseEngine.emergencyStop()}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span>Emergency Stop</span>
            </button>
          </div>
          {rollbackNotice && (
            <div className="text-[11px] px-2.5 py-1.5 rounded border border-sky-400/30 bg-sky-500/10 text-sky-200 flex items-center justify-between gap-2">
              <span>{rollbackNotice}</span>
              <button type="button" onClick={() => setRollbackNotice(null)} className="text-[10px] underline cursor-pointer">Dismiss</button>
            </div>
          )}

          {/* Progress Bar & Active Step */}
          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
            <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--m-muted)" }}>
              <span>
                Step <strong className="tabular-nums">{snap.currentStep}</strong> / {snap.maxSteps}
                {snap.lastVisualChangePct !== null ? ` · Visual change: ${snap.lastVisualChangePct}%` : ""}
              </span>
              <span className="tabular-nums">{progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {snap.currentAction && (
              <div className="text-xs pt-1" style={{ color: "var(--m-text)" }}>
                Current action: <strong>{snap.currentAction.type}</strong>
                {snap.currentAction.label ? ` → ${snap.currentAction.label}` : ""}
                <span className="block text-[11px]" style={{ color: "var(--m-muted)" }}>
                  {snap.currentAction.reason}
                </span>
              </div>
            )}
            {snap.lastError && (
              <div className="text-[11px] text-amber-300 flex items-start gap-1.5 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{snap.lastError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Live Frame Preview */}
        <div className="lg:col-span-2 mayra-card p-4 space-y-2 flex flex-col">
          <div className="text-xs font-semibold flex items-center justify-between" style={{ color: "var(--m-text)" }}>
            <span>Live Screen Preview</span>
            <span className="text-[10px] font-normal" style={{ color: "var(--m-muted)" }}>
              {snap.screenActive ? snap.screenSource : "Idle"}
            </span>
          </div>
          <div className="relative flex-1 min-h-[180px] rounded-lg border border-white/10 bg-black/50 overflow-hidden flex items-center justify-center">
            {snap.lastFrameDataUrl ? (
              <img
                src={snap.lastFrameDataUrl}
                alt="Latest observed screen frame"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center p-4 space-y-1">
                <Monitor className="w-6 h-6 mx-auto opacity-40" />
                <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Click &ldquo;Share Screen&rdquo; or connect local desktop-helper to observe live frames.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Step Log + Save Reusable Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="mayra-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>
              Active Run Steps ({snap.steps.length})
            </h4>
            {snap.steps.length > 0 && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={workflowName}
                  onChange={(e) => setWorkflowName(e.target.value)}
                  placeholder="Workflow name..."
                  className="mayra-input px-2 py-1 text-[11px] w-32"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (computerUseEngine.saveWorkflowFromCurrent(workflowName || snap.goal.slice(0, 28))) {
                      setWorkflowName("");
                    }
                  }}
                  className="mayra-panel px-2 py-1 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  <span>Save</span>
                </button>
              </div>
            )}
          </div>

          {snap.steps.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              No steps executed in this run yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {snap.steps.map((s) => (
                <div key={`${s.step}-${s.timestamp}`} className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-[11px] space-y-0.5">
                  <div className="flex items-center justify-between gap-2 font-semibold" style={{ color: "var(--m-text)" }}>
                    <span className="flex items-center gap-1.5">
                      {s.verified ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
                      Step {s.step}: {s.action.type}
                    </span>
                    <span className="text-[10px] tabular-nums" style={{ color: "var(--m-muted)" }}>
                      {s.visualChangePct !== null ? `Δ ${s.visualChangePct}%` : s.phase}
                    </span>
                  </div>
                  <div style={{ color: "var(--m-muted)" }}>{s.resultText}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Saved Visual Workflows & Task History */}
        <section className="mayra-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold flex items-center gap-1.5" style={{ color: "var(--m-text)" }}>
              <History className="w-3.5 h-3.5" />
              <span>Saved Workflows ({snap.workflows.length}) &amp; History ({snap.history.length})</span>
            </h4>
            {snap.history.length > 0 && (
              <button
                type="button"
                onClick={() => computerUseEngine.clearHistory()}
                className="mayra-panel px-2 py-1 text-[10px] cursor-pointer"
              >
                Clear History
              </button>
            )}
          </div>

          {snap.workflows.length > 0 && (
            <div className="space-y-1.5">
              {snap.workflows.map((wf) => (
                <div key={wf.id} className="rounded-lg border border-sky-400/25 bg-sky-500/5 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-semibold truncate" style={{ color: "var(--m-text)" }}>{wf.name}</div>
                    <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>{wf.actions.length} step(s)</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setPreviewWorkflow(wf)}
                      className="mayra-accent-btn px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      Preview &amp; Replay
                    </button>
                    <button
                      type="button"
                      onClick={() => computerUseEngine.deleteWorkflow(wf.id)}
                      className="mayra-panel p-1 text-rose-400 cursor-pointer"
                      aria-label={`Delete workflow ${wf.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Resumable Task Checkpoints (Feature B) */}
          {snap.checkpoints.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
              <div className="text-[11px] font-semibold" style={{ color: "var(--m-muted)" }}>
                Saved Checkpoints ({snap.checkpoints.length}) — Resume safely
              </div>
              {snap.checkpoints.slice(0, 3).map((cp) => (
                <div key={cp.id} className="rounded-lg border border-amber-400/25 bg-amber-500/5 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="truncate font-medium" style={{ color: "var(--m-text)" }}>{cp.goal}</div>
                    <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                      Next step {cp.nextStep}/{cp.maxSteps} · {cp.reason}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => void computerUseEngine.resumeFromCheckpoint(cp.id, getHeaders)}
                      className="mayra-accent-btn px-2 py-0.5 text-[10px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => computerUseEngine.deleteCheckpoint(cp.id)}
                      className="mayra-panel p-1 text-rose-400 cursor-pointer"
                      aria-label="Delete checkpoint"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {snap.history.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                Completed Computer Use runs will appear here.
              </p>
            ) : (
              snap.history.map((h) => (
                <div key={h.id} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate" style={{ color: "var(--m-text)" }}>{h.goal}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] uppercase" style={{ color: "var(--m-muted)" }}>
                        {h.status} · {h.mode === "helper" ? "OS" : "preview"}
                      </span>
                      <button
                        type="button"
                        onClick={() => openTaskReport(h)}
                        className="mayra-panel px-1.5 py-0.5 text-[10px] flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-2.5 h-2.5" />
                        <span>Report</span>
                      </button>
                    </div>
                  </div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    {h.steps.length} step(s) · {new Date(h.startedAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Feature I: Workflow Permission Preview Modal */}
      {previewWorkflow && (() => {
        const preview = previewWorkflowPermissions(previewWorkflow.actions);
        return (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="mayra-card max-w-md w-full p-5 space-y-3 border border-sky-400/40">
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: "var(--m-text)" }}>
                <ShieldAlert className="w-4 h-4 text-sky-400" />
                <span>Workflow Permission Preview: {previewWorkflow.name}</span>
              </div>
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>{preview.summary}</p>
              <div className="mayra-panel p-3 space-y-1.5 text-[11px]">
                <div><strong>Steps:</strong> {preview.totalSteps} ({preview.actionTypes.join(", ")})</div>
                <div><strong>Local Helper Required:</strong> {preview.requiresHelper ? "Yes" : "No"}</div>
                {preview.apps.length > 0 && <div><strong>Apps/Windows:</strong> {preview.apps.join(", ")}</div>}
                {preview.urls.length > 0 && <div><strong>URLs:</strong> {preview.urls.join(", ")}</div>}
                {preview.riskySteps.length > 0 && (
                  <div className="text-amber-300">
                    <strong>Sensitive steps (will ask confirm):</strong>{" "}
                    {preview.riskySteps.map((r) => `#${r.step} ${r.type}`).join(", ")}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewWorkflow(null)}
                  className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wf = previewWorkflow;
                    setPreviewWorkflow(null);
                    void computerUseEngine.startTask({
                      goal: wf.goal,
                      maxSteps: wf.actions.length,
                      presetActions: wf.actions,
                      getHeaders,
                    });
                  }}
                  className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                >
                  Confirm &amp; Replay
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Feature J: Smart Task Report Modal */}
      {activeReport && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="mayra-card max-w-xl w-full p-5 space-y-3 border border-emerald-400/30 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold" style={{ color: "var(--m-text)" }}>
                Smart Task Report
              </h4>
              <button type="button" onClick={() => setActiveReport(null)} className="mayra-panel px-2 py-1 text-xs cursor-pointer">
                Close
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-[11px]">
              <div className="mayra-panel p-2"><div className="opacity-70">Completed</div><div className="font-bold">{activeReport.completedCount}</div></div>
              <div className="mayra-panel p-2"><div className="opacity-70">Verified</div><div className="font-bold text-emerald-300">{activeReport.verifiedCount}</div></div>
              <div className="mayra-panel p-2"><div className="opacity-70">Blocked</div><div className="font-bold text-amber-300">{activeReport.blockedCount}</div></div>
              <div className="mayra-panel p-2"><div className="opacity-70">Failed</div><div className="font-bold text-rose-300">{activeReport.failedCount}</div></div>
              <div className="mayra-panel p-2"><div className="opacity-70">Rolled Back</div><div className="font-bold text-sky-300">{activeReport.rolledBackCount}</div></div>
            </div>
            <pre className="mayra-panel p-3 text-[11px] font-mono overflow-auto flex-1 whitespace-pre-wrap">
              {activeReport.markdown}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(activeReport.markdown);
                  setCopiedReport(true);
                }}
                className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>{copiedReport ? "Copied!" : "Copy Markdown"}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadReport(activeReport)}
                className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export .md</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
