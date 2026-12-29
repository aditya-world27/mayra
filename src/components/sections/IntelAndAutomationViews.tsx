import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  Cpu,
  Eye,
  Mic,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Workflow,
} from "lucide-react";
import {
  AutomationRunLog,
  AutomationStep,
  AutomationWorkflow,
  LanguageId,
  MemoryItem,
  OsCapabilities,
  PageId,
  PermissionEntry,
  ProviderId,
  UsageSummary,
  VaultState,
  VoiceModelId,
} from "../../types/mayra";
import { useAuth } from "../../lib/authContext";
import { MultiAgentOrchestratorPanel } from "../MultiAgentOrchestratorPanel";

interface MayraIntelligenceViewProps {
  provider: ProviderId;
  geminiModel: string;
  groqModel: string;
  geminiConfigured: boolean;
  groqConfigured: boolean;
  language: LanguageId;
  voiceModel: VoiceModelId;
  memories: MemoryItem[];
  permissions: PermissionEntry[];
  osCapabilities: OsCapabilities | null;
  onRefreshModels: () => void;
  onTestVoice: () => void;
  onCaptureScreenVision: () => void;
  onNavigate: (page: PageId) => void;
  vault?: VaultState;
  onUpdateVault?: (next: VaultState) => void;
  onAskMayra?: (prompt: string) => void;
}

export const MayraIntelligenceView: React.FC<MayraIntelligenceViewProps> = ({
  provider,
  geminiModel,
  groqModel,
  geminiConfigured,
  groqConfigured,
  language,
  voiceModel,
  memories,
  permissions,
  osCapabilities,
  onRefreshModels,
  onTestVoice,
  onCaptureScreenVision,
  onNavigate,
  vault,
  onUpdateVault,
  onAskMayra,
}) => {
  const { account, getAuthHeaders } = useAuth();
  const [subTab, setSubTab] = useState<
    "engines" | "orchestrator" | "agents" | "analytics" | "prompts"
  >("engines");
  const [diagResult, setDiagResult] = useState<string | null>(null);
  const [testingProvider, setTestingProvider] = useState(false);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [promptTitle, setPromptTitle] = useState("");
  const [promptCat, setPromptCat] = useState("Productivity");
  const [promptBody, setPromptBody] = useState("");
  const [promptFilter, setPromptFilter] = useState("");

  const loadUsage = useCallback(async () => {
    if (!account) {
      setUsage(null);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/usage", { credentials: "include", headers });
      if (res.ok) setUsage((await res.json()) as UsageSummary);
    } catch {}
  }, [account, getAuthHeaders]);

  useEffect(() => {
    if (subTab === "analytics") void loadUsage();
  }, [subTab, loadUsage]);

  const runLiveModelTest = async () => {
    setTestingProvider(true);
    setDiagResult(null);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/test-provider", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          ...(provider === "gemini"
            ? { model: geminiModel }
            : provider === "groq"
              ? { model: groqModel }
              : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        error?: string;
        latencyMs?: number;
        source?: string;
      };
      setDiagResult(
        data.ok
          ? `Verified (${provider.toUpperCase()} · ${data.latencyMs ?? "--"}ms · ${data.source || "env"}): ${data.reply}`
          : `Error: ${data.error || "Connection check failed"}`
      );
    } catch (err: unknown) {
      setDiagResult(err instanceof Error ? err.message : "Test failed");
    } finally {
      setTestingProvider(false);
    }
  };

  const grantedCount = permissions.filter((p) => p.status === "granted").length;

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Cpu className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>07. MAYRA Intelligence — AI Engines, Analytics &amp; Prompt Library</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Central diagnostic and orchestration hub for Gemini, Groq, Memory Core, Voice, Vision, Analytics, and Prompts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 mayra-panel p-1 text-xs flex-wrap">
            {(
              [
                ["engines", "Engines & Vision"],
                ["orchestrator", "Multi-Agent Orchestrator"],
                ["agents", "Agents & Custom Builder"],
                ["analytics", "Voice & AI Analytics"],
                ["prompts", `Prompt Library (${vault?.prompts.length || 0})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-2.5 py-1 font-semibold cursor-pointer ${
                  subTab === id ? "mayra-accent-btn" : ""
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onRefreshModels();
              void runLiveModelTest();
            }}
            className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testingProvider ? "animate-spin" : ""}`} />
            <span>Run Live Diagnostics</span>
          </button>
        </div>
      </div>

      {diagResult && (
        <div className="mayra-card p-3 text-xs font-medium" style={{ color: "var(--m-accent)" }}>
          {diagResult}
        </div>
      )}

      {(subTab === "orchestrator" || subTab === "agents") && (
        <MultiAgentOrchestratorPanel
          mode={subTab}
          activeProvider={provider}
          geminiModel={geminiModel}
          groqModel={groqModel}
          language={language}
        />
      )}

      {subTab === "analytics" && (
        <div className="mayra-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Voice &amp; AI Performance Telemetry</span>
            </h3>
            <button
              type="button"
              onClick={() => void loadUsage()}
              className="mayra-panel px-2.5 py-1 text-xs cursor-pointer"
            >
              Refresh
            </button>
          </div>
          {!account ? (
            <div className="text-xs" style={{ color: "var(--m-muted)" }}>
              Sign in to view per-account request counts, token totals, and provider latency telemetry.
            </div>
          ) : usage ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="mayra-panel p-3">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Today</div>
                  <div className="text-lg font-extrabold font-mono-tabular">
                    {usage.dailyRequests}/{usage.dailyLimit}
                  </div>
                </div>
                <div className="mayra-panel p-3">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Total Requests</div>
                  <div className="text-lg font-extrabold font-mono-tabular">{usage.totalRequests}</div>
                </div>
                <div className="mayra-panel p-3">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Total Tokens</div>
                  <div className="text-lg font-extrabold font-mono-tabular">{usage.totalTokens}</div>
                </div>
                <div className="mayra-panel p-3">
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Avg Latency</div>
                  <div className="text-lg font-extrabold font-mono-tabular">{usage.avgLatencyMs} ms</div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(usage.byProvider).map(([prov, info]) => (
                  <div key={prov} className="mayra-panel p-3 flex items-center justify-between">
                    <span className="font-bold uppercase">{prov}</span>
                    <span className="font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                      {info.requests} reqs · {info.tokens} tokens
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-xs" style={{ color: "var(--m-muted)" }}>Loading analytics...</div>
          )}
        </div>
      )}

      {subTab === "prompts" && vault && onUpdateVault && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!promptTitle.trim() || !promptBody.trim()) return;
              onUpdateVault({
                ...vault,
                prompts: [
                  {
                    id: `pr-${Date.now()}`,
                    title: promptTitle.trim(),
                    category: promptCat,
                    prompt: promptBody.trim(),
                  },
                  ...vault.prompts,
                ],
              });
              setPromptTitle("");
              setPromptBody("");
            }}
            className="mayra-card p-4 space-y-2.5"
          >
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Save Prompt Template</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={promptTitle}
                onChange={(e) => setPromptTitle(e.target.value)}
                placeholder="Prompt title..."
                className="mayra-input sm:col-span-2 px-3 py-1.5 text-xs"
              />
              <select
                value={promptCat}
                onChange={(e) => setPromptCat(e.target.value)}
                className="mayra-input px-3 py-1.5 text-xs"
              >
                <option value="Productivity">Productivity</option>
                <option value="Coding">Coding</option>
                <option value="Cybersecurity">Cybersecurity</option>
                <option value="Study">Study</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={promptBody}
              onChange={(e) => setPromptBody(e.target.value)}
              placeholder="Write reusable prompt instructions..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <button type="submit" className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer">
              Add to Library
            </button>
          </form>

          <input
            type="text"
            value={promptFilter}
            onChange={(e) => setPromptFilter(e.target.value)}
            placeholder="Filter saved prompts..."
            className="mayra-input w-full px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vault.prompts
              .filter((p) => {
                const q = promptFilter.trim().toLowerCase();
                return !q || p.title.toLowerCase().includes(q) || p.prompt.toLowerCase().includes(q);
              })
              .map((p) => (
                <div key={p.id} className="mayra-card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{p.title}</div>
                      <div className="text-[10px]" style={{ color: "var(--m-accent)" }}>{p.category}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onAskMayra && (
                        <button
                          type="button"
                          onClick={() => onAskMayra(p.prompt)}
                          className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>Run</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVault({
                            ...vault,
                            prompts: vault.prompts.filter((x) => x.id !== p.id),
                          })
                        }
                        className="p-1 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs whitespace-pre-wrap" style={{ color: "var(--m-muted)" }}>
                    {p.prompt}
                  </p>
                </div>
              ))}
          </div>
        </div>
      )}

      {subTab === "engines" && (
      <>

      {/* 4 Intelligence Subsystems */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="mayra-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Dual AI Engines (Gemini &amp; Groq)</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="text-xs underline cursor-pointer"
              style={{ color: "var(--m-accent)" }}
            >
              Configure
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="mayra-panel p-3 space-y-1">
              <div className="font-bold">Gemini Engine</div>
              <div className="text-[11px] font-mono-tabular truncate">{geminiModel}</div>
              <div className={geminiConfigured ? "text-emerald-400 text-[11px]" : "text-amber-400 text-[11px]"}>
                {geminiConfigured ? "Configured & Ready" : "API Key Needed"}
              </div>
            </div>
            <div className="mayra-panel p-3 space-y-1">
              <div className="font-bold">Groq Failover</div>
              <div className="text-[11px] font-mono-tabular truncate">{groqModel}</div>
              <div className={groqConfigured ? "text-emerald-400 text-[11px]" : "text-amber-400 text-[11px]"}>
                {groqConfigured ? "Configured & Ready" : "API Key Needed"}
              </div>
            </div>
          </div>
        </div>

        <div className="mayra-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Brain className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Persistent Memory Core</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("memory")}
              className="text-xs underline cursor-pointer"
              style={{ color: "var(--m-accent)" }}
            >
              Manage ({memories.length})
            </button>
          </div>
          <div className="space-y-1.5 max-h-28 overflow-y-auto">
            {memories.slice(0, 4).map((m) => (
              <div key={m.id} className="mayra-panel px-2.5 py-1.5 text-xs truncate">
                <strong style={{ color: "var(--m-accent)" }}>{m.key}:</strong> {m.text}
              </div>
            ))}
          </div>
        </div>

        <div className="mayra-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Mic className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Voice &amp; Speech Pipeline</span>
            </h3>
            <button
              type="button"
              onClick={onTestVoice}
              className="mayra-accent-btn px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Test Voice</span>
            </button>
          </div>
          <div className="text-xs space-y-1" style={{ color: "var(--m-muted)" }}>
            <div>
              Active Language: <strong style={{ color: "var(--m-text)" }}>{language}</strong> · Model:{" "}
              <strong style={{ color: "var(--m-text)" }}>{voiceModel}</strong>
            </div>
            <div>Supports Hindi, English (Aria Studio), and Japanese speech + Gemini 3.8 Live audio.</div>
          </div>
        </div>

        <div className="mayra-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Eye className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Screen Vision &amp; Permissions</span>
            </h3>
            <button
              type="button"
              onClick={onCaptureScreenVision}
              className="mayra-accent-btn px-2.5 py-1 text-xs font-bold cursor-pointer"
            >
              Inspect Screen
            </button>
          </div>
          <div className="text-xs space-y-1" style={{ color: "var(--m-muted)" }}>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>
                Permissions Granted:{" "}
                <strong className="font-mono-tabular" style={{ color: "var(--m-text)" }}>
                  {grantedCount}/{permissions.length}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => onNavigate("integrations")}
                className="underline ml-auto cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                Permission Manager
              </button>
            </div>
            <div>
              Host Display: {osCapabilities?.hasGuiDisplay ? "X11/Wayland GUI Active" : "Headless Server"}
            </div>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};

interface AutomationCenterViewProps {
  workflows: AutomationWorkflow[];
  runLogs: AutomationRunLog[];
  onUpdateWorkflows: (next: AutomationWorkflow[]) => void;
  onAddRunLog: (log: AutomationRunLog) => void;
}

export const AutomationCenterView: React.FC<AutomationCenterViewProps> = ({
  workflows,
  runLogs,
  onUpdateWorkflows,
  onAddRunLog,
}) => {
  const { getAuthHeaders } = useAuth();
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("Manual / Voice Trigger");
  const [stepTool, setStepTool] = useState<AutomationStep["tool"]>("ai_prompt");
  const [stepInput, setStepInput] = useState("");
  const [runningId, setRunningId] = useState<string | null>(null);

  const createWorkflow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !stepInput.trim()) return;
    const wf: AutomationWorkflow = {
      id: `wf-${Date.now()}`,
      name: name.trim(),
      description: `${stepTool} workflow`,
      trigger: trigger.trim() || "Manual",
      enabled: true,
      steps: [{ id: `s-${Date.now()}`, tool: stepTool, input: stepInput.trim() }],
      runCount: 0,
    };
    onUpdateWorkflows([wf, ...workflows]);
    setName("");
    setStepInput("");
  };

  const executeWorkflow = async (wf: AutomationWorkflow) => {
    setRunningId(wf.id);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/automation/run", {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ workflowName: wf.name, steps: wf.steps }),
      });
      const data = (await res.json()) as {
        status?: "verified" | "partial" | "failed";
        steps?: Array<{ tool: string; status: string; detail: string }>;
        error?: string;
      };
      const status = data.status || (res.ok ? "verified" : "failed");
      const summary =
        data.steps?.map((s) => `[${s.tool}: ${s.status}] ${s.detail}`).join(" | ") ||
        data.error ||
        "Completed";

      onUpdateWorkflows(
        workflows.map((w) =>
          w.id === wf.id
            ? {
                ...w,
                runCount: w.runCount + 1,
                lastRunAt: new Date().toISOString(),
                lastStatus: status,
              }
            : w
        )
      );
      onAddRunLog({
        id: `run-${Date.now()}`,
        workflowId: wf.id,
        workflowName: wf.name,
        status,
        summary,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      onAddRunLog({
        id: `run-${Date.now()}`,
        workflowId: wf.id,
        workflowName: wf.name,
        status: "failed",
        summary: err instanceof Error ? err.message : "Execution error",
        timestamp: new Date().toISOString(),
      });
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div>
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Workflow className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
          <span>08. Automation Center — Workflows &amp; Execution History</span>
        </h2>
        <p className="text-xs" style={{ color: "var(--m-muted)" }}>
          Build multi-step automations combining AI prompts, terminal health checks, web search, and file organization.
        </p>
      </div>

      {/* Phase 3: Kali Multi-Step Agent Mode Launcher */}
      <div className="mayra-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Bot className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--m-accent)" }} />
          <div>
            <div className="text-xs font-bold">
              Kali Agent Mode · Planner → Approval → Live Executor → Undo
            </div>
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Give a goal (&quot;organize Downloads&quot;, &quot;find PDFs&quot;, &quot;research &amp; save notes&quot;). Reviews a numbered plan, confirms Tier 2 actions, moves deletes to trash only, and logs every step for Undo.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("mayra:open-agent-mode"))}
          className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Open Agent Mode</span>
        </button>
      </div>

      {/* Create Workflow Form */}
      <form onSubmit={createWorkflow} className="mayra-card p-4 grid grid-cols-1 md:grid-cols-5 gap-2.5 items-center">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Workflow name (e.g. Morning Briefing)"
          className="mayra-input px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={trigger}
          onChange={(e) => setTrigger(e.target.value)}
          placeholder="Trigger (e.g. Daily 9 AM)"
          className="mayra-input px-3 py-2 text-xs"
        />
        <select
          value={stepTool}
          onChange={(e) => setStepTool(e.target.value as AutomationStep["tool"])}
          className="mayra-input px-3 py-2 text-xs"
        >
          <option value="ai_prompt">AI Task / Summary</option>
          <option value="terminal_cmd">Safe Terminal Command</option>
          <option value="web_search">Web Search</option>
          <option value="read_webpage">Read Webpage URL</option>
          <option value="desktop_app">Launch Linux App</option>
          <option value="media_control">Audio / Media Action</option>
          <option value="file_organize">Organize Folder</option>
        </select>
        <input
          type="text"
          value={stepInput}
          onChange={(e) => setStepInput(e.target.value)}
          placeholder="Step command, URL, or prompt..."
          className="mayra-input px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="mayra-accent-btn px-3 py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Workflow</span>
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Saved Workflows */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
            Configured Workflows ({workflows.length})
          </h3>
          {workflows.map((wf) => (
            <div key={wf.id} className="mayra-card p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold">{wf.name}</div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Trigger: {wf.trigger} · Steps: {wf.steps.length} · Runs: {wf.runCount}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={runningId === wf.id}
                    onClick={() => void executeWorkflow(wf)}
                    className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>{runningId === wf.id ? "Running..." : "Run"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateWorkflows(workflows.filter((w) => w.id !== wf.id))}
                    className="mayra-panel p-1.5 text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                {wf.steps.map((s, idx) => (
                  <div key={s.id} className="mayra-panel px-2.5 py-1 text-[11px] font-mono-tabular truncate">
                    {idx + 1}. {s.tool} → {s.input}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Execution History */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
            Execution History ({runLogs.length})
          </h3>
          {runLogs.length === 0 ? (
            <div className="mayra-card p-5 text-xs" style={{ color: "var(--m-muted)" }}>
              Click &quot;Run&quot; on any workflow to execute it on the backend and verify output here.
            </div>
          ) : (
            runLogs.slice(0, 20).map((log) => (
              <div key={log.id} className="mayra-card p-3 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        log.status === "verified"
                          ? "text-emerald-400"
                          : log.status === "partial"
                            ? "text-amber-400"
                            : "text-rose-400"
                      }`}
                    />
                    {log.workflowName}
                  </span>
                  <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-[11px] whitespace-pre-wrap" style={{ color: "var(--m-muted)" }}>
                  {log.summary}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
