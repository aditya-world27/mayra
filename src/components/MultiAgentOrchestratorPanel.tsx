import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Copy,
  Crown,
  GitBranch,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Wrench,
  XCircle,
} from "lucide-react";
import { useAuth } from "../lib/authContext";
import { getMobileDeviceSettings, hasConfiguredServer, resolveApiUrl } from "../lib/mobileRuntime";
import { streamDirectAiChat } from "../lib/directProviderClient";
import {
  AgentDefinition,
  AgentMemoryScope,
  AgentPermissionTier,
  OrchestratorRunResult,
  OrchestratorTaskNode,
} from "../types/agents";
import { AiProviderId } from "../types/aiProviders";
import { LanguageId, ProviderId, UserProfile } from "../types/mayra";
import {
  deleteCustomAgent,
  loadAgentsCatalog,
  resetBuiltinAgents,
  saveAgentsCatalog,
  upsertAgentDefinition,
} from "../agents/catalog";
import {
  decomposeGoalIntoDag,
  routeCommandWithLeader,
  runOrchestratorPipeline,
} from "../agents/orchestrator";

interface MultiAgentOrchestratorPanelProps {
  mode: "orchestrator" | "agents";
  activeProvider: ProviderId;
  geminiModel: string;
  groqModel: string;
  language: LanguageId;
  profile?: UserProfile;
}

const STATUS_BADGE: Record<OrchestratorTaskNode["status"], string> = {
  pending: "bg-zinc-500/20 text-zinc-300 border-zinc-500/30",
  running: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  awaiting_confirmation: "bg-orange-500/20 text-orange-300 border-orange-500/40",
  completed: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  failed: "bg-rose-500/20 text-rose-300 border-rose-500/30",
  skipped: "bg-zinc-600/20 text-zinc-400 border-zinc-600/30",
  blocked: "bg-rose-500/20 text-rose-300 border-rose-500/40",
};

export const MultiAgentOrchestratorPanel: React.FC<MultiAgentOrchestratorPanelProps> = ({
  mode,
  activeProvider,
  geminiModel,
  groqModel,
  language,
  profile,
}) => {
  const { account, getAuthHeaders } = useAuth();
  const [agents, setAgents] = useState<AgentDefinition[]>(() => loadAgentsCatalog());

  // Orchestrator runtime state
  const [goal, setGoal] = useState("");
  const [maxConcurrent, setMaxConcurrent] = useState(2);
  const [nodes, setNodes] = useState<OrchestratorTaskNode[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<OrchestratorRunResult | null>(null);
  const [orchError, setOrchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Interactive Tier-2 confirmation prompt queue
  const [pendingConfirm, setPendingConfirm] = useState<{
    node: OrchestratorTaskNode;
    agent: AgentDefinition;
    reason: string;
    resolve: (approved: boolean) => void;
  } | null>(null);

  // Custom / Built-in Agent Editor state
  const [editingAgent, setEditingAgent] = useState<AgentDefinition | null>(null);
  const [toolsDraft, setToolsDraft] = useState("");
  const [agentSearch, setAgentSearch] = useState("");
  const [routeProbe, setRouteProbe] = useState("");

  const enabledCount = useMemo(() => agents.filter((a) => a.enabled).length, [agents]);
  const liveRoute = useMemo(
    () => (routeProbe.trim() ? routeCommandWithLeader(routeProbe, agents) : null),
    [routeProbe, agents]
  );

  const handleToggleAgent = (id: string) => {
    const next = agents.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
    setAgents(next);
    saveAgentsCatalog(next);
  };

  const handleStartNewCustomAgent = () => {
    const fresh: AgentDefinition = {
      id: `custom_${Date.now()}`,
      name: "Custom Specialist Agent",
      role: "custom",
      description: "User-defined specialized AI agent with custom prompt, provider, and tool scope.",
      systemInstructions: "Follow your specialized domain instructions carefully and concisely.",
      providerId: "auto",
      modelId: "",
      allowedTools: [],
      permissionTier: 1,
      memoryScope: "session",
      temperature: 0.35,
      maxTokens: 1000,
      enabled: true,
      isBuiltin: false,
      tags: ["custom"],
    };
    setEditingAgent(fresh);
    setToolsDraft("");
  };

  const handleEditAgent = (ag: AgentDefinition) => {
    setEditingAgent({ ...ag, allowedTools: [...ag.allowedTools] });
    setToolsDraft(ag.allowedTools.join(", "));
  };

  const handleCloneAgent = (ag: AgentDefinition) => {
    const copy: AgentDefinition = {
      ...ag,
      id: `custom_${Date.now()}`,
      name: `${ag.name} (Custom Copy)`,
      isBuiltin: false,
      allowedTools: [...ag.allowedTools],
    };
    const next = upsertAgentDefinition(agents, copy);
    setAgents(next);
    handleEditAgent(copy);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAgent || !editingAgent.name.trim()) return;
    const parsedTools = toolsDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const finalized: AgentDefinition = {
      ...editingAgent,
      name: editingAgent.name.trim(),
      role: editingAgent.role.trim() || "custom",
      allowedTools: parsedTools,
    };
    const next = upsertAgentDefinition(agents, finalized);
    setAgents(next);
    setEditingAgent(null);
  };

  const handlePreviewDag = () => {
    setOrchError(null);
    setRunResult(null);
    const planned = decomposeGoalIntoDag(goal, agents);
    setNodes(planned);
  };

  const handleRunOrchestrator = async () => {
    if (!goal.trim()) return;
    setOrchError(null);
    setRunResult(null);
    setIsRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const planned = decomposeGoalIntoDag(goal, agents);
      setNodes(planned);

      const res = await runOrchestratorPipeline({
        goal: goal.trim(),
        agents,
        presetNodes: planned,
        maxConcurrentAgents: maxConcurrent,
        signal: controller.signal,
        onUpdate: (snapshot) => setNodes(snapshot),
        onConfirmTier2: (node, agent, reason) =>
          new Promise<boolean>((resolve) => {
            setPendingConfirm({ node, agent, reason, resolve });
          }),
        executeNode: async ({ agent, enrichedPrompt, signal }) => {
          const targetProvider: AiProviderId =
            agent.providerId === "auto" ? (activeProvider as AiProviderId) : agent.providerId;
          const targetModel =
            agent.modelId.trim() ||
            (targetProvider === "gemini"
              ? geminiModel
              : targetProvider === "groq"
                ? groqModel
                : "");

          const devSettings = getMobileDeviceSettings();
          const hasAnyDeviceKey = Boolean(
            devSettings.geminiApiKey.trim() || devSettings.groqApiKey.trim()
          );

          if (
            (!hasConfiguredServer() || (!account && hasAnyDeviceKey)) &&
            (targetProvider === "gemini" || targetProvider === "groq")
          ) {
            const direct = await streamDirectAiChat({
              message: `[Agent Role: ${agent.name}]\n${agent.systemInstructions}\n\nTask:\n${enrichedPrompt}`,
              provider: targetProvider,
              geminiModel: targetProvider === "gemini" && targetModel ? targetModel : geminiModel,
              groqModel: targetProvider === "groq" && targetModel ? targetModel : groqModel,
              geminiApiKey: devSettings.geminiApiKey,
              groqApiKey: devSettings.groqApiKey,
              autoFailover: true,
              language,
              profile: profile || {
                name: "User",
                username: "user",
                avatarUrl: "",
                aiName: "MAYRA",
                aiAvatarUrl: "",
                aiLogoUrl: "",
                aiLogoText: "M",
                greeting: "",
                bio: "",
                career: "",
                personality: "",
                systemInstructions: agent.systemInstructions,
                responseStyle: "adaptive",
              },
              signal,
            });
            return {
              output: direct.response,
              providerUsed: direct.providerUsed,
              modelUsed: direct.modelUsed,
            };
          }

          const headers = await getAuthHeaders();
          const callComplete = async (pid: string, mid?: string) => {
            const resp = await fetch(resolveApiUrl("/api/ai/complete"), {
              method: "POST",
              credentials: "include",
              headers: { ...headers, "Content-Type": "application/json" },
              signal,
              body: JSON.stringify({
                providerId: pid,
                ...(mid ? { modelId: mid } : {}),
                systemInstruction: `${agent.systemInstructions}\nReply in ${language} unless the task specifies another language.`,
                prompt: enrichedPrompt,
                temperature: agent.temperature,
                maxTokens: agent.maxTokens,
                autoFailover: true,
              }),
            });
            const data = (await resp.json().catch(() => ({}))) as {
              ok?: boolean;
              text?: string;
              providerUsed?: string;
              modelUsed?: string;
              error?: string;
            };
            if (!resp.ok || !data.text) {
              throw new Error(data.error || `Agent request failed (HTTP ${resp.status})`);
            }
            return {
              output: data.text,
              providerUsed: data.providerUsed,
              modelUsed: data.modelUsed,
            };
          };

          try {
            return await callComplete(targetProvider, targetModel || undefined);
          } catch (firstErr) {
            if (signal?.aborted) throw firstErr;
            if (targetProvider !== "gemini" || targetModel !== "gemini-3.5-flash-lite") {
              return await callComplete("gemini", "gemini-3.5-flash-lite");
            }
            throw firstErr;
          }
        },
      });

      setRunResult(res);
    } catch (err: unknown) {
      setOrchError(err instanceof Error ? err.message : "Orchestrator execution failed.");
    } finally {
      setPendingConfirm(null);
      setIsRunning(false);
    }
  };

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    return agents.filter(
      (a) =>
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q)
    );
  }, [agents, agentSearch]);

  if (mode === "agents") {
    return (
      <div className="space-y-4">
        <div className="mayra-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
                <Bot className="w-4 h-4" />
                <span>Specialized Agents ({enabledCount}/{agents.length} Active) &amp; Custom Builder</span>
              </h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Customize models, instructions, permission tiers, and memory scope for built-in agents or create new custom agents.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleStartNewCustomAgent}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Custom Agent</span>
              </button>
              <button
                type="button"
                onClick={() => setAgents(resetBuiltinAgents(agents))}
                className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Built-ins</span>
              </button>
            </div>
          </div>

          <input
            type="text"
            value={agentSearch}
            onChange={(e) => setAgentSearch(e.target.value)}
            placeholder="Filter agents by name, role, or capability..."
            className="mayra-input w-full px-3 py-2 text-xs"
          />

          <div
            className="mayra-panel p-3.5 rounded-xl border space-y-2.5"
            style={{ borderColor: "var(--m-accent)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-purple-600 text-white">
                  <Crown className="w-3.5 h-3.5" />
                </span>
                <div>
                  <div className="text-xs font-extrabold" style={{ color: "var(--m-text)" }}>
                    MAYRA — Supreme Leader &amp; Command Router
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Har command pehle MAYRA ke paas jaati hai; MAYRA decide karti hai kis specialist agent ko kaam dena hai.
                  </div>
                </div>
              </div>
            </div>
            <input
              type="text"
              value={routeProbe}
              onChange={(e) => setRouteProbe(e.target.value)}
              placeholder='Test routing: e.g. "hello", "kanji sikhao", "Downloads file delete karo", "nmap scan", "flipkart search", "desktop restart karo"'
              className="mayra-input w-full px-3 py-2 text-xs"
            />
            {liveRoute && (
              <div
                className="flex flex-wrap items-center gap-2 text-xs pt-0.5"
                style={{ color: "var(--m-text)" }}
              >
                <span className="px-2 py-0.5 rounded-md font-bold bg-purple-600 text-white">
                  MAYRA (Leader)
                </span>
                <ArrowRight className="w-3.5 h-3.5 opacity-70" />
                <span
                  className="px-2 py-0.5 rounded-md font-bold text-white"
                  style={{ backgroundColor: liveRoute.delegate.badgeColor || "var(--m-accent)" }}
                >
                  {liveRoute.delegate.codename || liveRoute.delegate.role} · {liveRoute.delegate.name}
                </span>
                <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  — {liveRoute.reason}
                </span>
              </div>
            )}
          </div>
        </div>

        {editingAgent && (
          <form onSubmit={handleSaveEditor} className="mayra-card p-5 space-y-3 border" style={{ borderColor: "var(--m-accent)" }}>
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
                {editingAgent.isBuiltin ? `Customize ${editingAgent.name}` : "Custom Agent Builder"}
              </h4>
              <button
                type="button"
                onClick={() => setEditingAgent(null)}
                className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Name</label>
                <input
                  type="text"
                  value={editingAgent.name}
                  onChange={(e) => setEditingAgent({ ...editingAgent, name: e.target.value })}
                  className="mayra-input w-full px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Role Slug</label>
                <input
                  type="text"
                  disabled={editingAgent.isBuiltin}
                  value={editingAgent.role}
                  onChange={(e) => setEditingAgent({ ...editingAgent, role: e.target.value })}
                  className="mayra-input w-full px-2.5 py-1.5 text-xs disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>AI Provider</label>
                <select
                  value={editingAgent.providerId}
                  onChange={(e) =>
                    setEditingAgent({
                      ...editingAgent,
                      providerId: e.target.value as AgentDefinition["providerId"],
                    })
                  }
                  className="mayra-input w-full px-2.5 py-1.5 text-xs"
                >
                  <option value="auto">Workspace Active (Auto)</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="groq">Groq Cloud</option>
                  <option value="openrouter">OpenRouter</option>
                  <option value="ollama">Ollama (Local)</option>
                  <option value="grok">xAI Grok (Paid Opt-In)</option>
                  <option value="custom_openai">Custom OpenAI-Compatible</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Model Override (Optional)</label>
                <input
                  type="text"
                  value={editingAgent.modelId}
                  onChange={(e) => setEditingAgent({ ...editingAgent, modelId: e.target.value })}
                  placeholder="Default provider model"
                  className="mayra-input w-full px-2.5 py-1.5 text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Permission Tier</label>
                <select
                  value={editingAgent.permissionTier}
                  onChange={(e) =>
                    setEditingAgent({
                      ...editingAgent,
                      permissionTier: Number(e.target.value) as AgentPermissionTier,
                    })
                  }
                  className="mayra-input w-full px-2.5 py-1.5 text-xs"
                >
                  <option value={0}>Tier 0 · Read-Only / Safe</option>
                  <option value={1}>Tier 1 · Reversible Write</option>
                  <option value={2}>Tier 2 · Confirm Before Execute</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Memory Scope</label>
                <select
                  value={editingAgent.memoryScope}
                  onChange={(e) =>
                    setEditingAgent({
                      ...editingAgent,
                      memoryScope: e.target.value as AgentMemoryScope,
                    })
                  }
                  className="mayra-input w-full px-2.5 py-1.5 text-xs"
                >
                  <option value="none">None</option>
                  <option value="session">Session Only</option>
                  <option value="persistent">Persistent Memory</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Temperature ({editingAgent.temperature})</label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={editingAgent.temperature}
                  onChange={(e) =>
                    setEditingAgent({ ...editingAgent, temperature: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Description</label>
              <input
                type="text"
                value={editingAgent.description}
                onChange={(e) => setEditingAgent({ ...editingAgent, description: e.target.value })}
                className="mayra-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>Allowed Tools (comma separated)</label>
              <input
                type="text"
                value={toolsDraft}
                onChange={(e) => setToolsDraft(e.target.value)}
                placeholder="web_search, read_code, save_memory"
                className="mayra-input w-full px-2.5 py-1.5 text-xs font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-[10px] mb-1" style={{ color: "var(--m-muted)" }}>System Instructions</label>
              <textarea
                rows={3}
                value={editingAgent.systemInstructions}
                onChange={(e) =>
                  setEditingAgent({ ...editingAgent, systemInstructions: e.target.value })
                }
                className="mayra-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAgent(null)}
                className="mayra-card px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer"
              >
                Save Agent
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredAgents.map((ag) => (
            <div
              key={ag.id}
              className="mayra-card p-4 space-y-2.5"
              style={ag.isLeader ? { borderColor: "var(--m-accent)" } : undefined}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ag.codename && (
                      <span
                        className="px-1.5 py-0.5 text-[10px] font-extrabold rounded text-white inline-flex items-center gap-1"
                        style={{ backgroundColor: ag.badgeColor || "var(--m-accent)" }}
                      >
                        {ag.isLeader && <Crown className="w-2.5 h-2.5" />}
                        {ag.codename}
                      </span>
                    )}
                    <span className="text-xs font-bold truncate" style={{ color: "var(--m-text)" }}>
                      {ag.name}
                    </span>
                    <span
                      className="px-1.5 py-0.5 text-[10px] rounded border uppercase font-semibold"
                      style={{ borderColor: "var(--m-border)", color: "var(--m-accent)" }}
                    >
                      {ag.isLeader ? "Leader" : ag.isBuiltin ? "Specialist" : "Custom"}
                    </span>
                    <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                      Tier {ag.permissionTier}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono-tabular mt-0.5" style={{ color: "var(--m-muted)" }}>
                    role={ag.role} · provider={ag.providerId}
                    {ag.modelId ? ` (${ag.modelId})` : ""}
                  </div>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={ag.enabled}
                    onChange={() => handleToggleAgent(ag.id)}
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                  <span>{ag.enabled ? "On" : "Off"}</span>
                </label>
              </div>

              <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-text)" }}>
                {ag.workSummary || ag.description}
              </p>

              {ag.allowedTools.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {ag.allowedTools.slice(0, 5).map((tool) => (
                    <span
                      key={tool}
                      className="px-1.5 py-0.5 text-[10px] font-mono-tabular rounded border"
                      style={{ borderColor: "var(--m-border)" }}
                    >
                      {tool}
                    </span>
                  ))}
                  {ag.allowedTools.length > 5 && (
                    <span className="text-[10px] opacity-60">+{ag.allowedTools.length - 5}</span>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleEditAgent(ag)}
                  className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Wrench className="w-3 h-3" />
                  <span>Customize</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCloneAgent(ag)}
                  className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Clone</span>
                </button>
                {!ag.isBuiltin && (
                  <button
                    type="button"
                    onClick={() => setAgents(deleteCustomAgent(agents, ag.id))}
                    className="mayra-panel px-2 py-1 text-[11px] text-rose-400 cursor-pointer"
                    aria-label={`Delete ${ag.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="mayra-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
              <GitBranch className="w-4 h-4" />
              <span>Central Multi-Agent Orchestrator (DAG Planner &amp; Bounded Execution)</span>
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Decomposes multi-step goals across specialized agents, enforces Security pre-flight checks, limits parallel concurrency, and synthesizes results.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span style={{ color: "var(--m-muted)" }}>Max Parallel Agents:</span>
            <select
              value={maxConcurrent}
              onChange={(e) => setMaxConcurrent(Number(e.target.value))}
              className="mayra-input px-2 py-1 text-xs"
            >
              <option value={1}>1 (Sequential)</option>
              <option value={2}>2 (Balanced)</option>
              <option value={3}>3 (Fast)</option>
              <option value={4}>4 (Max)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: "var(--m-muted)" }}>
          <span className="font-semibold" style={{ color: "var(--m-text)" }}>How to use:</span>
          <span>1. Goal likho ya example chuno</span>
          <span>→</span>
          <span>2. &quot;Preview DAG Plan&quot; ya &quot;Plan &amp; Run&quot; dabao</span>
          <span>→</span>
          <span>3. Risky step aaye to Approve/Block karo</span>
          <span>→</span>
          <span>4. Final result copy karo</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            "Plan a Kali Linux port-audit checklist for my home lab and summarize safe steps",
            "Create a 7-day Japanese Hiragana + basic phrases study plan with daily practice",
            "Explain how to debug slow React + Electron apps and write a 5-step fix checklist",
          ].map((ex, i) => (
            <button
              key={i}
              type="button"
              disabled={isRunning}
              onClick={() => {
                setGoal(ex);
                setOrchError(null);
              }}
              className="mayra-panel px-2.5 py-1 text-[11px] rounded-lg cursor-pointer hover:opacity-90 disabled:opacity-50 text-left"
              style={{ color: "var(--m-text)" }}
            >
              Try: {ex.slice(0, 44)}…
            </button>
          ))}
        </div>

        <textarea
          rows={2}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder='Example: "Research Kali Linux systemd user services and write a setup checklist, then create a reminder to test it tomorrow at 09:00"'
          className="mayra-input w-full px-3 py-2 text-xs"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!goal.trim() || isRunning}
            onClick={handlePreviewDag}
            className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            Preview DAG Plan
          </button>
          <button
            type="button"
            disabled={!goal.trim() || isRunning}
            onClick={() => void handleRunOrchestrator()}
            className="mayra-accent-btn px-4 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isRunning ? "Running Pipeline..." : "Plan & Run Orchestrator"}</span>
          </button>
          {isRunning && (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="mayra-card px-3 py-1.5 text-xs text-rose-400 flex items-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3" />
              <span>Stop</span>
            </button>
          )}
        </div>

        {orchError && (
          <div className="mayra-panel p-3 text-xs text-rose-400 border border-rose-500/30">
            {orchError}
          </div>
        )}

        {pendingConfirm && (
          <div className="mayra-panel p-4 border border-amber-500/40 bg-amber-500/10 space-y-2.5">
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-bold text-amber-300">
                  Security Gate: Approve Tier-{pendingConfirm.agent.permissionTier} Step?
                </div>
                <div className="text-xs font-semibold">{pendingConfirm.node.title}</div>
                <p className="text-[11px] opacity-85">{pendingConfirm.reason}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  pendingConfirm.resolve(false);
                  setPendingConfirm(null);
                }}
                className="mayra-card px-3 py-1.5 text-xs text-rose-300 cursor-pointer"
              >
                Block Step
              </button>
              <button
                type="button"
                onClick={() => {
                  pendingConfirm.resolve(true);
                  setPendingConfirm(null);
                }}
                className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                Approve &amp; Execute
              </button>
            </div>
          </div>
        )}
      </div>

      {nodes.length > 0 && (
        <div className="space-y-2.5">
          {nodes.map((node) => (
            <div key={node.id} className="mayra-card p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {node.status === "completed" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : node.status === "failed" || node.status === "blocked" ? (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  ) : node.status === "running" ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 opacity-60 shrink-0" />
                  )}
                  <span className="text-xs font-bold truncate">{node.title}</span>
                </div>

                <div className="flex items-center gap-2">
                  {node.dependsOn.length > 0 && (
                    <span className="text-[10px] font-mono-tabular opacity-60">
                      deps: {node.dependsOn.join(", ")}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${STATUS_BADGE[node.status]}`}
                  >
                    {node.status.replace("_", " ")}
                  </span>
                </div>
              </div>

              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Agent: <strong>{node.assignedAgentName}</strong>
                {node.providerUsed ? ` · ${node.providerUsed.toUpperCase()}/${node.modelUsed}` : ""}
                {node.durationMs ? ` · ${node.durationMs}ms` : ""}
                {node.retries > 0 ? ` · Retries: ${node.retries}` : ""}
              </div>

              {node.error && (
                <div className="text-[11px] text-rose-400">{node.error}</div>
              )}

              {node.output && (
                <div className="mayra-panel p-3 text-xs whitespace-pre-wrap max-h-52 overflow-y-auto">
                  {node.output}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {runResult && (
        <div className="mayra-card p-5 space-y-2 border" style={{ borderColor: "var(--m-accent)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span style={{ color: "var(--m-accent)" }}>
              Orchestrator Result ({runResult.status.toUpperCase()} · {runResult.durationMs}ms)
            </span>
            <div className="flex items-center gap-2">
              <span>
                {runResult.nodes.filter((n) => n.status === "completed").length}/{runResult.nodes.length} completed
              </span>
              <button
                type="button"
                onClick={() => {
                  try {
                    void navigator.clipboard.writeText(runResult.summary);
                  } catch {}
                }}
                className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </button>
            </div>
          </div>
          <div className="mayra-panel p-3.5 text-xs whitespace-pre-wrap max-h-80 overflow-y-auto">
            {runResult.summary}
          </div>
        </div>
      )}
    </div>
  );
};
