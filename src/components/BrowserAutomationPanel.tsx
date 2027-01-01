import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  EyeOff,
  FileCode2,
  Globe,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Video,
} from "lucide-react";
import { callDesktopHelper } from "../lib/desktopBridge";
import {
  analyzeFormsFromHtml,
  BrowserRunController,
  BrowserStepAction,
  BrowserStepExecutor,
  BrowserTaskRunState,
  BrowserWorkflow,
  BrowserWorkflowStep,
  decomposeBrowserGoal,
  deleteWorkflowStep,
  DetectedBrowserForm,
  executeBrowserTaskPlan,
  loadBrowserCheckpoint,
  loadBrowserWorkflows,
  mapFormValues,
  previewFormSubmission,
  recordWorkflowStep,
  saveBrowserWorkflows,
  updateWorkflowStep,
} from "../lib/browserAutomationEngine";

interface BrowserAutomationPanelProps {
  helperConnected: boolean;
}

const PRESET_GOALS = [
  "Open YouTube and search for cybersecurity tutorials",
  "Open https://en.wikipedia.org/wiki/Kali_Linux and summarize headings",
  "Open https://httpbin.org/forms/post and detect form fields and required rules",
];

const STEP_ACTION_OPTIONS: BrowserStepAction[] = [
  "open_url",
  "navigate",
  "search_site",
  "search",
  "read_page",
  "extract_text",
  "get_page_info",
  "accessibility_tree",
  "analyze_page",
  "extract_structured",
  "detect_forms",
  "click_text",
  "click_element",
  "dblclick",
  "hover",
  "check",
  "uncheck",
  "fill",
  "press",
  "wait",
  "select_option",
  "submit_form",
  "scroll",
  "list_tabs",
  "new_tab",
  "switch_tab",
  "close_tab",
  "screenshot",
  "upload_file",
  "download_file",
];

export const BrowserAutomationPanel: React.FC<BrowserAutomationPanelProps> = ({
  helperConnected,
}) => {
  const controllerRef = useRef<BrowserRunController>(new BrowserRunController());
  const [goal, setGoal] = useState(PRESET_GOALS[0]);
  const [plannedSteps, setPlannedSteps] = useState<BrowserWorkflowStep[]>(() =>
    decomposeBrowserGoal(PRESET_GOALS[0])
  );
  const [runState, setRunState] = useState<BrowserTaskRunState | null>(() => loadBrowserCheckpoint());
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingConfirmStep, setPendingConfirmStep] = useState<BrowserWorkflowStep | null>(null);
  const confirmResolverRef = useRef<((ok: boolean) => void) | null>(null);
  const [headlessMode, setHeadlessMode] = useState(false);
  const [helperMetrics, setHelperMetrics] = useState<{
    domActions: number;
    screenshots: number;
    avgLatencyMs: number;
    tabCount: number;
    recentActivity: Array<{ ts: string; message: string; ok: boolean; elapsed_ms: number }>;
  }>({ domActions: 0, screenshots: 0, avgLatencyMs: 0, tabCount: 0, recentActivity: [] });
  const [allowlistMode, setAllowlistMode] = useState<"all_public" | "allowlist_only">("all_public");
  const [allowedDomainsInput, setAllowedDomainsInput] = useState("");
  const [blockedDomainsInput, setBlockedDomainsInput] = useState("");

  // Smart Form Assistant state
  const [sampleHtml, setSampleHtml] = useState(
    `<form id="contact" action="/submit" method="post">\n  <label for="full_name">Full Name</label>\n  <input id="full_name" name="full_name" type="text" required />\n  <label for="email">Email</label>\n  <input id="email" name="email" type="email" required />\n  <label for="password">Password</label>\n  <input id="password" name="password" type="password" required />\n  <label for="topic">Topic</label>\n  <select id="topic" name="topic"><option value="support">Support</option><option value="feedback">Feedback</option></select>\n</form>`
  );
  const [formValuesJson, setFormValuesJson] = useState(
    JSON.stringify({ full_name: "Aditya", email: "user@example.com", password: "should_be_blocked", topic: "support" }, null, 2)
  );
  const [detectedForms, setDetectedForms] = useState<DetectedBrowserForm[]>([]);

  // Workflow Recorder state
  const [workflows, setWorkflows] = useState<BrowserWorkflow[]>(() => loadBrowserWorkflows());
  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(() => loadBrowserWorkflows()[0]?.id || "");
  const [recording, setRecording] = useState(false);
  const [newWfName, setNewWfName] = useState("Research Flow");
  const [recAction, setRecAction] = useState<BrowserStepAction>("open_url");
  const [recLabel, setRecLabel] = useState("Open reference page");
  const [recTarget, setRecTarget] = useState("https://example.com");
  const [recInput, setRecInput] = useState("");
  const [varKey, setVarKey] = useState("query");
  const [varValue, setVarValue] = useState("Kali Linux");

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.id === activeWorkflowId) || null,
    [workflows, activeWorkflowId]
  );

  const realExecutor: BrowserStepExecutor = async (payload) => {
    const res = await callDesktopHelper<Record<string, unknown>>(
      "/browser_task",
      { ...payload, headless: headlessMode },
      {
        skipConfirm: true,
        timeoutMs: 30000,
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        error: res.error || "Desktop helper unreachable or step failed.",
        security_blocked: Boolean(res.data?.security_blocked),
        needs_confirmation: Boolean(res.data?.needs_confirmation),
      };
    }
    return {
      ok: true,
      ...(res.data || {}),
    };
  };

  const refreshBrowserStatus = async () => {
    const res = await callDesktopHelper<Record<string, unknown>>(
      "/browser_task",
      { action: "status" },
      { skipConfirm: true, silent: true, timeoutMs: 8000 }
    );
    if (res.ok && res.data) {
      const d = res.data;
      setHelperMetrics({
        domActions: Number(d.total_dom_actions || 0),
        screenshots: Number(d.total_screenshots || 0),
        avgLatencyMs: Number(d.avg_latency_ms || 0),
        tabCount: Number(d.tab_count || 0),
        recentActivity: Array.isArray(d.recent_activity)
          ? (d.recent_activity as Array<{ ts: string; message: string; ok: boolean; elapsed_ms: number }>)
          : [],
      });
      if (typeof d.headless === "boolean") setHeadlessMode(d.headless);
      const pol = d.permissions_policy as Record<string, unknown> | undefined;
      if (pol) {
        if (pol.allowlist_mode === "allowlist_only" || pol.allowlist_mode === "all_public") {
          setAllowlistMode(pol.allowlist_mode);
        }
        if (Array.isArray(pol.allowed_domains)) setAllowedDomainsInput((pol.allowed_domains as string[]).join(", "));
        if (Array.isArray(pol.blocked_domains)) setBlockedDomainsInput((pol.blocked_domains as string[]).join(", "));
      }
    }
  };

  const handleToggleHeadless = async () => {
    const next = !headlessMode;
    setHeadlessMode(next);
    if (!helperConnected) {
      setNotice(`Mode set to ${next ? "Headless (background)" : "Headed (visible Chromium)"} for next task.`);
      return;
    }
    const res = await callDesktopHelper<Record<string, unknown>>(
      "/browser_task",
      { action: "set_mode", headless: next },
      { skipConfirm: true, timeoutMs: 20000 }
    );
    if (res.ok) {
      setNotice(`Myra: Switched browser to ${next ? "Headless" : "Headed"} mode (persistent profile preserved).`);
      void refreshBrowserStatus();
    } else {
      setNotice(res.error || "Could not switch browser mode.");
    }
  };

  const handleReconnectBrowser = async () => {
    const res = await callDesktopHelper<Record<string, unknown>>(
      "/browser_task",
      { action: "reconnect", headless: headlessMode },
      { skipConfirm: true, timeoutMs: 20000 }
    );
    if (res.ok) {
      setNotice("Myra: Persistent Chromium session reconnected cleanly.");
      void refreshBrowserStatus();
    } else {
      setNotice(res.error || "Browser reconnect failed.");
    }
  };

  const handleSaveDomainPolicy = async () => {
    const allowed = allowedDomainsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const blocked = blockedDomainsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await callDesktopHelper<Record<string, unknown>>(
      "/browser_task",
      {
        action: "set_policy",
        allowlist_mode: allowlistMode,
        allowed_domains: allowed,
        blocked_domains: blocked,
      },
      { skipConfirm: true, timeoutMs: 10000 }
    );
    if (res.ok) {
      setNotice("Saved browser domain access policy.");
      void refreshBrowserStatus();
    } else {
      setNotice(res.error || "Could not save domain policy.");
    }
  };

  useEffect(() => {
    if (helperConnected) {
      void refreshBrowserStatus();
    }
  }, [helperConnected]);

  const askConfirm = (step: BrowserWorkflowStep) =>
    new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setPendingConfirmStep(step);
    });

  const handleConfirmDecision = (approved: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setPendingConfirmStep(null);
    resolver?.(approved);
  };

  const handleDecompose = () => {
    const steps = decomposeBrowserGoal(goal);
    setPlannedSteps(steps);
    setNotice(`Planned ${steps.length} sequential browser step(s).`);
  };

  const handleRunPlan = async (stepsToRun: BrowserWorkflowStep[], resumeFromIndex = 0, vars?: Record<string, string>) => {
    controllerRef.current.reset();
    setNotice(null);
    const result = await executeBrowserTaskPlan({
      goal: goal || "Browser workflow",
      steps: stepsToRun,
      variables: vars || {},
      executor: realExecutor,
      controller: controllerRef.current,
      resumeFromIndex,
      allowConfirm: askConfirm,
      onUpdate: setRunState,
    });
    setRunState(result);
    if (!helperConnected && result.status === "failed") {
      setNotice("Desktop Helper is offline. Connect local mayra_desktop.py on 127.0.0.1:8765 to execute live browser steps.");
    }
  };

  const handlePause = () => {
    controllerRef.current.pause();
    setNotice("Pause requested — will pause cleanly before the next step.");
  };

  const handleResume = () => {
    controllerRef.current.resume();
    setNotice("Resumed browser execution.");
  };

  const handleEmergencyStop = () => {
    controllerRef.current.stop();
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
      confirmResolverRef.current = null;
      setPendingConfirmStep(null);
    }
    if (helperConnected) {
      void callDesktopHelper("/stop", {}, { skipConfirm: true, silent: true, timeoutMs: 5000 });
      void callDesktopHelper("/browser_task", { action: "stop" }, { skipConfirm: true, silent: true, timeoutMs: 5000 });
    }
    setNotice("Emergency Stop triggered — remaining browser steps halted immediately.");
  };

  const handleCopySummary = async () => {
    if (!runState?.summaryMarkdown) return;
    try {
      await navigator.clipboard.writeText(runState.summaryMarkdown);
      setNotice("Copied task summary Markdown to clipboard.");
    } catch {
      setNotice("Could not copy automatically — clipboard access blocked.");
    }
  };

  const handleAnalyzeForms = () => {
    const forms = analyzeFormsFromHtml(sampleHtml);
    setDetectedForms(forms);
    setNotice(`Detected ${forms.length} form(s) with automatic password/OTP/token exclusion.`);
  };

  const formPreviews = useMemo(() => {
    let parsedValues: Record<string, string> = {};
    try {
      const obj = JSON.parse(formValuesJson);
      if (obj && typeof obj === "object") parsedValues = obj as Record<string, string>;
    } catch {
      return [];
    }
    return detectedForms.map((f) => {
      const mapping = mapFormValues(f, parsedValues);
      return previewFormSubmission(f, mapping);
    });
  }, [detectedForms, formValuesJson]);

  const persistWorkflows = (next: BrowserWorkflow[]) => {
    setWorkflows(next);
    saveBrowserWorkflows(next);
  };

  const handleCreateWorkflow = () => {
    const now = new Date().toISOString();
    const wf: BrowserWorkflow = {
      id: `bwf_${Date.now().toString(36)}`,
      name: newWfName.trim() || "New Browser Workflow",
      description: "Recorded safe browser steps (passwords/tokens excluded).",
      variables: { [varKey.trim() || "query"]: varValue },
      steps: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [wf, ...workflows];
    persistWorkflows(next);
    setActiveWorkflowId(wf.id);
    setRecording(true);
    setNotice(`Created & started recording "${wf.name}".`);
  };

  const handleRecordStep = () => {
    if (!activeWorkflow) {
      handleCreateWorkflow();
      return;
    }
    const res = recordWorkflowStep(activeWorkflow, {
      action: recAction,
      label: recLabel.trim() || recAction,
      url: recAction === "open_url" || recAction === "new_tab" || recAction === "download_file" ? recTarget : undefined,
      query: recAction === "search" ? recTarget : undefined,
      selectorOrText:
        recAction === "click_text" || recAction === "click_element" || recAction === "fill" || recAction === "select_option" || recAction === "submit_form"
          ? recTarget
          : undefined,
      inputText: recAction === "fill" || recAction === "select_option" ? recInput : undefined,
      maxRetries: 1,
    });
    if (!res.recorded) {
      setNotice(res.reason || "Step skipped for safety.");
      return;
    }
    persistWorkflows(workflows.map((w) => (w.id === activeWorkflow.id ? res.workflow : w)));
    setNotice(`Recorded step: ${recLabel || recAction}`);
  };

  const handleDeleteStep = (stepId: string) => {
    if (!activeWorkflow) return;
    persistWorkflows(workflows.map((w) => (w.id === activeWorkflow.id ? deleteWorkflowStep(w, stepId) : w)));
  };

  const handleUpdateStepLabel = (stepId: string, label: string) => {
    if (!activeWorkflow) return;
    persistWorkflows(workflows.map((w) => (w.id === activeWorkflow.id ? updateWorkflowStep(w, stepId, { label }) : w)));
  };

  const handleAddVariable = () => {
    if (!activeWorkflow || !varKey.trim()) return;
    const next = workflows.map((w) =>
      w.id === activeWorkflow.id
        ? { ...w, variables: { ...w.variables, [varKey.trim()]: varValue }, updatedAt: new Date().toISOString() }
        : w
    );
    persistWorkflows(next);
    setNotice(`Saved variable {{${varKey.trim()}}}.`);
  };

  const completedCount = runState?.steps.filter((s) => s.status === "completed").length || 0;
  const totalCount = runState?.steps.length || 0;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const automationStatusBadge = pendingConfirmStep
    ? { label: "Waiting for User Approval", cls: "bg-amber-500/15 text-amber-400" }
    : runState?.status === "running"
      ? { label: "Automation Running", cls: "bg-sky-500/15 text-sky-400" }
      : runState?.status === "completed"
        ? { label: "Task Completed", cls: "bg-emerald-500/15 text-emerald-400" }
        : runState?.status === "failed" || runState?.status === "stopped"
          ? { label: "Automation Failed", cls: "bg-rose-500/15 text-rose-400" }
          : null;

  return (
    <div className="space-y-4">
      {/* Status & Controls Bar */}
      <section className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
            <div className="min-w-0">
              <div className="text-sm font-semibold flex flex-wrap items-center gap-2" style={{ color: "var(--m-text)" }}>
                <span>Browser Automation Engine</span>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    helperConnected ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
                  }`}
                >
                  {helperConnected ? "Browser Connected" : "Browser Disconnected"}
                </span>
                {automationStatusBadge && (
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${automationStatusBadge.cls}`}>
                    {automationStatusBadge.label}
                  </span>
                )}
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                  <ShieldCheck className="w-3 h-3 inline mr-1 -mt-0.5" />
                  DOM-First
                </span>
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                Active URL: {runState?.activeUrl || "none"} · Mode: {headlessMode ? "Headless" : "Headed"} · Tabs: {helperMetrics.tabCount} · DOM actions: {helperMetrics.domActions} (avg {helperMetrics.avgLatencyMs}ms) · Screenshots: {helperMetrics.screenshots}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleHeadless()}
              className="mayra-panel px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer"
              title="Switch between visible Headed window and background Headless mode"
            >
              {headlessMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {headlessMode ? "Headless" : "Headed"}
            </button>
            <button
              type="button"
              onClick={() => void handleReconnectBrowser()}
              disabled={!helperConnected}
              className="mayra-panel px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40"
              title="Reconnect persistent Playwright Chromium session"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reconnect
            </button>
            <button
              type="button"
              onClick={handlePause}
              disabled={runState?.status !== "running"}
              className="mayra-panel px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
            <button
              type="button"
              onClick={handleResume}
              disabled={runState?.status !== "paused"}
              className="mayra-panel px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" /> Resume
            </button>
            <button
              type="button"
              onClick={handleEmergencyStop}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" /> Emergency Stop
            </button>
          </div>
        </div>

        {/* Domain Access Policy & Live Helper Activity */}
        <div className="pt-2 border-t flex flex-wrap items-center gap-2 text-[11px]" style={{ borderColor: "var(--m-border)" }}>
          <select
            value={allowlistMode}
            onChange={(e) => setAllowlistMode(e.target.value as "all_public" | "allowlist_only")}
            className="rounded-lg px-2 py-1 border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
            aria-label="Domain access mode"
          >
            <option value="all_public" className="bg-slate-900">All public domains (except blocked)</option>
            <option value="allowlist_only" className="bg-slate-900">Allowlist only</option>
          </select>
          <input
            value={allowedDomainsInput}
            onChange={(e) => setAllowedDomainsInput(e.target.value)}
            placeholder="Allowed domains (e.g. youtube.com, github.com)"
            className="flex-1 min-w-[180px] rounded-lg px-2 py-1 border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <input
            value={blockedDomainsInput}
            onChange={(e) => setBlockedDomainsInput(e.target.value)}
            placeholder="Blocked domains"
            className="w-44 rounded-lg px-2 py-1 border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <button
            type="button"
            onClick={() => void handleSaveDomainPolicy()}
            disabled={!helperConnected}
            className="mayra-panel px-2.5 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-40"
          >
            Save Policy
          </button>
          <button
            type="button"
            onClick={() => void refreshBrowserStatus()}
            disabled={!helperConnected}
            className="mayra-panel px-2.5 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-40"
          >
            Sync Status
          </button>
        </div>

        {helperMetrics.recentActivity.length > 0 && (
          <div className="rounded-lg border p-2 max-h-28 overflow-y-auto space-y-0.5 text-[11px]" style={{ borderColor: "var(--m-border)" }}>
            {helperMetrics.recentActivity.slice(-8).map((entry, idx) => (
              <div key={`${entry.ts}-${idx}`} className={entry.ok ? "" : "text-rose-400"} style={entry.ok ? { color: "var(--m-muted)" } : undefined}>
                {entry.message}
                {entry.elapsed_ms > 0 ? ` (${entry.elapsed_ms}ms)` : ""}
              </div>
            ))}
          </div>
        )}

        {notice && (
          <div className="text-xs px-3 py-2 rounded-lg border" style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}>
            {notice}
          </div>
        )}

        {pendingConfirmStep && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Confirm sensitive step <strong>{pendingConfirmStep.action}</strong> ({pendingConfirmStep.label})?
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleConfirmDecision(false)}
                className="mayra-panel px-2.5 py-1 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDecision(true)}
                className="mayra-accent-btn px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                Approve Step
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Multi-Step Task Planner & Runner */}
      <section className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
              Multi-Step Browser Task Runner
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Sequential execution with smart locator fallbacks, checkpoints, safe bounded retries &amp; no-repeat irreversible guard.
            </p>
          </div>
          {runState?.summaryMarkdown && (
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="mayra-panel px-2.5 py-1 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              <ClipboardCopy className="w-3 h-3" /> Copy Summary
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Describe a multi-step browser task..."
            className="flex-1 min-w-[220px] rounded-lg px-3 py-2 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <button type="button" onClick={handleDecompose} className="mayra-panel px-3 py-2 text-xs font-medium cursor-pointer">
            Plan Steps
          </button>
          <button
            type="button"
            onClick={() => void handleRunPlan(plannedSteps)}
            className="mayra-accent-btn px-3 py-2 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Run Task
          </button>
          {runState && runState.checkpointIndex > 0 && runState.checkpointIndex < plannedSteps.length && runState.status !== "running" && (
            <button
              type="button"
              onClick={() => void handleRunPlan(plannedSteps, runState.checkpointIndex)}
              className="mayra-panel px-3 py-2 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Resume from Step {runState.checkpointIndex + 1}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESET_GOALS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setGoal(p);
                setPlannedSteps(decomposeBrowserGoal(p));
              }}
              className="text-[11px] px-2 py-1 rounded border cursor-pointer hover:opacity-90"
              style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}
            >
              {p.slice(0, 56)}…
            </button>
          ))}
        </div>

        {totalCount > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]" style={{ color: "var(--m-muted)" }}>
              <span>
                Progress: {completedCount}/{totalCount} steps completed
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-700/40 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          {(runState?.steps.length
            ? runState.steps
            : plannedSteps.map((s, i) => ({
                stepId: s.id,
                stepIndex: i,
                action: s.action,
                label: s.label,
                status: "pending" as const,
                attempts: 0,
                error: undefined as string | undefined,
              }))
          ).map((st) => (
            <div
              key={st.stepId}
              className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg border"
              style={{ borderColor: "var(--m-border)" }}
            >
              <div className="min-w-0">
                <span className="font-semibold mr-2">#{st.stepIndex + 1}</span>
                <span>{st.label}</span>
                <span className="ml-2 text-[10px]" style={{ color: "var(--m-muted)" }}>
                  ({st.action})
                </span>
                {st.error && <div className="text-[11px] text-rose-400 mt-0.5">{st.error}</div>}
              </div>
              <span
                className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full ${
                  st.status === "completed"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : st.status === "failed" || st.status === "blocked" || st.status === "stopped"
                      ? "bg-rose-500/15 text-rose-400"
                      : st.status === "running"
                        ? "bg-sky-500/15 text-sky-400"
                        : "bg-slate-500/15 text-slate-400"
                }`}
              >
                {st.status}
              </span>
            </div>
          ))}
        </div>

        {runState && runState.logs.length > 0 && (
          <div className="rounded-lg border p-2.5 max-h-40 overflow-y-auto space-y-1 text-[11px] font-mono" style={{ borderColor: "var(--m-border)" }}>
            {runState.logs.slice(-15).map((l, idx) => (
              <div key={`${l.ts}-${idx}`} className={l.level === "error" || l.level === "security" ? "text-rose-400" : l.level === "warn" ? "text-amber-400" : ""} style={l.level === "info" ? { color: "var(--m-muted)" } : undefined}>
                [{l.level.toUpperCase()}] #{l.stepIndex + 1} {l.action}: {l.message}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Smart Form Assistant */}
      <section className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-1.5" style={{ color: "var(--m-text)" }}>
              <FileCode2 className="w-4 h-4" /> Smart Form Assistant
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Detects labels, required fields, dropdown options &amp; validation errors; skips passwords/OTPs/cards and requires confirmation before submit.
            </p>
          </div>
          <button type="button" onClick={handleAnalyzeForms} className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold cursor-pointer">
            Analyze &amp; Preview Form
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            value={sampleHtml}
            onChange={(e) => setSampleHtml(e.target.value)}
            rows={6}
            aria-label="Form HTML snippet"
            className="w-full rounded-lg p-2.5 text-[11px] font-mono border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <textarea
            value={formValuesJson}
            onChange={(e) => setFormValuesJson(e.target.value)}
            rows={6}
            aria-label="Form values JSON"
            className="w-full rounded-lg p-2.5 text-[11px] font-mono border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
        </div>

        {formPreviews.map((p) => (
          <div key={p.formId} className="rounded-lg border p-3 space-y-2 text-xs" style={{ borderColor: "var(--m-border)" }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                Form #{p.formId} ({p.method} {p.action})
              </span>
              <span className="text-[11px] text-emerald-400">
                <CheckCircle2 className="w-3 h-3 inline mr-1" />
                Skipped {p.skippedSensitiveCount} sensitive field(s) · Submit confirmation required
              </span>
            </div>
            <div className="space-y-1 text-[11px]" style={{ color: "var(--m-muted)" }}>
              {p.entries.map((e) => (
                <div key={e.selector}>
                  <strong>{e.label}</strong> ({e.selector}): <span style={{ color: "var(--m-text)" }}>{e.previewValue}</span>
                </div>
              ))}
              {p.missingRequired.length > 0 && (
                <div className="text-amber-400">Missing required: {p.missingRequired.join(", ")}</div>
              )}
              {p.validationErrors.length > 0 && (
                <div className="text-rose-400">Validation errors: {p.validationErrors.join(" · ")}</div>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Browser Workflow Recorder & Replay */}
      <section className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-1.5" style={{ color: "var(--m-text)" }}>
              <Video className="w-4 h-4" /> Browser Workflow Recorder &amp; Replay
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Stored locally with variables (`{"{{query}}"}`), edit/delete controls, and strict password/token recording exclusion.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRecording((r) => !r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                recording ? "bg-rose-600 text-white" : "mayra-panel"
              }`}
            >
              {recording ? "Stop Recording" : "Start Recording"}
            </button>
            {activeWorkflow && activeWorkflow.steps.length > 0 && (
              <button
                type="button"
                onClick={() => void handleRunPlan(activeWorkflow.steps, 0, activeWorkflow.variables)}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Replay Workflow
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={newWfName}
            onChange={(e) => setNewWfName(e.target.value)}
            placeholder="Workflow name"
            className="rounded-lg px-2.5 py-1.5 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <button type="button" onClick={handleCreateWorkflow} className="mayra-panel px-2.5 py-1.5 text-xs font-medium flex items-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> New Workflow
          </button>
          {workflows.length > 0 && (
            <select
              value={activeWorkflowId}
              onChange={(e) => setActiveWorkflowId(e.target.value)}
              className="rounded-lg px-2.5 py-1.5 text-xs border bg-transparent"
              style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
            >
              {workflows.map((w) => (
                <option key={w.id} value={w.id} className="bg-slate-900">
                  {w.name} ({w.steps.length} steps)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <select
            value={recAction}
            onChange={(e) => setRecAction(e.target.value as BrowserStepAction)}
            className="rounded-lg px-2 py-1.5 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          >
            {STEP_ACTION_OPTIONS.map((a) => (
              <option key={a} value={a} className="bg-slate-900">
                {a}
              </option>
            ))}
          </select>
          <input
            value={recLabel}
            onChange={(e) => setRecLabel(e.target.value)}
            placeholder="Step label"
            className="rounded-lg px-2 py-1.5 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <input
            value={recTarget}
            onChange={(e) => setRecTarget(e.target.value)}
            placeholder="URL / Query / Selector"
            className="rounded-lg px-2 py-1.5 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <input
            value={recInput}
            onChange={(e) => setRecInput(e.target.value)}
            placeholder="Input value (optional)"
            className="rounded-lg px-2 py-1.5 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <button type="button" onClick={handleRecordStep} className="mayra-panel px-2.5 py-1.5 text-xs font-medium cursor-pointer">
            + Add Step
          </button>
        </div>

        <div className="flex flex-wrap gap-2 items-center text-xs">
          <input
            value={varKey}
            onChange={(e) => setVarKey(e.target.value)}
            placeholder="var name"
            className="w-28 rounded-lg px-2 py-1 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <span>=</span>
          <input
            value={varValue}
            onChange={(e) => setVarValue(e.target.value)}
            placeholder="value"
            className="w-44 rounded-lg px-2 py-1 text-xs border bg-transparent"
            style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
          />
          <button type="button" onClick={handleAddVariable} className="mayra-panel px-2.5 py-1 text-xs cursor-pointer">
            Save Variable
          </button>
          {activeWorkflow &&
            Object.entries(activeWorkflow.variables).map(([k, v]) => (
              <span key={k} className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 text-[11px]">
                {`{{${k}}}`} = {v}
              </span>
            ))}
        </div>

        {activeWorkflow && (
          <div className="space-y-1.5">
            {activeWorkflow.steps.length === 0 ? (
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                No recorded steps yet. Add steps above to build a reusable workflow.
              </div>
            ) : (
              activeWorkflow.steps.map((s, idx) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center gap-2 text-xs px-2.5 py-1.5 rounded border"
                  style={{ borderColor: "var(--m-border)" }}
                >
                  <span className="font-semibold">#{idx + 1}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-500/15 text-[10px]">{s.action}</span>
                  <input
                    value={s.label}
                    onChange={(e) => handleUpdateStepLabel(s.id, e.target.value)}
                    className="flex-1 min-w-[140px] bg-transparent border-b border-transparent focus:border-sky-400 outline-none text-xs"
                  />
                  <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    {s.url || s.query || s.selectorOrText || ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteStep(s.id)}
                    aria-label="Delete step"
                    className="text-rose-400 hover:text-rose-300 cursor-pointer p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
};
