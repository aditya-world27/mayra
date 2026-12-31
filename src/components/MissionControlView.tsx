import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  Bug,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Globe,
  Hand,
  Layers,
  Loader2,
  Monitor,
  MousePointer2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { MayraAiCore3D, AiCoreState } from "./MayraAiCore3D";
import { MultiAgentOrchestratorPanel } from "./MultiAgentOrchestratorPanel";
import { ComputerUsePanel } from "./ComputerUsePanel";
import { BrowserAutomationPanel } from "./BrowserAutomationPanel";
import { FeatureRegistryPanel } from "./FeatureRegistryPanel";
import { GestureWorkspacePanel } from "./GestureWorkspacePanel";
import { MayraIssuesPanel } from "./MayraIssuesPanel";
import { MarkdownText } from "./MarkdownText";
import { getMayraIssues, subscribeMayraIssues } from "../lib/mayraIssuesLog";
import { useAuth } from "../lib/authContext";
import { desktopBridge, getDesktopHelperSnapshot, postDesktopHelper } from "../lib/desktopBridge";
import {
  attemptIncidentRecovery,
  clearResolvedIncidents,
  dismissHealingIncident,
  getHealingIncidents,
  HealingIncident,
  reportHealingIncident,
  ServerDiagnosticScan,
  subscribeHealingIncidents,
} from "../lib/selfHealingEngine";
import {
  findDuplicateMemories,
  generatePredictiveRecommendations,
  rankRelevantMemories,
} from "../lib/predictiveEngine";
import {
  ChatSession,
  LanguageId,
  MemoryItem,
  MyLifeState,
  PageId,
  ProjectItem,
  ProviderId,
  UserProfile,
} from "../types/mayra";

type MissionTab = "overview" | "workspace" | "computer_use" | "browser" | "execute" | "registry" | "healing" | "issues" | "research" | "memory";

interface ResearchSource {
  title: string;
  uri: string;
  kind?: string;
}

interface ResearchResult {
  query: string;
  domain: string;
  modelUsed: string;
  durationMs: number;
  report: string;
  sources: ResearchSource[];
  grounded: boolean;
  generatedAt: string;
}

interface MissionControlViewProps {
  profile: UserProfile;
  provider: ProviderId;
  geminiModel: string;
  groqModel: string;
  language: LanguageId;
  inVoiceCall: boolean;
  isSpeaking: boolean;
  isStreaming: boolean;
  audioLevel: number;
  helperConnected: boolean;
  geminiConfigured: boolean;
  groqConfigured: boolean;
  projects: ProjectItem[];
  memories: MemoryItem[];
  myLife: MyLifeState;
  sessions: ChatSession[];
  onNavigate: (page: PageId) => void;
  onOpenScreenContext: () => void;
  onAddMemory: (key: string, text: string, category: MemoryItem["category"], projectId?: string) => void;
  onUpdateMemory: (id: string, patch: Partial<Pick<MemoryItem, "key" | "text" | "category" | "projectId">>) => void;
  onDeleteMemory: (id: string) => void;
  onFailoverProvider: () => void;
  onResetVoiceSession: () => void;
  accentColor?: string;
}

const TABS: Array<{
  id: MissionTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "workspace", label: "Gesture Workspace", icon: Hand },
  { id: "computer_use", label: "Computer Use", icon: MousePointer2 },
  { id: "browser", label: "Browser Automation", icon: Globe },
  { id: "execute", label: "Mission Execution", icon: GitBranch },
  { id: "registry", label: "Feature Registry", icon: Layers },
  { id: "healing", label: "Self-Healing", icon: ShieldCheck },
  { id: "issues", label: "MAYRA Issues", icon: Bug },
  { id: "research", label: "Web Research", icon: Globe },
  { id: "memory", label: "Smart Memory", icon: Brain },
];

export const MissionControlView: React.FC<MissionControlViewProps> = ({
  profile,
  provider,
  geminiModel,
  groqModel,
  language,
  inVoiceCall,
  isSpeaking,
  isStreaming,
  audioLevel,
  helperConnected,
  geminiConfigured,
  groqConfigured,
  projects,
  memories,
  myLife,
  sessions,
  onNavigate,
  onOpenScreenContext,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onFailoverProvider,
  onResetVoiceSession,
  accentColor,
}) => {
  const { getAuthHeaders } = useAuth();
  const [tab, setTab] = useState<MissionTab>("overview");
  const [incidents, setIncidents] = useState<HealingIncident[]>(() => getHealingIncidents());
  const [openIssuesCount, setOpenIssuesCount] = useState<number>(
    () => getMayraIssues().filter((i) => i.status !== "resolved").length
  );
  const [scan, setScan] = useState<ServerDiagnosticScan | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [healingBusyId, setHealingBusyId] = useState<string | null>(null);
  const [healBanner, setHealBanner] = useState<string | null>(null);

  // Research state
  const [researchQuery, setResearchQuery] = useState("");
  const [researchDomain, setResearchDomain] = useState("programming");
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchResult, setResearchResult] = useState<ResearchResult | null>(null);
  const [researchSaved, setResearchSaved] = useState(false);

  // Smart Memory state
  const [memQuery, setMemQuery] = useState("");
  const [newMemKey, setNewMemKey] = useState("");
  const [newMemText, setNewMemText] = useState("");
  const [newMemCat, setNewMemCat] = useState<MemoryItem["category"]>("Work");
  const [newMemProject, setNewMemProject] = useState("");
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editKey, setEditKey] = useState("");
  const [editText, setEditText] = useState("");

  useEffect(() => subscribeHealingIncidents(setIncidents), []);
  useEffect(
    () =>
      subscribeMayraIssues((list) =>
        setOpenIssuesCount(list.filter((i) => i.status !== "resolved").length)
      ),
    []
  );

  const buildRequestHeaders = useCallback(async () => {
    const authHeaders = await getAuthHeaders();
    const gKey = window.localStorage.getItem("mayra_gemini_api_key") || "";
    const qKey = window.localStorage.getItem("mayra_groq_api_key") || "";
    return {
      ...authHeaders,
      "Content-Type": "application/json",
      ...(gKey ? { "X-Gemini-Api-Key": gKey } : {}),
      ...(qKey ? { "X-Groq-Api-Key": qKey } : {}),
    };
  }, [getAuthHeaders]);

  const runServerScan = useCallback(async () => {
    setScanBusy(true);
    setScanError(null);
    try {
      const headers = await buildRequestHeaders();
      const res = await fetch("/api/diagnostics/scan", { credentials: "include", headers });
      const data = await res.json();
      if (!res.ok) {
        setScanError(data?.error || `Diagnostics scan failed (HTTP ${res.status})`);
        return;
      }
      setScan(data as ServerDiagnosticScan);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setScanError(msg);
      reportHealingIncident({ message: msg, source: "network", context: { route: "/api/diagnostics/scan" } });
    } finally {
      setScanBusy(false);
    }
  }, [buildRequestHeaders]);

  useEffect(() => {
    void runServerScan();
  }, [runServerScan]);

  const openIncidents = useMemo(
    () => incidents.filter((i) => i.status !== "verified_fixed" && i.status !== "dismissed"),
    [incidents]
  );

  const coreState: AiCoreState = useMemo(() => {
    if (scanBusy || healingBusyId) return "healing";
    if (isSpeaking) return "speaking";
    if (isStreaming || researchBusy) return "thinking";
    if (inVoiceCall) return "listening";
    if (openIncidents.some((i) => i.severity === "high" || i.severity === "critical")) return "alert";
    return "idle";
  }, [scanBusy, healingBusyId, isSpeaking, isStreaming, researchBusy, inVoiceCall, openIncidents]);

  const recommendations = useMemo(
    () =>
      generatePredictiveRecommendations({
        incidents,
        helperConnected,
        geminiConfigured: geminiConfigured || Boolean(scan?.providers.geminiKeyConfigured),
        groqConfigured: groqConfigured || Boolean(scan?.providers.groqKeyConfigured),
        projects,
        memories,
        myLife,
        sessions,
      }),
    [incidents, helperConnected, geminiConfigured, groqConfigured, scan, projects, memories, myLife, sessions]
  );

  const rankedMemories = useMemo(() => rankRelevantMemories(memories, memQuery, 20), [memories, memQuery]);
  const duplicateGroups = useMemo(() => findDuplicateMemories(memories), [memories]);

  const runServerHealAction = useCallback(
    async (action: "clear_error_buffer" | "reset_provider_cooldown" | "verify_providers") => {
      try {
        const headers = await buildRequestHeaders();
        const res = await fetch("/api/diagnostics/heal", {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify({ action }),
        });
        const data = await res.json();
        const ok = Boolean(res.ok && data?.ok);
        const detail = String(data?.detail || data?.error || `HTTP ${res.status}`);
        setHealBanner(detail);
        await runServerScan();
        return { ok, detail };
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        return { ok: false, detail };
      }
    },
    [buildRequestHeaders, runServerScan]
  );

  const handleAttemptIncidentHeal = useCallback(
    async (incidentId: string) => {
      setHealingBusyId(incidentId);
      setHealBanner(null);
      try {
        const result = await attemptIncidentRecovery(incidentId, {
          checkServerHealth: async () => {
            try {
              const res = await fetch("/api/diagnostics/scan", { credentials: "include" });
              return { ok: res.ok, detail: res.ok ? "Backend diagnostics responded healthy." : `HTTP ${res.status}` };
            } catch (err) {
              return { ok: false, detail: err instanceof Error ? err.message : "Server unreachable" };
            }
          },
          checkDesktopHelper: async () => {
            const snap = await desktopBridge.checkHealth();
            const isConnected = snap.status === "connected";
            return {
              ok: isConnected,
              detail: isConnected
                ? "Local Desktop Helper (127.0.0.1:8765) verified online."
                : snap.lastError || "Helper still offline.",
            };
          },
          resetVoiceSession: async () => {
            onResetVoiceSession();
            return { ok: true, detail: "Voice session handles reset cleanly." };
          },
          triggerServerHeal: runServerHealAction,
          failoverProvider: async () => {
            onFailoverProvider();
            return { ok: true, detail: "Switched active engine to backup provider." };
          },
        });
        if (result) {
          setHealBanner(
            result.status === "verified_fixed"
              ? `Verified fixed: ${result.title}`
              : `Escalated (${result.attempts.at(-1)?.detail || "requires manual review"})`
          );
        }
      } finally {
        setHealingBusyId(null);
      }
    },
    [onResetVoiceSession, onFailoverProvider, runServerHealAction]
  );

  const handleRunResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = researchQuery.trim();
    if (q.length < 3) return;
    setResearchBusy(true);
    setResearchError(null);
    setResearchSaved(false);
    try {
      const headers = await buildRequestHeaders();
      const res = await fetch("/api/research/report", {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({ query: q, domain: researchDomain, language }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        const msg = data?.error || `Research failed (HTTP ${res.status})`;
        setResearchError(msg);
        reportHealingIncident({ message: msg, source: res.status === 429 ? "provider_quota" : "api_request", httpStatus: res.status });
        return;
      }
      setResearchResult(data as ResearchResult);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setResearchError(msg);
      reportHealingIncident({ message: msg, source: "network" });
    } finally {
      setResearchBusy(false);
    }
  };

  const handleSaveResearchToMemory = () => {
    if (!researchResult) return;
    const summarySnippet = researchResult.report.replace(/\s+/g, " ").trim().slice(0, 320);
    onAddMemory(
      `Research: ${researchResult.query.slice(0, 36)}`,
      `${summarySnippet} (${researchResult.sources.length} source(s))`,
      "Work"
    );
    setResearchSaved(true);
  };

  const handleCreateMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemKey.trim() || !newMemText.trim()) return;
    onAddMemory(newMemKey.trim(), newMemText.trim(), newMemCat, newMemProject || undefined);
    setNewMemKey("");
    setNewMemText("");
  };

  const ramUsedPct = scan
    ? Math.round(((scan.runtime.totalMemMb - scan.runtime.freeMemMb) / Math.max(1, scan.runtime.totalMemMb)) * 100)
    : null;

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      {/* Header & Single-line Segmented Tabs */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-lg font-bold tracking-tight" style={{ color: "var(--m-text)" }}>
              Mission Control
            </h1>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Autonomous execution · Self-healing diagnostics · Live research · Contextual memory
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenScreenContext}
              className="mayra-panel px-3 py-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Screen Context</span>
            </button>
            <button
              type="button"
              disabled={scanBusy}
              onClick={() => void runServerScan()}
              className="mayra-accent-btn px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanBusy ? "animate-spin" : ""}`} />
              <span>Run Diagnostics</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg border" style={{ borderColor: "var(--m-border)" }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? "mayra-accent-btn" : "hover:bg-white/5"
                }`}
                style={active ? undefined : { color: "var(--m-muted)" }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.id === "healing" && openIncidents.length > 0 && (
                  <span className="tabular-nums font-semibold">({openIncidents.length})</span>
                )}
                {t.id === "issues" && openIssuesCount > 0 && (
                  <span className="tabular-nums font-semibold text-rose-400">({openIssuesCount})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Overview & Interactive 3D AI Core */}
      {tab === "overview" && (
        <div className="space-y-4">
          <div className="mayra-card p-6 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-center">
            <div className="flex justify-center">
              <MayraAiCore3D state={coreState} audioLevel={audioLevel} size="hero" accentColor={accentColor} />
            </div>
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-medium" style={{ color: "var(--m-muted)" }}>
                  Live System Intelligence
                </div>
                <h2 className="text-base font-bold" style={{ color: "var(--m-text)" }}>
                  {scan?.status === "healthy" && openIncidents.length === 0
                    ? "All monitored subsystems are nominal."
                    : openIncidents.length > 0
                      ? `${openIncidents.length} diagnostic item(s) tracked for review or recovery.`
                      : "Diagnostics scan ready."}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1 border-t" style={{ borderColor: "var(--m-border)" }}>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Host RAM</div>
                  <div className="text-sm font-semibold tabular-nums mt-0.5" style={{ color: "var(--m-text)" }}>
                    {ramUsedPct !== null ? `${ramUsedPct}%` : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Desktop Helper</div>
                  <div className="text-sm font-semibold mt-0.5" style={{ color: "var(--m-text)" }}>
                    {helperConnected ? "Online" : "Offline"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Active Engine</div>
                  <div className="text-sm font-semibold mt-0.5 capitalize" style={{ color: "var(--m-text)" }}>
                    {provider}
                  </div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Open Issues</div>
                  <div className="text-sm font-semibold tabular-nums mt-0.5" style={{ color: "var(--m-text)" }}>
                    {openIncidents.length}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab("computer_use")}
                  className="mayra-accent-btn px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <MousePointer2 className="w-3.5 h-3.5" />
                  <span>Open Computer Use Engine</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("execute")}
                  className="mayra-panel px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Plan Autonomous Mission</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("registry")}
                  className="mayra-panel px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Feature Registry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("research")}
                  className="mayra-panel px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Research Topic</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("agents_hub")}
                  className="mayra-panel px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>View All Agents</span>
                </button>
              </div>
            </div>
          </div>

          {/* Predictive Next-Step Recommendations */}
          <section className="mayra-card p-5 space-y-3">
            <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
              Predictive Next Steps
            </h3>
            {recommendations.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                No pending anomalies or missing context detected right now.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--m-border)" }}>
                {recommendations.map((rec) => (
                  <div key={rec.id} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>
                        {rec.title}
                        <span className="font-normal ml-2 text-[11px]" style={{ color: "var(--m-muted)" }}>
                          · {rec.priority}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                        {rec.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (rec.targetPage === "mission_control") {
                          setTab("healing");
                        } else if (rec.targetPage) {
                          onNavigate(rec.targetPage);
                        }
                      }}
                      className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{rec.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 1A: Additive Futuristic Gesture Workspace */}
      {tab === "workspace" && (
        <GestureWorkspacePanel
          helperConnected={helperConnected}
          scan={scan}
          provider={provider}
          onNavigateChat={() => onNavigate("chat")}
          onOpenKeyboard={() => window.dispatchEvent(new CustomEvent("mayra:toggle-keyboard"))}
        />
      )}

      {/* TAB 1B: Unified Skydive-Inspired Computer Use Engine */}
      {tab === "computer_use" && (
        <ComputerUsePanel
          helperConnected={helperConnected}
          geminiConfigured={geminiConfigured || Boolean(scan?.providers.geminiKeyConfigured)}
          groqConfigured={groqConfigured || Boolean(scan?.providers.groqKeyConfigured)}
          getHeaders={buildRequestHeaders}
        />
      )}

      {/* TAB 1C: Advanced Browser Automation Engine */}
      {tab === "browser" && <BrowserAutomationPanel helperConnected={helperConnected} />}

      {/* TAB 2: Autonomous Multi-Agent Mission Execution (reuses existing orchestrator DAG) */}
      {tab === "execute" && (
        <MultiAgentOrchestratorPanel
          mode="orchestrator"
          activeProvider={provider}
          geminiModel={geminiModel}
          groqModel={groqModel}
          language={language}
          profile={profile}
        />
      )}

      {/* TAB 2B: Centralized Feature Registry */}
      {tab === "registry" && (
        <FeatureRegistryPanel
          helperConnected={helperConnected}
          geminiConfigured={geminiConfigured || Boolean(scan?.providers.geminiKeyConfigured)}
          groqConfigured={groqConfigured || Boolean(scan?.providers.groqKeyConfigured)}
          emergencyStopped={desktopBridge.getSnapshot().emergencyStopped}
        />
      )}

      {/* TAB 3B: MAYRA Issues Report Page */}
      {tab === "issues" && <MayraIssuesPanel />}

      {/* TAB 3: Self-Healing & Diagnostics */}
      {tab === "healing" && (
        <div className="space-y-4">
          {healBanner && (
            <div className="mayra-card p-3 flex items-center justify-between gap-2 text-xs" style={{ color: "var(--m-text)" }}>
              <span>{healBanner}</span>
              <button type="button" onClick={() => setHealBanner(null)} className="cursor-pointer p-1" aria-label="Dismiss message">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {scanError && (
            <div className="mayra-card p-3 text-xs text-rose-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{scanError}</span>
            </div>
          )}

          {/* Live Server Diagnostic Snapshot */}
          <section className="mayra-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
                  Live Backend Diagnostics
                </h3>
                <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  {scan
                    ? `${scan.runtime.platform} · Node ${scan.runtime.nodeVersion} · Uptime ${scan.runtime.uptimeSec}s`
                    : "Waiting for scan..."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void runServerHealAction("verify_providers")}
                  className="mayra-panel px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  Verify Providers
                </button>
                <button
                  type="button"
                  onClick={() => void runServerHealAction("reset_provider_cooldown")}
                  className="mayra-panel px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  Reset Cooldowns
                </button>
              </div>
            </div>

            {scan && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t pt-3" style={{ borderColor: "var(--m-border)" }}>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Heap Used</div>
                  <div className="text-sm font-semibold tabular-nums">{scan.runtime.heapUsedMb} / {scan.runtime.heapTotalMb} MB</div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>CPU Load (1m)</div>
                  <div className="text-sm font-semibold tabular-nums">{scan.runtime.loadAvg1m} · {scan.runtime.cpuCores} cores</div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Gemini Key</div>
                  <div className="text-sm font-semibold">{scan.providers.geminiKeyConfigured ? "Configured" : "Missing"}</div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Groq Key</div>
                  <div className="text-sm font-semibold">{scan.providers.groqKeyConfigured ? "Configured" : "Missing"}</div>
                </div>
              </div>
            )}

            {scan && scan.issues.length > 0 && (
              <div className="border-t pt-3 space-y-2" style={{ borderColor: "var(--m-border)" }}>
                {scan.issues.map((iss) => (
                  <div key={iss.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="font-semibold" style={{ color: "var(--m-text)" }}>
                        {iss.title}
                        <span className="font-normal ml-2 text-[11px]" style={{ color: "var(--m-muted)" }}>
                          · {iss.severity}
                        </span>
                      </div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>{iss.rootCause} — {iss.manualStep}</div>
                    </div>
                    {iss.safeAutoFix && (
                      <button
                        type="button"
                        onClick={() =>
                          void runServerHealAction(iss.safeAutoFix as "clear_error_buffer" | "reset_provider_cooldown")
                        }
                        className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Wrench className="w-3 h-3" />
                        <span>Apply Safe Fix</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Safe Local Desktop-Helper Self-Repair (Allowlisted + Auto Backup/Rollback) */}
          <SafeLocalRepairCard />

          {/* Runtime & Recovery Incident Log */}
          <section className="mayra-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
                Incident &amp; Recovery History
              </h3>
              {incidents.some((i) => i.status === "verified_fixed" || i.status === "dismissed") && (
                <button
                  type="button"
                  onClick={() => clearResolvedIncidents()}
                  className="mayra-panel px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                >
                  Clear Resolved
                </button>
              )}
            </div>

            {incidents.length === 0 ? (
              <p className="text-xs flex items-center gap-1.5" style={{ color: "var(--m-muted)" }}>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>No runtime, API, network, or helper incidents recorded.</span>
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--m-border)" }}>
                {incidents.map((inc) => (
                  <div key={inc.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>
                          {inc.title}
                        </div>
                        <div className="text-[11px] tabular-nums" style={{ color: "var(--m-muted)" }}>
                          {inc.status.replace(/_/g, " ")} · {inc.source.replace(/_/g, " ")} · {inc.occurrences}x · retries {inc.retryCount}/{inc.maxRetries}
                        </div>
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>{inc.rootCause}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {inc.status !== "verified_fixed" && inc.status !== "dismissed" && (
                          <button
                            type="button"
                            disabled={healingBusyId === inc.id || inc.retryCount >= inc.maxRetries}
                            onClick={() => void handleAttemptIncidentHeal(inc.id)}
                            className="mayra-accent-btn px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-45"
                          >
                            {healingBusyId === inc.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3 h-3" />
                            )}
                            <span>Recover &amp; Verify</span>
                          </button>
                        )}
                        {inc.status !== "dismissed" && (
                          <button
                            type="button"
                            onClick={() => dismissHealingIncident(inc.id)}
                            className="mayra-panel px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                          >
                            Dismiss
                          </button>
                        )}
                      </div>
                    </div>
                    {inc.attempts.length > 0 && (
                      <div className="text-[11px] space-y-0.5 pl-2" style={{ color: "var(--m-muted)" }}>
                        {inc.attempts.map((a) => (
                          <div key={a.attempt} className="tabular-nums">
                            Attempt {a.attempt}: {a.verified ? "Verified fixed" : "Not verified"} — {a.detail}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: Real-Time Grounded Web Research */}
      {tab === "research" && (
        <div className="space-y-4">
          <form onSubmit={(e) => void handleRunResearch(e)} className="mayra-card p-5 space-y-3">
            <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
              Grounded Web Research
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Uses Gemini with live Google Search grounding to compare sources and return cited references. Requires a configured Gemini API key.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={researchQuery}
                onChange={(e) => setResearchQuery(e.target.value)}
                placeholder="e.g. Compare FastAPI vs Express for AI agent backends in 2026"
                className="mayra-input flex-1 min-w-[220px] px-3 py-2 text-xs"
              />
              <select
                aria-label="Research domain"
                value={researchDomain}
                onChange={(e) => setResearchDomain(e.target.value)}
                className="mayra-input px-3 py-2 text-xs"
              >
                <option value="programming">Programming</option>
                <option value="ai">AI &amp; ML</option>
                <option value="cybersecurity">Cybersecurity</option>
                <option value="general">General Learning</option>
              </select>
              <button
                type="submit"
                disabled={researchBusy || researchQuery.trim().length < 3}
                className="mayra-accent-btn px-4 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {researchBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>{researchBusy ? "Researching..." : "Run Research"}</span>
              </button>
            </div>
            {researchError && (
              <div className="text-xs text-rose-400">{researchError}</div>
            )}
          </form>

          {researchResult && (
            <div className="mayra-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>{researchResult.query}</h4>
                  <div className="text-[11px] tabular-nums" style={{ color: "var(--m-muted)" }}>
                    {researchResult.modelUsed} · {(researchResult.durationMs / 1000).toFixed(1)}s · {researchResult.sources.length} verified source(s)
                  </div>
                </div>
                <button
                  type="button"
                  disabled={researchSaved}
                  onClick={handleSaveResearchToMemory}
                  className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  {researchSaved ? "Saved to Memory" : "Save to Memory"}
                </button>
              </div>
              <div className="text-xs leading-relaxed">
                <MarkdownText text={researchResult.report} />
              </div>
              {researchResult.sources.length > 0 && (
                <div className="border-t pt-3 space-y-1.5" style={{ borderColor: "var(--m-border)" }}>
                  <div className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>Source References</div>
                  <div className="space-y-1">
                    {researchResult.sources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[11px] hover:underline break-all"
                        style={{ color: "var(--m-accent)" }}
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span>{src.title || src.uri}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Structured Contextual Memory */}
      {tab === "memory" && (
        <div className="space-y-4">
          <form onSubmit={handleCreateMemory} className="mayra-card p-5 space-y-3">
            <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
              Add Structured Memory
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newMemKey}
                onChange={(e) => setNewMemKey(e.target.value)}
                placeholder="Topic / Decision title"
                className="mayra-input px-3 py-2 text-xs"
              />
              <select
                aria-label="Memory category"
                value={newMemCat}
                onChange={(e) => setNewMemCat(e.target.value as MemoryItem["category"])}
                className="mayra-input px-3 py-2 text-xs"
              >
                <option value="Work">Work</option>
                <option value="Coding">Coding</option>
                <option value="Preferences">Preferences</option>
                <option value="Personal">Personal</option>
              </select>
              <select
                aria-label="Link project"
                value={newMemProject}
                onChange={(e) => setNewMemProject(e.target.value)}
                className="mayra-input px-3 py-2 text-xs"
              >
                <option value="">No linked project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newMemText}
                onChange={(e) => setNewMemText(e.target.value)}
                placeholder="Technical decision, preference, or ongoing context..."
                className="mayra-input flex-1 min-w-[220px] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={!newMemKey.trim() || !newMemText.trim()}
                className="mayra-accent-btn px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Memory</span>
              </button>
            </div>
          </form>

          <section className="mayra-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
                Relevance-Ranked Memory ({memories.length})
              </h3>
              {duplicateGroups.length > 0 && (
                <span className="text-[11px] text-amber-500">
                  {duplicateGroups.length} possible duplicate group(s)
                </span>
              )}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--m-muted)" }} />
              <input
                type="text"
                value={memQuery}
                onChange={(e) => setMemQuery(e.target.value)}
                placeholder="Search memories by keyword, project, or category..."
                className="mayra-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>

            {rankedMemories.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--m-muted)" }}>No matching memories found.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--m-border)" }}>
                {rankedMemories.map(({ item, score }) => {
                  const isEditing = editingMemId === item.id;
                  const linkedProject = item.projectId ? projects.find((p) => p.id === item.projectId)?.title : undefined;
                  return (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editKey}
                            onChange={(e) => setEditKey(e.target.value)}
                            className="mayra-input w-full px-2.5 py-1.5 text-xs"
                          />
                          <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            rows={2}
                            className="mayra-input w-full px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateMemory(item.id, { key: editKey.trim() || item.key, text: editText.trim() || item.text });
                                setEditingMemId(null);
                              }}
                              className="mayra-accent-btn px-3 py-1 text-xs font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMemId(null)}
                              className="mayra-panel px-3 py-1 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0 flex-1">
                            <div className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>
                              {item.key}
                            </div>
                            <div className="text-[11px] tabular-nums" style={{ color: "var(--m-muted)" }}>
                              {item.category} · {item.createdAt}
                              {linkedProject ? ` · ${linkedProject}` : ""}
                              {memQuery.trim() ? ` · relevance ${score}` : ""}
                            </div>
                            <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>{item.text}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemId(item.id);
                                setEditKey(item.key);
                                setEditText(item.text);
                              }}
                              className="mayra-panel p-1.5 cursor-pointer"
                              aria-label={`Edit memory ${item.key}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteMemory(item.id)}
                              className="mayra-panel p-1.5 cursor-pointer text-rose-400"
                              aria-label={`Delete memory ${item.key}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

const SAFE_REPAIR_ACTIONS = [
  { id: "verify_sqlite", label: "Verify SQLite" },
  { id: "create_backup", label: "Backup DB" },
  { id: "check_kali_tools", label: "Scan Kali Tools" },
  { id: "clear_stale_tmp", label: "Clear Stale Tmp" },
  { id: "vacuum_sqlite", label: "Vacuum SQLite" },
] as const;

const SafeLocalRepairCard: React.FC = () => {
  const [running, setRunning] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [helperOnline, setHelperOnline] = useState<boolean>(
    () => getDesktopHelperSnapshot().status === "connected"
  );

  const runAction = async (action: string) => {
    const snap = getDesktopHelperSnapshot();
    const online = snap.status === "connected";
    setHelperOnline(online);
    if (!online) {
      setResultMsg(
        "Desktop Helper is offline — run it locally on Kali Linux (127.0.0.1:8765) to execute SQLite & Kali tool repairs."
      );
      return;
    }
    setRunning(action);
    setResultMsg(null);
    const res = await postDesktopHelper(
      action === "scan" ? "/repair/scan" : "/repair/run",
      action === "scan" ? {} : { action }
    );
    setRunning(null);
    if (res.ok && res.data) {
      if (action === "scan") {
        const installed = Array.isArray((res.data.tools as { installed?: unknown[] } | undefined)?.installed)
          ? (res.data.tools as { installed: unknown[] }).installed.length
          : 0;
        const missing = Array.isArray((res.data.tools as { missing?: unknown[] } | undefined)?.missing)
          ? (res.data.tools as { missing: unknown[] }).missing.length
          : 0;
        setResultMsg(`Scan complete: ${installed} Kali tool(s) ready, ${missing} missing.`);
      } else {
        setResultMsg(
          `Verified (${action}): ${String(res.data.detail || "OK")}${res.data.rolled_back ? " (rolled back)" : ""}`
        );
      }
    } else {
      setResultMsg(`Repair failed: ${res.error || "Unknown error"}${res.data?.rolled_back ? " — auto-rolled back to backup." : ""}`);
    }
  };

  return (
    <section className="mayra-card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-1.5" style={{ color: "var(--m-text)" }}>
            <ShieldCheck className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Safe Local Self-Repair (Allowlisted + Auto Backup/Rollback)</span>
          </h3>
          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            {helperOnline
              ? "Desktop Helper connected — every repair creates a timestamped DB backup and verifies integrity."
              : "Offline — connect Desktop Helper on Kali Linux for live local SQLite and tool repairs."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runAction("scan")}
          disabled={running !== null}
          className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
        >
          {running === "scan" ? "Scanning..." : "Scan Host"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {SAFE_REPAIR_ACTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={running !== null}
            onClick={() => void runAction(item.id)}
            className="mayra-panel px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Wrench className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
            <span>{running === item.id ? "Running..." : item.label}</span>
          </button>
        ))}
      </div>
      {resultMsg && (
        <div className="mayra-panel px-3 py-2 text-xs" style={{ color: "var(--m-text)" }}>
          {resultMsg}
        </div>
      )}
    </section>
  );
};

