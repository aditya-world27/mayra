import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Cpu,
  FileJson,
  GraduationCap,
  HardDrive,
  Monitor,
  Network,
  Play,
  Plus,
  Power,
  RefreshCw,
  Shield,
  Sparkles,
  Terminal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { LearningSubject } from "../../types/mayra";
import { useAuth } from "../../lib/authContext";
import { JsonImportExportModal } from "../JsonImportExportModal";
import { desktopBridge, isDesktopBridgeUsable, useDesktopBridgeStatus } from "../../lib/desktopBridge";
import { LinuxTutorPanel } from "../LinuxTutorPanel";

interface SystemStatsResponse {
  hostname: string;
  platform: string;
  uptimeSec: number;
  cpuModel: string;
  cpuCores: number;
  loadAvg: number[];
  memory: {
    totalBytes: number;
    usedBytes: number;
    freeBytes: number;
    usedPct: number;
  };
  disk: {
    totalKB: number;
    usedKB: number;
    availKB: number;
    usePct: string;
    mount: string;
  };
  interfaces: Array<{ name: string; address: string; family: string; internal: boolean }>;
  processes: Array<{ pid: string; command: string; cpu: string; mem: string }>;
  capabilities: {
    platform: string;
    hasGuiDisplay: boolean;
    tools: Record<string, boolean>;
  };
}

interface LinuxDesktopCenterProps {
  onLogActivity: (title: string, detail: string, status: "ok" | "error" | "restricted") => void;
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

export const LinuxDesktopCenterView: React.FC<LinuxDesktopCenterProps> = ({ onLogActivity }) => {
  const { getAuthHeaders } = useAuth();
  const desktopSnap = useDesktopBridgeStatus();
  const [stats, setStats] = useState<SystemStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cmdInput, setCmdInput] = useState("uname -a");
  const [cmdOutput, setCmdOutput] = useState<string>("");
  const [mediaFeedback, setMediaFeedback] = useState<string | null>(null);
  const [savingBoot, setSavingBoot] = useState(false);
  const [toolRegistry, setToolRegistry] = useState<{
    desktopSession: string;
    installedCount: number;
    totalCount: number;
    tools: Array<{
      id: string;
      name: string;
      category: string;
      available: boolean;
      path: string | null;
      installHint: string;
      description: string;
    }>;
  } | null>(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/system/stats", { credentials: "include", headers });
      if (res.status === 401) {
        setError("Sign in to inspect host telemetry & run desktop commands.");
        setStats(null);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SystemStatsResponse;
      setStats(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to query system telemetry");
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  const fetchToolRegistry = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/desktop/tools/registry", { credentials: "include", headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && Array.isArray(data.tools)) {
        setToolRegistry(data);
      }
    } catch {
      // Non-fatal
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void fetchStats();
    void fetchToolRegistry();
  }, [fetchStats, fetchToolRegistry]);

  const runSafeTerminal = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cmdInput.trim();
    if (!clean) return;
    setCmdOutput("Running...");
    try {
      if (isDesktopBridgeUsable()) {
        const res = await desktopBridge.call<{ stdout?: string; stderr?: string; returncode?: number }>(
          "/run_shell",
          { command: clean }
        );
        const output =
          res.ok
            ? [res.data?.stdout, res.data?.stderr].filter(Boolean).join("\n") ||
              `Exit code ${res.data?.returncode ?? 0}`
            : res.error || "Command blocked or failed";
        setCmdOutput(output);
        onLogActivity(`Kali Terminal: ${clean}`, output.slice(0, 140), res.ok ? "ok" : "error");
        return;
      }

      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/desktop/command", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ command: clean }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        status?: string;
        detail?: string;
        error?: string;
        data?: { output?: string; stdout?: string; stderr?: string };
      };
      const output =
        data.data?.output ||
        data.data?.stdout ||
        data.data?.stderr ||
        data.detail ||
        data.error ||
        "No output.";
      setCmdOutput(output);
      onLogActivity(
        `Terminal: ${clean}`,
        output.slice(0, 140),
        data.ok ? "ok" : data.status === "permission_denied" ? "restricted" : "error"
      );
    } catch (err: unknown) {
      setCmdOutput(err instanceof Error ? err.message : "Command failed");
    }
  };

  const triggerAudioCommand = async (command: string, levelPercent?: number) => {
    try {
      if (isDesktopBridgeUsable()) {
        if (
          command === "volume_up" ||
          command === "volume_down" ||
          command === "mute" ||
          command === "unmute"
        ) {
          const action =
            command === "volume_up"
              ? "up"
              : command === "volume_down"
                ? "down"
                : command;
          const res = await desktopBridge.call("/volume", { action });
          const msg = res.ok ? `Kali volume: ${action}` : res.error || "Volume command failed";
          setMediaFeedback(msg);
          onLogActivity(`Kali Audio: ${command}`, msg, res.ok ? "ok" : "error");
          return;
        }
        if (command === "play" || command === "next" || command === "prev") {
          const action = command === "play" ? "play_pause" : command;
          const res = await desktopBridge.call("/media", { action });
          const msg = res.ok ? `Kali media: ${action}` : res.error || "Media command failed";
          setMediaFeedback(msg);
          onLogActivity(`Kali Media: ${command}`, msg, res.ok ? "ok" : "error");
          return;
        }
      }

      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/desktop/media", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ command, levelPercent }),
      });
      const data = (await res.json()) as { ok?: boolean; detail?: string; error?: string; status?: string };
      setMediaFeedback(data.detail || data.error || "Executed");
      onLogActivity(
        `Audio/Media: ${command}`,
        data.detail || data.error || "",
        data.ok ? "ok" : "restricted"
      );
    } catch (err: unknown) {
      setMediaFeedback(err instanceof Error ? err.message : "Audio control failed");
    }
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Monitor className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>05. Linux Desktop Center — System Telemetry &amp; Control</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Real-time host CPU, RAM, disk storage, network interfaces, active processes, and Linux audio/terminal controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchStats()}
          className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} style={{ color: "var(--m-accent)" }} />
          <span>Refresh Stats</span>
        </button>
      </div>

      <div className="mayra-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Power className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
          <div>
            <div className="font-bold">PC Boot Auto-Start &amp; Desktop App</div>
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {desktopSnap.status === "connected"
                ? `Connected (${desktopSnap.health?.platform === "windows" ? "Windows" : "Linux"}) · Toggle whether MAYRA starts automatically on boot.`
                : "Run bash install.sh (Kali Linux) or install-windows.bat (Windows) to install & auto-start on boot."}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {desktopSnap.status === "connected" && desktopSnap.health && (
            <>
              <label className="mayra-panel px-2.5 py-1.5 flex items-center gap-2 cursor-pointer">
                <span className="font-semibold">Start on PC Boot</span>
                <input
                  type="checkbox"
                  disabled={savingBoot}
                  checked={desktopSnap.health.autostart_enabled !== false}
                  onChange={(e) => {
                    setSavingBoot(true);
                    void desktopBridge
                      .updateConfig({ autostart_enabled: e.target.checked })
                      .then((r) => {
                        onLogActivity(
                          "PC Boot Autostart",
                          r.ok ? `Autostart ${e.target.checked ? "enabled" : "disabled"}` : r.error || "Failed",
                          r.ok ? "ok" : "error"
                        );
                      })
                      .finally(() => setSavingBoot(false));
                  }}
                />
              </label>

              <label className="mayra-panel px-2.5 py-1.5 flex items-center gap-2 cursor-pointer">
                <span className="font-semibold">Open Window on Boot</span>
                <input
                  type="checkbox"
                  disabled={savingBoot || desktopSnap.health.autostart_enabled === false}
                  checked={Boolean(desktopSnap.health.autostart_open_app)}
                  onChange={(e) => {
                    setSavingBoot(true);
                    void desktopBridge
                      .updateConfig({ autostart_open_app: e.target.checked })
                      .finally(() => setSavingBoot(false));
                  }}
                />
              </label>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mayra-card p-3 text-xs text-rose-400">
          {error}
        </div>
      )}

      {stats && (
        <>
          {/* 4 Hardware Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="mayra-card p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--m-muted)" }}>
                <span>CPU &amp; Load</span>
                <Cpu className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              </div>
              <div className="text-lg font-bold font-mono-tabular">
                {stats.cpuCores} Cores · {stats.loadAvg[0]}
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                {stats.cpuModel}
              </div>
            </div>

            <div className="mayra-card p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--m-muted)" }}>
                <span>Memory (RAM)</span>
                <span className="font-mono-tabular font-bold" style={{ color: "var(--m-accent)" }}>
                  {stats.memory.usedPct}%
                </span>
              </div>
              <div className="text-lg font-bold font-mono-tabular">
                {formatBytes(stats.memory.usedBytes)} / {formatBytes(stats.memory.totalBytes)}
              </div>
              <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${stats.memory.usedPct}%`,
                    background: "linear-gradient(90deg, var(--m-accent), var(--m-accent-2))",
                  }}
                />
              </div>
            </div>

            <div className="mayra-card p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--m-muted)" }}>
                <span>Storage ({stats.disk.mount})</span>
                <HardDrive className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              </div>
              <div className="text-lg font-bold font-mono-tabular">
                {stats.disk.usePct} used
              </div>
              <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                Avail: {(stats.disk.availKB / (1024 * 1024)).toFixed(1)} GB
              </div>
            </div>

            <div className="mayra-card p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--m-muted)" }}>
                <span>Host &amp; Display</span>
                <Network className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              </div>
              <div className="text-sm font-bold truncate">{stats.hostname}</div>
              <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                Up {formatUptime(stats.uptimeSec)} · GUI: {stats.capabilities.hasGuiDisplay ? "Active" : "Headless"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Running Processes */}
            <div className="mayra-card p-4 space-y-3">
              <h3 className="text-sm font-bold">Running Processes (Top CPU)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b mayra-divider text-left" style={{ color: "var(--m-muted)" }}>
                      <th className="py-1.5 pr-2">PID</th>
                      <th className="py-1.5 pr-2">Process</th>
                      <th className="py-1.5 pr-2 text-right">CPU%</th>
                      <th className="py-1.5 text-right">MEM%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.processes.map((p) => (
                      <tr key={`${p.pid}-${p.command}`} className="border-b mayra-divider">
                        <td className="py-1.5 pr-2 font-mono-tabular">{p.pid}</td>
                        <td className="py-1.5 pr-2 font-semibold truncate max-w-[160px]">{p.command}</td>
                        <td className="py-1.5 pr-2 text-right font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                          {p.cpu}%
                        </td>
                        <td className="py-1.5 text-right font-mono-tabular">{p.mem}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Network + Audio + Installed Linux Tools */}
            <div className="space-y-3">
              <div className="mayra-card p-4 space-y-2.5">
                <h3 className="text-sm font-bold">System Audio &amp; Media Controls</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void triggerAudioCommand("volume_up")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    Vol +10%
                  </button>
                  <button
                    type="button"
                    onClick={() => void triggerAudioCommand("volume_down")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Vol -10%
                  </button>
                  <button
                    type="button"
                    onClick={() => void triggerAudioCommand("mute")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    Mute
                  </button>
                  <button
                    type="button"
                    onClick={() => void triggerAudioCommand("unmute")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Unmute
                  </button>
                  <button
                    type="button"
                    onClick={() => void triggerAudioCommand("play")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Play/Pause
                  </button>
                  <button
                    type="button"
                    onClick={() => void triggerAudioCommand("next")}
                    className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Next Track
                  </button>
                </div>
                {mediaFeedback && (
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {mediaFeedback}
                  </div>
                )}
              </div>

              <div className="mayra-card p-4 space-y-2">
                <h3 className="text-sm font-bold">Network Interfaces &amp; Desktop Tools</h3>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-tabular">
                  {stats.interfaces.slice(0, 6).map((ni, idx) => (
                    <div key={idx} className="mayra-panel px-2.5 py-1.5 truncate">
                      {ni.name}: {ni.address}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                  {Object.entries(stats.capabilities.tools).map(([tool, avail]) => (
                    <span
                      key={tool}
                      className={`font-mono-tabular ${avail ? "text-emerald-400" : "opacity-55"}`}
                    >
                      {avail ? "✓" : "✕"} {tool}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Authorized Terminal Console */}
          <div className="mayra-card p-4 space-y-2.5">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Terminal className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Authorized Safe Terminal (Allowlisted Commands)</span>
            </h3>
            <form onSubmit={runSafeTerminal} className="flex gap-2">
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                placeholder="ls, pwd, uname -a, df -h, free -m, ps, python3 --version..."
                className="mayra-input flex-1 px-3 py-2 text-xs font-mono-tabular"
              />
              <button
                type="submit"
                className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run</span>
              </button>
            </form>
            {cmdOutput && (
              <pre className="mayra-panel p-3 text-[11px] font-mono-tabular overflow-x-auto max-h-40 whitespace-pre-wrap">
                {cmdOutput}
              </pre>
            )}
          </div>
        </>
      )}

      {/* Real Linux Desktop Tool Registry */}
      {toolRegistry && (
        <div className="mayra-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold flex flex-wrap items-center gap-2">
                <Shield className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <span>Linux Desktop Tool Registry (Server Host Check)</span>
                {desktopSnap.status === "connected" && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-400/50 bg-emerald-500/15 text-emerald-300">
                    Your Kali PC Helper IS Connected
                  </span>
                )}
              </h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Detected {toolRegistry.installedCount}/{toolRegistry.totalCount} utilities on the MAYRA backend server host (Desktop: {toolRegistry.desktopSession}). When hosted in the cloud, &quot;Missing&quot; here is normal — your real Kali PC tools run via local <code className="font-mono-tabular">mayra_desktop.py</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchToolRegistry()}
              className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rescan</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {toolRegistry.tools.map((t) => (
              <div key={t.id} className="mayra-panel p-2.5 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold truncate">{t.name}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                      t.available
                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                        : "border-amber-400/40 bg-amber-500/10 text-amber-200"
                    }`}
                  >
                    {t.available ? "Ready" : "Missing"}
                  </span>
                </div>
                <p className="text-[10px]" style={{ color: "var(--m-muted)" }}>{t.description}</p>
                {!t.available && (
                  <code className="block text-[10px] font-mono-tabular px-2 py-1 rounded bg-black/30 text-amber-200 truncate">
                    {t.installHint}
                  </code>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface LearningCenterViewProps {
  subjects: LearningSubject[];
  onUpdateSubjects: (next: LearningSubject[]) => void;
  onAskMayra: (prompt: string) => void;
}

const JAPANESE_FLASHCARDS = [
  { jp: "おはようございます", romaji: "Ohayou gozaimasu", en: "Good morning (polite)" },
  { jp: "ありがとうございます", romaji: "Arigatou gozaimasu", en: "Thank you very much" },
  { jp: "プログラミングを勉強しています", romaji: "Puroguramingu o benkyou shite imasu", en: "I am studying programming" },
  { jp: "わかりました", romaji: "Wakarimashita", en: "I understood" },
  { jp: "がんばってください", romaji: "Ganbatte kudasai", en: "Please do your best!" },
];

export const LearningCenterView: React.FC<LearningCenterViewProps> = ({
  subjects,
  onUpdateSubjects,
  onAskMayra,
}) => {
  const [selectedId, setSelectedId] = useState<LearningSubject["id"]>("cybersecurity");
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [cardIdx, setCardIdx] = useState(0);
  const [showMeaning, setShowMeaning] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const activeSubject = subjects.find((s) => s.id === selectedId) || subjects[0];
  const currentCard = JAPANESE_FLASHCARDS[cardIdx % JAPANESE_FLASHCARDS.length];

  const subjectPct = (s: LearningSubject) => {
    if (!s.topics.length) return 0;
    const done = s.topics.filter((t) => t.done).length;
    return Math.round((done / s.topics.length) * 100);
  };

  const toggleTopic = (topicId: string) => {
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? {
              ...s,
              topics: s.topics.map((t) => (t.id === topicId ? { ...t, done: !t.done } : t)),
            }
          : s
      )
    );
  };

  const addTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? {
              ...s,
              topics: [
                ...s.topics,
                { id: `top-${Date.now()}`, title: newTopicTitle.trim(), done: false },
              ],
            }
          : s
      )
    );
    setNewTopicTitle("");
  };

  const logHours = (delta: number) => {
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? { ...s, hoursLogged: Math.max(0, Number((s.hoursLogged + delta).toFixed(1))) }
          : s
      )
    );
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <GraduationCap className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>06. Learning Center — Cybersecurity, Python, Japanese &amp; B.Com</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Track topics mastered, study hours logged, Japanese flashcards, and launch AI tutoring sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="mayra-card px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <FileJson className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
          <span>Import / Export JSON</span>
        </button>
      </div>
      <JsonImportExportModal
        open={importOpen}
        target="learning"
        onClose={() => setImportOpen(false)}
        learningSubjects={subjects}
        onCommitLearning={onUpdateSubjects}
      />

      {/* 4 Track Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {subjects.map((s) => {
          const pct = subjectPct(s);
          const active = s.id === activeSubject.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              className="mayra-card p-4 text-left cursor-pointer space-y-2 border transition-all"
              style={{
                borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                backgroundColor: active ? "var(--m-accent-soft)" : undefined,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{s.name}</span>
                <span className="font-mono-tabular text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                  {pct}%
                </span>
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                {s.currentModule}
              </div>
              <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${pct}%`,
                    background: "linear-gradient(90deg, var(--m-accent), var(--m-accent-2))",
                  }}
                />
              </div>
              <div className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                {s.hoursLogged}h / {s.targetHours}h logged
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Subject Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 mayra-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                {activeSubject.id === "cybersecurity" ? (
                  <Shield className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                ) : (
                  <BookOpen className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                )}
                <span>{activeSubject.name} · Topics &amp; Syllabus</span>
              </h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Active Module: {activeSubject.currentModule}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskMayra(
                  `Act as my personal ${activeSubject.name} tutor. Quiz me with 3 practical questions on "${activeSubject.currentModule}" and give clear explanations.`
                )
              }
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Practice with MAYRA</span>
            </button>
          </div>

          <form onSubmit={addTopic} className="flex gap-2">
            <input
              type="text"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder={`Add new ${activeSubject.name} topic...`}
              className="mayra-input flex-1 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {activeSubject.topics.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleTopic(t.id)}
                className="w-full mayra-panel px-3 py-2 flex items-center gap-2.5 text-left text-xs cursor-pointer"
              >
                {t.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 shrink-0" style={{ color: "var(--m-muted)" }} />
                )}
                <span className={t.done ? "line-through opacity-70" : "font-medium"}>{t.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Hours Log + Japanese Flashcards / Study Notes */}
        <div className="space-y-3">
          <div className="mayra-card p-4 space-y-3">
            <h3 className="text-sm font-bold">Study Time Tracker</h3>
            <div className="flex items-center justify-between">
              <span className="text-xl font-extrabold font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                {activeSubject.hoursLogged} hrs
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => logHours(0.5)}
                  className="mayra-accent-btn px-2.5 py-1 text-xs font-bold cursor-pointer"
                >
                  +0.5h
                </button>
                <button
                  type="button"
                  onClick={() => logHours(1)}
                  className="mayra-panel px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  +1h
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={activeSubject.notes}
              onChange={(e) =>
                onUpdateSubjects(
                  subjects.map((s) =>
                    s.id === activeSubject.id ? { ...s, notes: e.target.value } : s
                  )
                )
              }
              placeholder="Revision notes..."
              className="mayra-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div className="mayra-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Japanese Flashcard Drill</h3>
              <button
                type="button"
                onClick={() => {
                  setCardIdx((i) => i + 1);
                  setShowMeaning(false);
                }}
                className="text-[11px] font-semibold cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                Next Card
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowMeaning((m) => !m)}
              className="w-full mayra-panel p-4 text-center space-y-1 cursor-pointer"
            >
              <div className="text-base font-bold">{currentCard.jp}</div>
              <div className="text-xs font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                {currentCard.romaji}
              </div>
              <div className="text-[11px] pt-1" style={{ color: "var(--m-muted)" }}>
                {showMeaning ? currentCard.en : "Click to reveal English meaning"}
              </div>
            </button>
          </div>
        </div>
      </div>

      <LinuxTutorPanel onAskMayra={onAskMayra} />
    </div>
  );
};
