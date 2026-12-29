import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  AudioLines,
  Blocks,
  Bot,
  Brain,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  CloudSun,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HardDrive,
  History,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  OctagonX,
  Play,
  Plug,
  Plus,
  Power,
  Presentation,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Undo2,
  Upload,
  Users,
  Video,
  X,
} from "lucide-react";
import { PageId } from "../../types/mayra";
import { desktopBridge, useDesktopBridgeStatus } from "../../lib/desktopBridge";
import { disconnectAllGoogleServices, useWorkspaceAuth } from "../../lib/workspaceAuth";
import {
  SAMPLE_CUSTOM_CONVERTER_JSON,
  SAMPLE_CUSTOM_WEATHER_JSON,
  validateCustomPluginJson,
} from "../../plugins/customLoader";
import {
  connectPlugin,
  disconnectPlugin,
  getAllPlugins,
  getPluginStatus,
} from "../../plugins/registry";
import {
  addOrUpdateCustomPlugin,
  clearPluginActivity,
  disableAllPlugins,
  exportPluginSettingsJson,
  getPluginSettings,
  getToolPermission,
  hasToolFirstConfirmation,
  importPluginSettingsJson,
  isPluginEnabled,
  markPluginActivityUndone,
  removeCustomPlugin,
  resetPluginSettings,
  setPluginEnabled,
  setToolPermission,
  updatePluginSetting,
  usePluginStore,
} from "../../plugins/store";
import {
  PluginCategory,
  PluginManifest,
  PluginRiskTier,
  PluginSettingField,
  PluginStatus,
  ToolPermissionMode,
} from "../../plugins/types";

interface PluginsPageProps {
  onNavigate: (page: PageId) => void;
  onRunScopedPluginPrompt: (pluginId: string, prompt: string) => Promise<string>;
  onAskMayraInChat: (promptWithMention: string) => void;
}

type CategoryFilter = "All" | PluginCategory;
type DrawerTab = "overview" | "use" | "settings" | "activity";

const CATEGORIES: CategoryFilter[] = [
  "All",
  "Google",
  "Desktop",
  "Productivity",
  "Learning",
  "Custom",
];

function PluginIcon({ iconKey, className = "w-5 h-5" }: { iconKey: string; className?: string }) {
  const map: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
    Mail,
    Calendar,
    HardDrive,
    CheckSquare,
    Terminal,
    CloudSun,
    Calculator,
    Puzzle,
    Sparkles,
    Plug,
    docs: FileText,
    FileText,
    sheets: FileSpreadsheet,
    FileSpreadsheet,
    slides: Presentation,
    Presentation,
    contacts: Users,
    Users,
    meet: Video,
    Video,
    forms: ClipboardList,
    ClipboardList,
    classroom: GraduationCap,
    GraduationCap,
    chat: MessageSquare,
    MessageSquare,
    cloudsql: Database,
    Database,
    map: MapPin,
    MapPin,
    voice: AudioLines,
    AudioLines,
    memory: Brain,
    Brain,
    weather: CloudSun,
    converter: Calculator,
  };
  const Comp = map[iconKey] || Puzzle;
  return <Comp className={className} style={{ color: "var(--m-accent)" }} />;
}

function StatusBadge({ status }: { status: PluginStatus }) {
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        Connected
      </span>
    );
  }
  if (status === "disabled") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-zinc-400 border border-white/15">
        <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
        Disabled
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
        <AlertTriangle className="w-2.5 h-2.5" />
        Error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
      Not connected
    </span>
  );
}

function RiskTierBadge({ tier }: { tier: PluginRiskTier }) {
  if (tier === "read") {
    return (
      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
        Read
      </span>
    );
  }
  if (tier === "reversible") {
    return (
      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/25">
        Reversible
      </span>
    );
  }
  return (
    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">
      Confirm-required
    </span>
  );
}

export const PluginsPage: React.FC<PluginsPageProps> = ({
  onNavigate,
  onRunScopedPluginPrompt,
  onAskMayraInChat,
}) => {
  const pluginState = usePluginStore();
  const desktopSnap = useDesktopBridgeStatus();
  const wsAuth = useWorkspaceAuth();

  // Re-evaluate plugin list whenever store or workspace/desktop state updates
  const plugins = useMemo(() => {
    void pluginState;
    void desktopSnap;
    void wsAuth;
    return getAllPlugins();
  }, [pluginState, desktopSnap, wsAuth]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("All");
  const [drawerPluginId, setDrawerPluginId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("overview");
  const [busyPluginId, setBusyPluginId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [permissionsOverviewOpen, setPermissionsOverviewOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customJsonInput, setCustomJsonInput] = useState(() =>
    JSON.stringify(SAMPLE_CUSTOM_WEATHER_JSON, null, 2)
  );
  const [customJsonError, setCustomJsonError] = useState<string | null>(null);
  const customFileRef = useRef<HTMLInputElement | null>(null);

  // Mini AI command inside Drawer -> Use tab
  const [miniPrompt, setMiniPrompt] = useState("");
  const [miniBusy, setMiniBusy] = useState(false);
  const [miniOutput, setMiniOutput] = useState<string | null>(null);
  const [miniError, setMiniError] = useState<string | null>(null);

  // Settings Import/Export inside Drawer -> Settings tab
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [listDraftMap, setListDraftMap] = useState<Record<string, string>>({});
  const [undoBusyId, setUndoBusyId] = useState<string | null>(null);

  const filteredPlugins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plugins.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.tools.some((t) => t.name.toLowerCase().includes(q))
      );
    });
  }, [plugins, search, category]);

  const activeDrawerPlugin = useMemo(
    () => plugins.find((p) => p.id === drawerPluginId) || null,
    [plugins, drawerPluginId]
  );

  const enabledCount = useMemo(
    () => plugins.filter((p) => isPluginEnabled(p.id, p.defaultEnabled ?? true)).length,
    [plugins, pluginState]
  );

  const connectedCount = useMemo(
    () => plugins.filter((p) => getPluginStatus(p).status === "connected").length,
    [plugins, pluginState, desktopSnap, wsAuth]
  );

  const openDrawer = (pluginId: string, tab: DrawerTab) => {
    setDrawerPluginId(pluginId);
    setDrawerTab(tab);
    setMiniOutput(null);
    setMiniError(null);
    setImportError(null);
  };

  const handleConnect = async (plugin: PluginManifest) => {
    setBusyPluginId(plugin.id);
    setBannerMsg(null);
    try {
      const res = await connectPlugin(plugin);
      if (!res.ok) {
        setBannerMsg({ kind: "err", text: res.error || `Could not connect ${plugin.name}` });
      } else {
        setBannerMsg({ kind: "ok", text: `${plugin.name} connected & enabled.` });
      }
    } finally {
      setBusyPluginId(null);
    }
  };

  const handleDisconnect = (plugin: PluginManifest) => {
    disconnectPlugin(plugin);
    setBannerMsg({ kind: "ok", text: `Disconnected ${plugin.name}.` });
  };

  const handleDisableAllPlugins = () => {
    disableAllPlugins(plugins.map((p) => p.id));
    setBannerMsg({
      kind: "ok",
      text: "All plugins disabled. No plugin tools are exposed to AI chat until re-enabled.",
    });
  };

  const handleEmergencyStopAll = () => {
    disconnectAllGoogleServices();
    desktopBridge.emergencyStop();
    setBannerMsg({
      kind: "err",
      text: "Emergency Stop activated: Google tokens cleared & Desktop Helper paused.",
    });
  };

  const handleResumeEmergency = async () => {
    await desktopBridge.resume();
    setBannerMsg({
      kind: "ok",
      text: "Emergency Stop cleared. Reconnect any Google service if needed.",
    });
  };

  const handleRunMiniCommand = async (plugin: PluginManifest, promptOverride?: string) => {
    const promptToRun = (promptOverride ?? miniPrompt).trim();
    if (!promptToRun) return;
    setMiniBusy(true);
    setMiniError(null);
    try {
      const reply = await onRunScopedPluginPrompt(plugin.id, promptToRun);
      setMiniOutput(reply);
    } catch (err) {
      setMiniError(err instanceof Error ? err.message : "Failed to run plugin command.");
    } finally {
      setMiniBusy(false);
    }
  };

  const handleInstallCustomPlugin = () => {
    const res = validateCustomPluginJson(customJsonInput);
    if (!res.ok) {
      setCustomJsonError(res.error);
      return;
    }
    addOrUpdateCustomPlugin(res.spec);
    setCustomJsonError(null);
    setCustomModalOpen(false);
    setBannerMsg({
      kind: "ok",
      text: `Custom plugin "${res.spec.name}" (@${res.spec.id}) loaded in isolated sandbox.`,
    });
  };

  const renderSettingField = (plugin: PluginManifest, field: PluginSettingField) => {
    const currentSettings = getPluginSettings(plugin);
    const val = currentSettings[field.key];

    if (field.type === "toggle") {
      const checked = Boolean(val);
      return (
        <div
          key={field.key}
          className="mayra-panel p-3 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold">{field.label}</div>
            {field.description && (
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {field.description}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => updatePluginSetting(plugin.id, field.key, !checked)}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
              checked ? "bg-emerald-500" : "bg-zinc-600"
            }`}
            aria-label={field.label}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                checked ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      );
    }

    if (field.type === "select") {
      return (
        <div key={field.key} className="mayra-panel p-3 space-y-1.5">
          <label className="text-xs font-semibold block">{field.label}</label>
          {field.description && (
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {field.description}
            </div>
          )}
          <select
            value={String(val ?? field.defaultValue)}
            onChange={(e) => updatePluginSetting(plugin.id, field.key, e.target.value)}
            className="mayra-input w-full px-3 py-1.5 text-xs"
          >
            {(field.options || []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.type === "number") {
      const numVal = Number(val ?? field.defaultValue);
      return (
        <div key={field.key} className="mayra-panel p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold">{field.label}</label>
            {(field.min !== undefined || field.max !== undefined) && (
              <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                Range: {field.min ?? 0} – {field.max ?? "∞"}
              </span>
            )}
          </div>
          {field.description && (
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {field.description}
            </div>
          )}
          <input
            type="number"
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={Number.isFinite(numVal) ? numVal : 0}
            onChange={(e) => {
              let parsed = Number(e.target.value);
              if (!Number.isFinite(parsed)) parsed = Number(field.defaultValue);
              if (field.min !== undefined) parsed = Math.max(field.min, parsed);
              if (field.max !== undefined) parsed = Math.min(field.max, parsed);
              updatePluginSetting(plugin.id, field.key, parsed);
            }}
            className="mayra-input w-full px-3 py-1.5 text-xs"
          />
        </div>
      );
    }

    if (field.type === "list") {
      const items = Array.isArray(val) ? val.map(String) : [];
      const draftKey = `${plugin.id}:${field.key}`;
      const draft = listDraftMap[draftKey] ?? "";
      return (
        <div key={field.key} className="mayra-panel p-3 space-y-2">
          <label className="text-xs font-semibold block">{field.label}</label>
          {field.description && (
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {field.description}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {items.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium mayra-card"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() =>
                    updatePluginSetting(
                      plugin.id,
                      field.key,
                      items.filter((_, i) => i !== idx)
                    )
                  }
                  className="opacity-70 hover:text-rose-400 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={draft}
              onChange={(e) =>
                setListDraftMap((prev) => ({ ...prev, [draftKey]: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" && draft.trim()) {
                  e.preventDefault();
                  updatePluginSetting(plugin.id, field.key, [...items, draft.trim()]);
                  setListDraftMap((prev) => ({ ...prev, [draftKey]: "" }));
                }
              }}
              placeholder={field.placeholder || "Add item and press Enter..."}
              className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!draft.trim()) return;
                updatePluginSetting(plugin.id, field.key, [...items, draft.trim()]);
                setListDraftMap((prev) => ({ ...prev, [draftKey]: "" }));
              }}
              className="mayra-accent-btn px-2.5 py-1 text-xs font-bold cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>
      );
    }

    // text
    const strVal = String(val ?? "");
    const useTextarea = strVal.includes("\n") || field.key.toLowerCase().includes("signature");
    return (
      <div key={field.key} className="mayra-panel p-3 space-y-1.5">
        <label className="text-xs font-semibold block">{field.label}</label>
        {field.description && (
          <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            {field.description}
          </div>
        )}
        {useTextarea ? (
          <textarea
            rows={3}
            value={strVal}
            onChange={(e) => updatePluginSetting(plugin.id, field.key, e.target.value)}
            placeholder={field.placeholder}
            className="mayra-input w-full px-3 py-1.5 text-xs"
          />
        ) : (
          <input
            type="text"
            value={strVal}
            onChange={(e) => updatePluginSetting(plugin.id, field.key, e.target.value)}
            placeholder={field.placeholder}
            className="mayra-input w-full px-3 py-1.5 text-xs"
          />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      {/* Header & Global Safety Bar */}
      <div className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Plug className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
              <span>Plugins &amp; Tool Hub</span>
            </h2>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Manage, customize, grant per-tool permissions, and run every integration from one unified hub. ({enabledCount}/{plugins.length} enabled · {connectedCount} connected)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("integrations")}
              className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              title="Open Google Workspace Hub & Trusted Contacts"
            >
              <Blocks className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Workspace Hub</span>
            </button>

            <button
              type="button"
              onClick={() => setPermissionsOverviewOpen(true)}
              className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Permissions Overview</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCustomJsonError(null);
                setCustomModalOpen(true);
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Load Custom Plugin</span>
            </button>

            <button
              type="button"
              onClick={handleDisableAllPlugins}
              className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 text-amber-300 cursor-pointer"
              title="Turn OFF every plugin so zero plugin tools are sent to the model"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Disable All</span>
            </button>

            {desktopSnap.emergencyStopped ? (
              <button
                type="button"
                onClick={() => void handleResumeEmergency()}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume All</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEmergencyStopAll}
                className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <OctagonX className="w-3.5 h-3.5" />
                <span>Emergency Stop</span>
              </button>
            )}
          </div>
        </div>

        {/* Search + Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="mayra-input flex-1 min-w-[220px] max-w-sm px-3 py-1.5 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-muted)" }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plugins or tools (e.g. gmail, @calendar, screenshot)..."
              className="bg-transparent text-xs w-full focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 text-xs font-semibold cursor-pointer rounded-lg border transition-colors ${
                  category === cat ? "mayra-accent-btn" : "mayra-panel"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {bannerMsg && (
        <div
          className={`mayra-card px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 border ${
            bannerMsg.kind === "err"
              ? "border-rose-500/40 text-rose-300"
              : "border-emerald-500/40 text-emerald-300"
          }`}
        >
          <span>{bannerMsg.text}</span>
          <button type="button" onClick={() => setBannerMsg(null)} className="cursor-pointer opacity-75 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Plugin Cards Grid */}
      {filteredPlugins.length === 0 ? (
        <div className="mayra-card p-8 text-center text-xs space-y-2" style={{ color: "var(--m-muted)" }}>
          <Puzzle className="w-7 h-7 mx-auto opacity-60" />
          <div>No plugins matched your filter. Try switching category or click "Load Custom Plugin".</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredPlugins.map((plugin) => {
            const enabled = isPluginEnabled(plugin.id, plugin.defaultEnabled ?? true);
            const { status, reason } = getPluginStatus(plugin);
            const busy = busyPluginId === plugin.id;

            return (
              <div
                key={plugin.id}
                className={`mayra-card p-4 flex flex-col justify-between gap-3 transition-opacity ${
                  enabled ? "opacity-100" : "opacity-75"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: "var(--m-accent-soft)",
                          borderColor: "var(--m-border)",
                        }}
                      >
                        <PluginIcon iconKey={plugin.iconKey} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-bold truncate">{plugin.name}</h3>
                          <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                            v{plugin.version}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "var(--m-muted)" }}>
                          <span>{plugin.category}</span>
                          <span>·</span>
                          <span className="font-mono-tabular">@{plugin.id}</span>
                          <span>·</span>
                          <span>{plugin.tools.length} tool{plugin.tools.length === 1 ? "" : "s"}</span>
                        </div>
                      </div>
                    </div>

                    {/* ON / OFF Toggle */}
                    <button
                      type="button"
                      onClick={() => setPluginEnabled(plugin.id, !enabled)}
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        enabled ? "bg-emerald-500" : "bg-zinc-600"
                      }`}
                      title={enabled ? "Disable plugin" : "Enable plugin"}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          enabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>
                    {plugin.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={status} />
                    {reason && status !== "connected" && (
                      <span className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                        {reason}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Actions: Open, Settings, Connect / Disconnect */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
                  <button
                    type="button"
                    onClick={() => {
                      if (plugin.pageId) {
                        onNavigate(plugin.pageId);
                      } else {
                        openDrawer(plugin.id, "use");
                      }
                    }}
                    className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                    <span>Open</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openDrawer(plugin.id, "settings")}
                    className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Settings className="w-3 h-3" />
                    <span>Settings</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openDrawer(plugin.id, "use")}
                    className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    title="View plugin drawer & run scoped AI commands"
                  >
                    <Sparkles className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                    <span>Use</span>
                  </button>

                  {status === "connected" && (plugin.googleServiceId || plugin.id === "desktop") ? (
                    <button
                      type="button"
                      onClick={() => handleDisconnect(plugin)}
                      className="ml-auto px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-bold cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : plugin.googleServiceId || plugin.id === "desktop" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleConnect(plugin)}
                      className="ml-auto mayra-accent-btn px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {busy && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Connect</span>
                    </button>
                  ) : !plugin.isBuiltin ? (
                    <button
                      type="button"
                      onClick={() => {
                        removeCustomPlugin(plugin.id);
                        if (drawerPluginId === plugin.id) setDrawerPluginId(null);
                      }}
                      className="ml-auto p-1.5 text-rose-400 hover:opacity-80 cursor-pointer"
                      title="Remove custom plugin"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== PLUGIN DETAIL DRAWER ==================== */}
      {activeDrawerPlugin && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-2xl h-full mayra-panel border-l flex flex-col overflow-hidden" style={{ borderColor: "var(--m-border)" }}>
            {/* Drawer Header */}
            <div className="p-4 border-b flex items-center justify-between gap-3 shrink-0" style={{ borderColor: "var(--m-border)" }}>
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: "var(--m-accent-soft)" }}
                >
                  <PluginIcon iconKey={activeDrawerPlugin.iconKey} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold truncate">{activeDrawerPlugin.name}</h3>
                    <StatusBadge status={getPluginStatus(activeDrawerPlugin).status} />
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    @{activeDrawerPlugin.id} · v{activeDrawerPlugin.version} · {activeDrawerPlugin.category}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeDrawerPlugin.pageId && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerPluginId(null);
                      onNavigate(activeDrawerPlugin.pageId!);
                    }}
                    className="mayra-card px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Dedicated Page</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerPluginId(null)}
                  className="p-1.5 mayra-card cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 4 Drawer Tabs */}
            <div className="px-4 py-2 border-b flex flex-wrap gap-1.5 shrink-0" style={{ borderColor: "var(--m-border)" }}>
              {(
                [
                  { id: "overview", label: "Overview", icon: ShieldCheck },
                  { id: "use", label: "Use & Quick AI", icon: Sparkles },
                  { id: "settings", label: "Settings & Permissions", icon: Sliders },
                  { id: "activity", label: "Activity Log", icon: History },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDrawerTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      drawerTab === t.id ? "mayra-accent-btn" : "mayra-card"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {drawerTab === "overview" && (
                <>
                  <div className="mayra-card p-3.5 space-y-2 text-xs">
                    <div className="font-bold">What this plugin does</div>
                    <p style={{ color: "var(--m-muted)" }}>{activeDrawerPlugin.description}</p>
                    <div className="pt-1 font-bold">Permissions &amp; Data Sent to AI Model</div>
                    <ul className="space-y-1 text-[11px]" style={{ color: "var(--m-muted)" }}>
                      <li>• <strong>Reads:</strong> {activeDrawerPlugin.dataDisclosure.reads}</li>
                      <li>• <strong>Writes:</strong> {activeDrawerPlugin.dataDisclosure.writes}</li>
                      <li>• <strong>Sent to AI:</strong> {activeDrawerPlugin.dataDisclosure.sentToModel}</li>
                    </ul>
                  </div>

                  {activeDrawerPlugin.requiredScopes.length > 0 && (
                    <div className="mayra-card p-3.5 space-y-2 text-xs">
                      <div className="font-bold">Required OAuth / Bridge Scopes</div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeDrawerPlugin.requiredScopes.map((sc) => (
                          <code
                            key={sc}
                            className="px-2 py-0.5 rounded mayra-panel text-[10px] font-mono-tabular break-all"
                          >
                            {sc}
                          </code>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mayra-card p-3.5 space-y-2">
                    <div className="text-xs font-bold">
                      Registered Tools ({activeDrawerPlugin.tools.length})
                    </div>
                    <div className="space-y-2">
                      {activeDrawerPlugin.tools.map((tool) => (
                        <div key={tool.name} className="mayra-panel p-2.5 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <code className="font-bold font-mono-tabular text-[11px]" style={{ color: "var(--m-accent)" }}>
                              {tool.name}
                            </code>
                            <RiskTierBadge tier={tool.riskTier} />
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                            {tool.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {drawerTab === "use" && (
                <>
                  {!isPluginEnabled(activeDrawerPlugin.id, activeDrawerPlugin.defaultEnabled ?? true) && (
                    <div className="mayra-card p-3 border border-amber-500/40 text-xs text-amber-300 flex items-center justify-between gap-2">
                      <span>This plugin is currently OFF. Enable it first to run its tools.</span>
                      <button
                        type="button"
                        onClick={() => setPluginEnabled(activeDrawerPlugin.id, true)}
                        className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Enable Now
                      </button>
                    </div>
                  )}

                  {activeDrawerPlugin.quickActions.length > 0 && (
                    <div className="mayra-card p-3.5 space-y-2">
                      <div className="text-xs font-bold">Quick Actions</div>
                      <div className="flex flex-wrap gap-2">
                        {activeDrawerPlugin.quickActions.map((qa) => (
                          <button
                            key={qa.id}
                            type="button"
                            disabled={miniBusy}
                            onClick={() => {
                              setMiniPrompt(qa.prompt.replace(new RegExp(`^@${activeDrawerPlugin.id}\\s*`, "i"), ""));
                              void handleRunMiniCommand(activeDrawerPlugin, qa.prompt);
                            }}
                            className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                          >
                            <Play className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                            <span>{qa.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mayra-card p-3.5 space-y-2.5">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Bot className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                      <span>Tell {activeDrawerPlugin.name} what to do</span>
                    </div>
                    <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Runs scoped strictly to <code>@{activeDrawerPlugin.id}</code> (the AI model can ONLY invoke tools from this plugin).
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleRunMiniCommand(activeDrawerPlugin);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={miniPrompt}
                        onChange={(e) => setMiniPrompt(e.target.value)}
                        placeholder={`e.g. Tell ${activeDrawerPlugin.name} what to check or run...`}
                        className="mayra-input flex-1 px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={miniBusy || !miniPrompt.trim()}
                        className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {miniBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Run</span>
                      </button>
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        const cmd = miniPrompt.trim()
                          ? `@${activeDrawerPlugin.id} ${miniPrompt.trim()}`
                          : `@${activeDrawerPlugin.id} `;
                        setDrawerPluginId(null);
                        onAskMayraInChat(cmd);
                      }}
                      className="text-[11px] underline cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      Continue in main Active Chat with @{activeDrawerPlugin.id}
                    </button>

                    {miniError && (
                      <div className="mayra-panel p-2.5 text-xs text-rose-400 border border-rose-500/35">
                        {miniError}
                      </div>
                    )}
                    {miniOutput && (
                      <div className="mayra-panel p-3 text-xs whitespace-pre-wrap leading-relaxed border" style={{ borderColor: "var(--m-accent)" }}>
                        {miniOutput}
                      </div>
                    )}
                  </div>
                </>
              )}

              {drawerTab === "settings" && (
                <>
                  {/* Auto-Generated Settings Form */}
                  <div className="mayra-card p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold">Plugin Settings</div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {activeDrawerPlugin.id === "desktop" && (
                          <button
                            type="button"
                            onClick={async () => {
                              const s = getPluginSettings(activeDrawerPlugin);
                              if (typeof s.helperUrl === "string" && s.helperUrl.trim()) {
                                desktopBridge.saveConfig({ baseUrl: s.helperUrl.trim() });
                              }
                              const res = await desktopBridge.updateConfig({
                                clap_enabled: Boolean(s.clapTriggerEnabled ?? true),
                                wake_word_enabled: Boolean(s.wakeWordEnabled ?? true),
                              });
                              setBannerMsg(
                                res.ok
                                  ? { kind: "ok", text: "Synced Desktop Helper config on 127.0.0.1:8765." }
                                  : { kind: "err", text: res.error || "Desktop helper offline during config sync." }
                              );
                            }}
                            className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Sync to Helper</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const json = exportPluginSettingsJson(activeDrawerPlugin);
                            const blob = new Blob([json], { type: "application/json" });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `mayra-plugin-${activeDrawerPlugin.id}.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Export JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setImportJsonText("");
                            setImportError(null);
                            setImportModalOpen((v) => !v);
                          }}
                          className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Import JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => resetPluginSettings(activeDrawerPlugin)}
                          className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 text-amber-300 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Defaults</span>
                        </button>
                      </div>
                    </div>

                    {importModalOpen && (
                      <div className="mayra-panel p-3 space-y-2 border" style={{ borderColor: "var(--m-accent)" }}>
                        <div className="text-[11px] font-bold">
                          Import Settings JSON for {activeDrawerPlugin.name} (secrets &amp; tokens are automatically ignored)
                        </div>
                        <textarea
                          rows={4}
                          value={importJsonText}
                          onChange={(e) => setImportJsonText(e.target.value)}
                          placeholder='Paste JSON exported from "Export JSON"...'
                          className="mayra-input w-full px-2.5 py-1.5 text-[11px] font-mono-tabular"
                        />
                        {importError && <div className="text-[11px] text-rose-400">{importError}</div>}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const res = importPluginSettingsJson(activeDrawerPlugin, importJsonText);
                              if (!res.ok) {
                                setImportError(res.error);
                                return;
                              }
                              setImportModalOpen(false);
                              setImportError(null);
                            }}
                            className="mayra-accent-btn px-3 py-1 text-[11px] font-bold cursor-pointer"
                          >
                            Apply Imported Settings
                          </button>
                          <button
                            type="button"
                            onClick={() => setImportModalOpen(false)}
                            className="mayra-card px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {activeDrawerPlugin.settingsSchema.length === 0 ? (
                      <div className="text-xs py-2" style={{ color: "var(--m-muted)" }}>
                        This plugin has no configurable fields beyond per-tool permissions below.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {activeDrawerPlugin.settingsSchema.map((f) =>
                          renderSettingField(activeDrawerPlugin, f)
                        )}
                      </div>
                    )}
                  </div>

                  {/* Per-Tool Permissions Matrix */}
                  <div className="mayra-card p-3.5 space-y-2.5">
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                        <span>Per-Tool Permissions</span>
                      </div>
                      <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Control whether MAYRA can run each tool automatically, ask first, or block it completely. High-risk (Confirm-required) tools always prompt once on first run even if set to Always allow.
                      </p>
                    </div>

                    <div className="space-y-2">
                      {activeDrawerPlugin.tools.map((tool) => {
                        const mode = getToolPermission(
                          activeDrawerPlugin.id,
                          tool.name,
                          tool.riskTier
                        );
                        const unlocked = hasToolFirstConfirmation(activeDrawerPlugin.id, tool.name);

                        return (
                          <div
                            key={tool.name}
                            className="mayra-panel p-2.5 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <code className="text-[11px] font-bold font-mono-tabular">
                                  {tool.name}
                                </code>
                                <RiskTierBadge tier={tool.riskTier} />
                                {tool.riskTier === "confirm-required" &&
                                  mode === "always_allow" &&
                                  !unlocked && (
                                    <span className="text-[10px] text-amber-300">
                                      Needs 1st confirm
                                    </span>
                                  )}
                              </div>
                            </div>

                            <select
                              value={mode}
                              onChange={(e) =>
                                setToolPermission(
                                  activeDrawerPlugin.id,
                                  tool.name,
                                  e.target.value as ToolPermissionMode
                                )
                              }
                              className="mayra-input px-2.5 py-1 text-[11px] font-semibold"
                            >
                              <option value="always_allow">Always allow</option>
                              <option value="ask">Ask every time</option>
                              <option value="disabled">Disabled</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {drawerTab === "activity" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Activity className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                      <span>Plugin Execution Activity</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => clearPluginActivity(activeDrawerPlugin.id)}
                      className="mayra-card px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      Clear Log
                    </button>
                  </div>

                  {(() => {
                    const logs = pluginState.activityLogs.filter(
                      (a) => a.pluginId === activeDrawerPlugin.id
                    );
                    if (logs.length === 0) {
                      return (
                        <div className="mayra-card p-6 text-center text-xs" style={{ color: "var(--m-muted)" }}>
                          No recorded executions for {activeDrawerPlugin.name} yet.
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-2">
                        {logs.map((entry) => (
                          <div key={entry.id} className="mayra-card p-3 space-y-1 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <code className="text-[11px] font-bold font-mono-tabular truncate" style={{ color: "var(--m-accent)" }}>
                                  {entry.toolName}
                                </code>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    entry.status === "ok"
                                      ? "bg-emerald-500/15 text-emerald-300"
                                      : entry.status === "undone"
                                        ? "bg-sky-500/15 text-sky-300"
                                        : entry.status === "denied"
                                          ? "bg-amber-500/15 text-amber-300"
                                          : "bg-rose-500/15 text-rose-300"
                                  }`}
                                >
                                  {entry.status}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {entry.undoAuditId && entry.status === "ok" && (
                                  <button
                                    type="button"
                                    disabled={undoBusyId === entry.id}
                                    onClick={async () => {
                                      setUndoBusyId(entry.id);
                                      const res = await desktopBridge.undoAgentAuditEntry(
                                        entry.undoAuditId!
                                      );
                                      if (res.ok) markPluginActivityUndone(entry.id);
                                      setUndoBusyId(null);
                                    }}
                                    className="mayra-panel px-2 py-0.5 text-[10px] font-bold flex items-center gap-1 text-sky-300 cursor-pointer"
                                  >
                                    <Undo2 className="w-3 h-3" />
                                    <span>Undo</span>
                                  </button>
                                )}
                                <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                                  {new Date(entry.timestamp).toLocaleTimeString()}
                                </span>
                              </div>
                            </div>
                            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                              {entry.summary}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PERMISSIONS OVERVIEW MODAL ==================== */}
      {permissionsOverviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="mayra-panel w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between gap-2" style={{ borderColor: "var(--m-border)" }}>
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
                <div>
                  <h3 className="text-sm font-extrabold">Plugin Permissions &amp; AI Data Disclosure</h3>
                  <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Exact summary of what each plugin can read, write, and send into the AI context window.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPermissionsOverviewOpen(false)}
                className="p-1.5 mayra-card cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {plugins.map((p) => {
                const enabled = isPluginEnabled(p.id, p.defaultEnabled ?? true);
                return (
                  <div key={p.id} className="mayra-card p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold">
                        <PluginIcon iconKey={p.iconKey} className="w-4 h-4" />
                        <span>{p.name}</span>
                        <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                          (@{p.id})
                        </span>
                      </div>
                      <StatusBadge status={getPluginStatus(p).status} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <div className="mayra-panel p-2">
                        <div className="font-bold text-emerald-300">Can Read</div>
                        <div style={{ color: "var(--m-muted)" }}>{p.dataDisclosure.reads}</div>
                      </div>
                      <div className="mayra-panel p-2">
                        <div className="font-bold text-amber-300">Can Modify</div>
                        <div style={{ color: "var(--m-muted)" }}>{p.dataDisclosure.writes}</div>
                      </div>
                      <div className="mayra-panel p-2">
                        <div className="font-bold text-sky-300">Sent to AI Model</div>
                        <div style={{ color: "var(--m-muted)" }}>
                          {enabled ? p.dataDisclosure.sentToModel : "Nothing (plugin is disabled)"}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CUSTOM PLUGIN LOADER MODAL ==================== */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="mayra-panel w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between gap-2" style={{ borderColor: "var(--m-border)" }}>
              <div className="flex items-center gap-2">
                <Puzzle className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
                <div>
                  <h3 className="text-sm font-extrabold">Load Custom JSON Plugin (Sandboxed)</h3>
                  <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Runs in an isolated sandbox with zero access to OAuth/Desktop tokens. Network calls require explicit domain allowlist approval.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="p-1.5 mayra-card cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCustomJsonError(null);
                    setCustomJsonInput(JSON.stringify(SAMPLE_CUSTOM_WEATHER_JSON, null, 2));
                  }}
                  className="mayra-card px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <CloudSun className="w-3.5 h-3.5 text-sky-400" />
                  <span>Load Weather Sample</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomJsonError(null);
                    setCustomJsonInput(JSON.stringify(SAMPLE_CUSTOM_CONVERTER_JSON, null, 2));
                  }}
                  className="mayra-card px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Load Unit Converter Sample</span>
                </button>
                <button
                  type="button"
                  onClick={() => customFileRef.current?.click()}
                  className="mayra-card px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .json File</span>
                </button>
                <input
                  ref={customFileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setCustomJsonInput(await f.text());
                      setCustomJsonError(null);
                    }
                    e.target.value = "";
                  }}
                />
              </div>

              <textarea
                rows={14}
                value={customJsonInput}
                onChange={(e) => {
                  setCustomJsonInput(e.target.value);
                  setCustomJsonError(null);
                }}
                className="mayra-input w-full p-3 text-[11px] font-mono-tabular"
              />

              {customJsonError && (
                <div className="mayra-card p-2.5 text-xs text-rose-400 border border-rose-500/40">
                  {customJsonError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="mayra-card px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleInstallCustomPlugin}
                  className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Validate &amp; Install Plugin</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
