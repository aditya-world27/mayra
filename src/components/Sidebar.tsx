import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Archive,
  ArchiveRestore,
  AudioLines,
  Bell,
  Blocks,
  BookOpen,
  Bot,
  Brain,
  Calendar,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Folder,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Globe,
  GraduationCap,
  History,
  Image as ImageIcon,
  LayoutGrid,
  LogOut,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  Plug,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Target,
  Terminal,
  Timer,
  Trash2,
  User,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import {
  ChatSession,
  ConversationFolder,
  CustomSidebarItem,
  CustomSidebarSection,
  PageId,
  ProjectItem,
  StudioConfig,
  UserProfile,
} from "../types/mayra";
import { useAuth } from "../lib/authContext";
import { desktopBridge } from "../lib/desktopBridge";
import { exportChatSession, highlightMatchText } from "../lib/chatExport";

interface SidebarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  onNewChat: () => void;
  onOpenAvatarPreview: (url: string, label: string) => void;
  onOpenAuthModal?: () => void;
  onUpdateStudio?: (next: StudioConfig) => void;
  onAskMayra?: (prompt: string) => void;
  profile: UserProfile;
  studio: StudioConfig;
  mobileOpen?: boolean;
  hiddenDesktop?: boolean;
  onCloseMobile?: () => void;
  // ChatGPT-style Conversations & Folders
  sessions?: ChatSession[];
  activeSessionId?: string | null;
  folders?: ConversationFolder[];
  projects?: ProjectItem[];
  onSelectSession?: (session: ChatSession) => void;
  onRenameSession?: (id: string, title: string) => void;
  onTogglePinSession?: (id: string) => void;
  onToggleArchiveSession?: (id: string) => void;
  onDeleteSession?: (id: string, permanent?: boolean) => void;
  onRestoreSession?: (id: string) => void;
  onEmptyTrash?: () => void;
  onMoveSessionFolder?: (id: string, folderId: string | null) => void;
  onAssignSessionProject?: (id: string, projectId: string | null) => void;
  onCreateFolder?: (name: string, color: string, icon: string) => void;
  onDeleteFolder?: (id: string) => void;
}

type IconComp = React.ComponentType<{ className?: string; style?: React.CSSProperties }>;

export const SIDEBAR_ICON_REGISTRY: Record<string, IconComp> = {
  LayoutGrid,
  MessageSquare,
  AudioLines,
  History,
  CalendarCheck,
  Target,
  Activity,
  Timer,
  Terminal,
  GraduationCap,
  Brain,
  Workflow,
  FolderOpen,
  Zap,
  FolderKanban,
  User,
  Settings,
  Blocks,
  Plug,
  MapPin,
  Sparkles,
  Shield,
  Bell,
  Calendar,
  Database,
  Globe,
  ExternalLink,
  Bot,
  BookOpen,
  Cpu,
  ImageIcon,
};

// Streamlined Core Navigation (Profile card in footer opens Profile; Workspace Hub lives inside Plugins / Ctrl+K)
const CORE_NAV_ITEMS: { id: PageId; label: string; icon: IconComp }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
  { id: "chat", label: "Active Chat", icon: MessageSquare },
  { id: "voice", label: "Voice Mode", icon: AudioLines },
  { id: "power_50", label: "500 Voice Features", icon: Zap },
  { id: "yuvahi", label: "Yuvahi", icon: ImageIcon },
  { id: "japan_dream", label: "My Dream · Japan", icon: Globe },
  { id: "social_mode", label: "Social Media Mode", icon: Sparkles },
  { id: "mission_control", label: "Mission Control", icon: Cpu },
  { id: "brain", label: "MAYRA Brain", icon: Brain },
  { id: "agents_hub", label: "Multi-Agent Hub", icon: Bot },
  { id: "history", label: "Chat History", icon: History },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "plugins", label: "Plugins", icon: Plug },
  { id: "map", label: "Maps & Places", icon: MapPin },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "docs_hub", label: "Docs & Guide", icon: BookOpen },
];

const MY_WORKSPACE_SECTIONS: { id: PageId; label: string; icon: IconComp }[] = [
  { id: "myday", label: "01. My Day", icon: CalendarCheck },
  { id: "goals", label: "02. Goals & Roadmap", icon: Target },
  { id: "activity", label: "03. Smart Activity", icon: Activity },
  { id: "productivity", label: "04. Productivity", icon: Timer },
  { id: "linux", label: "05. Linux Desktop", icon: Terminal },
  { id: "learning", label: "06. Learning Center", icon: GraduationCap },
  { id: "intelligence", label: "07. Intelligence", icon: Brain },
  { id: "automation", label: "08. Automation", icon: Workflow },
  { id: "files", label: "09. Files & Knowledge", icon: FolderOpen },
  { id: "commands", label: "10. Command Center", icon: Zap },
  { id: "system_center", label: "11. System & Security", icon: Shield },
];

const CUSTOMIZABLE_PAGE_TARGETS: { id: PageId; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "chat", label: "Active Chat" },
  { id: "voice", label: "Voice Mode" },
  { id: "power_50", label: "500 Voice Features" },
  { id: "yuvahi", label: "Yuvahi" },
  { id: "japan_dream", label: "My Dream · Japan" },
  { id: "social_mode", label: "Social Media Mode" },
  { id: "plugins", label: "Plugins" },
  { id: "integrations", label: "Workspace Hub" },
  { id: "g_gmail", label: "Gmail Page" },
  { id: "g_calendar", label: "Calendar Page" },
  { id: "g_drive", label: "Drive Page" },
  { id: "g_tasks", label: "Tasks Page" },
  { id: "myday", label: "01. My Day" },
  { id: "goals", label: "02. Goals & Roadmap" },
  { id: "activity", label: "03. Smart Activity" },
  { id: "productivity", label: "04. Productivity" },
  { id: "linux", label: "05. Linux Desktop" },
  { id: "learning", label: "06. Learning Center" },
  { id: "intelligence", label: "07. Intelligence" },
  { id: "automation", label: "08. Automation" },
  { id: "files", label: "09. Files & Knowledge" },
  { id: "commands", label: "10. Command Center" },
  { id: "system_center", label: "11. System & Security" },
  { id: "map", label: "Maps & Places" },
  { id: "memory", label: "Memory" },
  { id: "projects", label: "Projects" },
  { id: "profile", label: "Profile" },
  { id: "settings", label: "Settings" },
  { id: "mission_control", label: "Mission Control" },
  { id: "brain", label: "MAYRA Brain" },
  { id: "agents_hub", label: "Multi-Agent Hub" },
  { id: "docs_hub", label: "Docs & Guide" },
  { id: "help", label: "Help & Support" },
];

function applyOrder<T extends { id: PageId }>(items: T[], order?: PageId[]): T[] {
  if (!order || order.length === 0) return items;
  const idxMap = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => {
    const ia = idxMap.get(a.id);
    const ib = idxMap.get(b.id);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return 0;
  });
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  onNewChat,
  onOpenAvatarPreview,
  onUpdateStudio,
  onAskMayra,
  profile,
  studio,
  mobileOpen = false,
  hiddenDesktop = false,
  onCloseMobile,
  sessions = [],
  activeSessionId = null,
  folders = [],
  projects = [],
  onSelectSession,
  onRenameSession,
  onTogglePinSession,
  onToggleArchiveSession,
  onDeleteSession,
  onRestoreSession,
  onEmptyTrash,
  onMoveSessionFolder,
  onAssignSessionProject,
  onCreateFolder,
  onDeleteFolder,
}) => {
  const compact = studio.compactMode || studio.density === "compact";
  const { account, user, loading: authLoading, signOutUser } = useAuth();
  const sidebarWidth = Math.max(220, Math.min(350, studio.sidebarWidthPx || (compact ? 236 : 268)));

  const [sidebarTab, setSidebarTab] = useState<"nav" | "chats">(() => {
    try {
      const saved = localStorage.getItem("mayra_sidebar_tab");
      return saved === "chats" ? "chats" : "nav";
    } catch {
      return "nav";
    }
  });
  const [chatSearch, setChatSearch] = useState("");
  const [chatFilter, setChatFilter] = useState<"all" | "pinned" | "archived" | "trash">("all");
  const [showChatFilters, setShowChatFilters] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedProjectFilterId, setSelectedProjectFilterId] = useState<string | null>(null);
  const [visibleChatLimit, setVisibleChatLimit] = useState(18);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderColor, setNewFolderColor] = useState("#d4af37");
  const [draggedSessionId, setDraggedSessionId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [openMenuSessionId, setOpenMenuSessionId] = useState<string | null>(null);

  const [workspaceOpen, setWorkspaceOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("mayra_sidebar_workspace_open");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const [customizerOpen, setCustomizerOpen] = useState(false);

  // Section Customizer Draft Controls
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [itemTargetSectionId, setItemTargetSectionId] = useState("");
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemIcon, setNewItemIcon] = useState("Sparkles");
  const [newItemKind, setNewItemKind] = useState<CustomSidebarItem["kind"]>("prompt");
  const [newItemTarget, setNewItemTarget] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem("mayra_sidebar_workspace_open", String(workspaceOpen));
    } catch {
      // Ignore storage error
    }
  }, [workspaceOpen]);

  useEffect(() => {
    try {
      localStorage.setItem("mayra_sidebar_tab", sidebarTab);
    } catch {
      // Ignore storage error
    }
  }, [sidebarTab]);

  useEffect(() => {
    const onOpenChatSearch = () => {
      setSidebarTab("chats");
      window.setTimeout(() => {
        document.querySelector<HTMLInputElement>("[data-mayra-chat-search='1']")?.focus();
      }, 40);
    };
    window.addEventListener("mayra-open-chat-search", onOpenChatSearch);
    return () => window.removeEventListener("mayra-open-chat-search", onOpenChatSearch);
  }, []);

  const isSignedIn = Boolean(account || user);
  const hiddenSet = useMemo(() => new Set(studio.hiddenNavIds || []), [studio.hiddenNavIds]);
  const orderedCoreItems = useMemo(
    () => applyOrder(CORE_NAV_ITEMS, studio.navOrder),
    [studio.navOrder]
  );
  const orderedWorkspaceItems = useMemo(
    () => applyOrder(MY_WORKSPACE_SECTIONS, studio.workspaceSectionOrder),
    [studio.workspaceSectionOrder]
  );
  const customSections = studio.customSections || [];

  const coreTitle = studio.sectionTitles?.core?.trim() || "Core Navigation";
  const workspaceTitle = studio.sectionTitles?.workspace?.trim() || "My Workspace";

  const trashCount = useMemo(() => sessions.filter((s) => Boolean(s.deletedAt)).length, [sessions]);

  const filteredChats = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    const sorted = [...sessions].sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return sorted
      .map((s) => {
        const isTrashed = Boolean(s.deletedAt);
        if (chatFilter === "trash") {
          if (!isTrashed) return null;
        } else {
          if (isTrashed) return null;
          if (chatFilter === "archived" && !s.archived) return null;
          if (chatFilter === "pinned" && (!s.pinned || s.archived)) return null;
          if (chatFilter === "all" && s.archived) return null;
        }

        if (selectedFolderId && s.folderId !== selectedFolderId) return null;
        if (selectedProjectFilterId && s.projectId !== selectedProjectFilterId) return null;

        if (!q) return { session: s, snippet: "" };
        const titleHit = s.title.toLowerCase().includes(q);
        let snippet = "";
        for (const m of s.messages) {
          const idx = m.content.toLowerCase().indexOf(q);
          if (idx >= 0) {
            const start = Math.max(0, idx - 22);
            const end = Math.min(m.content.length, idx + q.length + 46);
            snippet = (start > 0 ? "..." : "") + m.content.slice(start, end) + (end < m.content.length ? "..." : "");
            break;
          }
        }
        if (!titleHit && !snippet) return null;
        return { session: s, snippet };
      })
      .filter((x): x is { session: ChatSession; snippet: string } => Boolean(x));
  }, [sessions, chatFilter, selectedFolderId, selectedProjectFilterId, chatSearch]);

  const handleToggleHiddenNav = (id: PageId) => {
    if (!onUpdateStudio) return;
    const prev = studio.hiddenNavIds || [];
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    onUpdateStudio({ ...studio, hiddenNavIds: next });
  };

  const handleMoveOrder = (
    group: "core" | "workspace",
    id: PageId,
    direction: -1 | 1
  ) => {
    if (!onUpdateStudio) return;
    const base = group === "core" ? orderedCoreItems : orderedWorkspaceItems;
    const list = base.map((x) => x.id);
    const idx = list.indexOf(id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;
    const next = [...list];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    onUpdateStudio(
      group === "core"
        ? { ...studio, navOrder: next }
        : { ...studio, workspaceSectionOrder: next }
    );
  };

  const handleAddCustomSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateStudio || !newSectionTitle.trim()) return;
    const sec: CustomSidebarSection = {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: newSectionTitle.trim(),
      collapsed: false,
      items: [],
    };
    onUpdateStudio({
      ...studio,
      customSections: [...customSections, sec],
    });
    setItemTargetSectionId(sec.id);
    setNewSectionTitle("");
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateStudio || !newItemLabel.trim()) return;
    const targetSecId = itemTargetSectionId || customSections[0]?.id;
    let sections = [...customSections];
    if (!targetSecId) {
      const autoSec: CustomSidebarSection = {
        id: `sec-${Date.now()}`,
        title: "Custom Shortcuts",
        collapsed: false,
        items: [],
      };
      sections = [autoSec];
    }
    const effectiveSecId = targetSecId || sections[0].id;
    const resolvedTarget =
      newItemKind === "page"
        ? newItemTarget.trim() || "dashboard"
        : newItemTarget.trim() || newItemLabel.trim();

    const newItem: CustomSidebarItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: newItemLabel.trim(),
      iconKey: newItemIcon,
      kind: newItemKind,
      target: resolvedTarget,
    };
    onUpdateStudio({
      ...studio,
      customSections: sections.map((s) =>
        s.id === effectiveSecId ? { ...s, items: [...s.items, newItem] } : s
      ),
    });
    setNewItemLabel("");
    setNewItemTarget("");
  };

  const handleRunCustomItem = async (item: CustomSidebarItem) => {
    if (item.kind === "page") {
      onSelectPage(item.target as PageId);
    } else if (item.kind === "prompt") {
      onAskMayra?.(item.target);
    } else if (item.kind === "url") {
      const href = /^https?:\/\//i.test(item.target) ? item.target : `https://${item.target}`;
      const a = document.createElement("a");
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.click();
    } else if (item.kind === "app") {
      await desktopBridge.call("/open_app", { name: item.target }, { skipConfirm: true });
    }
    onCloseMobile?.();
  };

  const renderNavItem = (item: { id: PageId; label: string; icon: IconComp }) => {
    if (hiddenSet.has(item.id)) return null;
    const overrideKey = studio.navIconOverrides?.[item.id];
    const Icon = (overrideKey && SIDEBAR_ICON_REGISTRY[overrideKey]) || item.icon;
    const label = studio.navLabelOverrides?.[item.id]?.trim() || item.label;
    const isActive = activePage === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectPage(item.id);
          onCloseMobile?.();
        }}
        className={`w-full flex items-center gap-2.5 px-3 ${
          compact ? "py-2 lg:py-1.5" : "py-2.5 lg:py-1.5"
        } text-xs font-medium transition-all whitespace-nowrap cursor-pointer border rounded-xl`}
        style={{
          backgroundColor: isActive ? "var(--m-accent-soft)" : "transparent",
          borderColor: isActive ? "rgba(236, 72, 153, 0.35)" : "transparent",
          color: isActive ? "var(--m-text)" : "var(--m-muted)",
          boxShadow: isActive ? "inset 0 1px 0 rgba(255,255,255,0.08)" : "none",
        }}
      >
        <Icon
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: isActive ? "var(--m-accent)" : "var(--m-muted)" }}
        />
        <span className="truncate flex-1 text-left">{label}</span>
        {isActive && (
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: "var(--m-accent)" }}
          />
        )}
      </button>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`mayra-panel shrink-0 flex flex-col justify-between transition-all ${
          compact ? "p-3" : "p-3.5"
        } ${
          mobileOpen
            ? "fixed inset-y-2.5 left-2.5 z-50 flex pt-safe pb-safe"
            : hiddenDesktop
              ? "hidden"
              : "hidden lg:flex"
        }`}
        style={{ width: `${sidebarWidth}px` }}
      >
        <div className="flex flex-col gap-3 min-h-0 flex-1 overflow-y-auto mobile-scroll-smooth pr-0.5">
          {/* Brand Lockup */}
          <div className="flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onSelectPage("dashboard");
                onCloseMobile?.();
              }}
              className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
            >
              {profile.aiLogoUrl ? (
                <img
                  src={profile.aiLogoUrl}
                  alt={profile.aiName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-xl object-cover shrink-0 border"
                  style={{ borderColor: "var(--m-accent)" }}
                />
              ) : (
                <div className="w-9 h-9 rounded-xl mayra-accent-btn flex items-center justify-center font-extrabold text-base shrink-0">
                  {profile.aiLogoText || "M"}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-extrabold text-sm tracking-tight truncate">
                  {profile.aiName}
                </div>
                <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                  Personal AI Platform
                </div>
              </div>
            </button>
            {mobileOpen && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1 opacity-75 hover:opacity-100 lg:hidden cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* New Chat Primary Action */}
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile?.();
            }}
            className="w-full py-2.5 px-4 mayra-btn-primary flex items-center justify-between cursor-pointer shrink-0"
          >
            <span className="flex items-center gap-2 whitespace-nowrap font-semibold">
              <Plus className="w-4 h-4 shrink-0" />
              New Chat
            </span>
            <kbd className="text-[10px] bg-black/25 px-1.5 py-0.5 rounded-full font-mono-tabular">
              ⌘N
            </kbd>
          </button>

          {/* Sidebar Mode Switcher: Workspace Nav vs ChatGPT-Style Conversations */}
          <div
            className="mayra-seg-wrap grid grid-cols-2 gap-1 shrink-0"
            role="tablist"
            aria-label="Sidebar view mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === "nav"}
              onClick={() => setSidebarTab("nav")}
              className={`mayra-seg-btn py-1.5 px-2 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                sidebarTab === "nav" ? "mayra-card" : "opacity-65 hover:opacity-100"
              }`}
              style={
                sidebarTab === "nav"
                  ? { color: "var(--m-text)", borderRadius: "9999px" }
                  : undefined
              }
            >
              <LayoutGrid className="w-3 h-3" style={sidebarTab === "nav" ? { color: "var(--m-accent)" } : undefined} />
              <span>Workspace</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sidebarTab === "chats"}
              onClick={() => setSidebarTab("chats")}
              className={`mayra-seg-btn py-1.5 px-2 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                sidebarTab === "chats" ? "mayra-card" : "opacity-65 hover:opacity-100"
              }`}
              style={
                sidebarTab === "chats"
                  ? { color: "var(--m-text)", borderRadius: "9999px" }
                  : undefined
              }
            >
              <MessageSquare className="w-3 h-3" style={sidebarTab === "chats" ? { color: "var(--m-accent)" } : undefined} />
              <span>Chats</span>
              <span className="text-[10px] font-mono-tabular opacity-70">
                {sessions.filter((s) => !s.deletedAt).length}
              </span>
            </button>
          </div>

          {sidebarTab === "chats" ? (
            <div className="space-y-2.5 flex-1 min-h-0 flex flex-col">
              {/* Search Chats */}
              <div className="relative shrink-0">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-60" />
                <input
                  type="text"
                  data-mayra-chat-search="1"
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  placeholder="Search chats & messages..."
                  className="mayra-input w-full pl-8 pr-7 py-1.5 text-xs"
                  aria-label="Search conversations"
                />
                {chatSearch && (
                  <button
                    type="button"
                    onClick={() => setChatSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-65 hover:opacity-100 cursor-pointer"
                    aria-label="Clear chat search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Compact collapsible toggle for Pinned / Archived / Trash / Folders (ChatGPT-clean default) */}
              <div className="flex items-center justify-between px-1 text-[10px] shrink-0" style={{ color: "var(--m-muted)" }}>
                <span>
                  {chatFilter === "all" && !selectedFolderId && !selectedProjectFilterId
                    ? "Recent conversations"
                    : `Filter: ${chatFilter}${selectedFolderId ? " · Folder" : ""}`}
                </span>
                <button
                  type="button"
                  onClick={() => setShowChatFilters((v) => !v)}
                  className="hover:underline cursor-pointer font-medium"
                  style={{ color: showChatFilters || chatFilter !== "all" || selectedFolderId ? "var(--m-accent)" : undefined }}
                >
                  {showChatFilters ? "Hide filters" : "Filters"}
                </button>
              </div>

              {(showChatFilters || chatFilter !== "all" || selectedFolderId || selectedProjectFilterId) && (
              <>
              {/* Filter Tabs */}
              <div className="flex items-center gap-1 text-[10px] shrink-0">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "pinned", label: "Pinned" },
                    { id: "archived", label: "Archived" },
                    { id: "trash", label: trashCount > 0 ? `Trash (${trashCount})` : "Trash" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChatFilter(tab.id)}
                    className={`flex-1 py-1 px-1.5 rounded font-semibold cursor-pointer truncate ${
                      chatFilter === tab.id ? "mayra-accent-btn" : "mayra-card opacity-75 hover:opacity-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Custom Folders (with Drag-and-Drop target) */}
              <div className="space-y-1 shrink-0">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--m-muted)" }}>
                    Folders
                  </span>
                  {onCreateFolder && (
                    <button
                      type="button"
                      onClick={() => setCreatingFolder((v) => !v)}
                      className="text-[10px] font-semibold flex items-center gap-1 cursor-pointer hover:opacity-100 opacity-80"
                      style={{ color: "var(--m-accent)" }}
                    >
                      <FolderPlus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  )}
                </div>

                {creatingFolder && onCreateFolder && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newFolderName.trim()) return;
                      onCreateFolder(newFolderName.trim(), newFolderColor, "Folder");
                      setNewFolderName("");
                      setCreatingFolder(false);
                    }}
                    className="mayra-card p-2 space-y-1.5"
                  >
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Folder name..."
                      className="mayra-input w-full px-2 py-1 text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {["#d4af37", "#10b981", "#38bdf8", "#f43f5e", "#a855f7"].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNewFolderColor(c)}
                            className={`w-4 h-4 rounded-full cursor-pointer border ${
                              newFolderColor === c ? "border-white scale-110" : "border-transparent"
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={`Select folder color ${c}`}
                          />
                        ))}
                      </div>
                      <button
                        type="submit"
                        disabled={!newFolderName.trim()}
                        className="mayra-accent-btn px-2 py-0.5 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                )}

                {folders.length > 0 && (
                  <div className="space-y-0.5 max-h-28 overflow-y-auto">
                    {selectedFolderId && (
                      <button
                        type="button"
                        onClick={() => setSelectedFolderId(null)}
                        className="w-full text-left px-2 py-1 text-[10px] font-semibold cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        Show all folders
                      </button>
                    )}
                    {folders.map((f) => {
                      const active = selectedFolderId === f.id;
                      const isOver = dragOverFolderId === f.id;
                      const count = sessions.filter((s) => !s.deletedAt && s.folderId === f.id).length;
                      return (
                        <div
                          key={f.id}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragOverFolderId(f.id);
                          }}
                          onDragLeave={() => setDragOverFolderId(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragOverFolderId(null);
                            const sid = draggedSessionId || e.dataTransfer.getData("text/plain");
                            if (sid) onMoveSessionFolder?.(sid, f.id);
                            setDraggedSessionId(null);
                          }}
                          className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-xs border transition-colors ${
                            isOver ? "border-emerald-400 bg-emerald-500/10" : active ? "mayra-card" : "border-transparent hover:bg-white/5"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedFolderId(active ? null : f.id)}
                            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: f.color || "var(--m-accent)" }} />
                            <span className="truncate font-medium">{f.name}</span>
                            <span className="text-[10px] font-mono-tabular opacity-60">{count}</span>
                          </button>
                          {onDeleteFolder && (
                            <button
                              type="button"
                              onClick={() => onDeleteFolder(f.id)}
                              className="p-0.5 opacity-50 hover:text-rose-400 hover:opacity-100 cursor-pointer"
                              title="Delete folder"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {projects.length > 0 && (
                  <select
                    value={selectedProjectFilterId || ""}
                    onChange={(e) => setSelectedProjectFilterId(e.target.value || null)}
                    className="mayra-input w-full px-2 py-1 text-[11px]"
                    aria-label="Filter chats by project"
                  >
                    <option value="">All Projects</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        Project: {p.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              </>
              )}

              {chatFilter === "trash" && trashCount > 0 && onEmptyTrash && (
                <button
                  type="button"
                  onClick={onEmptyTrash}
                  className="w-full py-1 px-2 rounded-lg border border-rose-500/40 text-rose-300 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Empty Trash ({trashCount})</span>
                </button>
              )}

              {/* Conversations List */}
              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                {filteredChats.length === 0 ? (
                  <div className="mayra-card p-3 text-center text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {chatSearch
                      ? "No conversations match your search."
                      : chatFilter === "trash"
                        ? "Trash is empty."
                        : chatFilter === "archived"
                          ? "No archived conversations."
                          : "Start a new chat to see conversations here."}
                  </div>
                ) : (
                  <>
                    {filteredChats.slice(0, visibleChatLimit).map(({ session: s, snippet }) => {
                      const isCurrent = activeSessionId === s.id && activePage === "chat";
                      const isRenaming = renamingSessionId === s.id;
                      const menuOpen = openMenuSessionId === s.id;
                      const titleRuns = highlightMatchText(s.title, chatSearch);
                      const snippetRuns = snippet ? highlightMatchText(snippet, chatSearch) : [];

                      return (
                        <div
                          key={s.id}
                          draggable={!s.deletedAt}
                          onDragStart={(e) => {
                            setDraggedSessionId(s.id);
                            e.dataTransfer.setData("text/plain", s.id);
                          }}
                          className={`relative rounded-lg border transition-colors ${
                            isCurrent ? "mayra-card" : "border-transparent hover:bg-white/5"
                          }`}
                          style={isCurrent ? { borderColor: "var(--m-accent)" } : undefined}
                        >
                          {isRenaming ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (renameDraft.trim()) onRenameSession?.(s.id, renameDraft.trim());
                                setRenamingSessionId(null);
                              }}
                              className="p-1.5 flex items-center gap-1"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                className="mayra-input flex-1 px-2 py-1 text-xs"
                              />
                              <button
                                type="submit"
                                className="mayra-accent-btn px-2 py-1 text-[10px] font-bold cursor-pointer"
                              >
                                Save
                              </button>
                            </form>
                          ) : (
                            <div className="flex items-start justify-between gap-1 p-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectSession?.(s);
                                  onCloseMobile?.();
                                }}
                                className="flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-1 text-xs font-semibold truncate">
                                  {s.pinned && <Pin className="w-3 h-3 text-amber-400 shrink-0" />}
                                  {s.parentConversationId && (
                                    <GitBranch className="w-3 h-3 shrink-0" style={{ color: "var(--m-accent)" }} />
                                  )}
                                  <span className="truncate">
                                    {titleRuns.map((part, idx) =>
                                      part.hit ? (
                                        <mark key={idx} className="bg-amber-400/35 text-inherit rounded px-0.5">
                                          {part.text}
                                        </mark>
                                      ) : (
                                        <React.Fragment key={idx}>{part.text}</React.Fragment>
                                      )
                                    )}
                                  </span>
                                </div>
                                {snippetRuns.length > 0 ? (
                                  <div className="text-[10px] truncate mt-0.5" style={{ color: "var(--m-muted)" }}>
                                    {snippetRuns.map((part, idx) =>
                                      part.hit ? (
                                        <mark key={idx} className="bg-amber-400/35 text-inherit rounded px-0.5">
                                          {part.text}
                                        </mark>
                                      ) : (
                                        <React.Fragment key={idx}>{part.text}</React.Fragment>
                                      )
                                    )}
                                  </div>
                                ) : (
                                  <div className="text-[10px] font-mono-tabular truncate mt-0.5" style={{ color: "var(--m-muted)" }}>
                                    {(s.messageCount ?? s.messages.length)} msgs · {new Date(s.updatedAt).toLocaleDateString()}
                                  </div>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => setOpenMenuSessionId(menuOpen ? null : s.id)}
                                className="p-1 opacity-65 hover:opacity-100 cursor-pointer shrink-0"
                                title="Conversation actions"
                                aria-label={`Actions for ${s.title}`}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {menuOpen && (
                            <div
                              className="mayra-panel p-1.5 space-y-1 text-[11px] border-t"
                              style={{ borderColor: "var(--m-border)" }}
                            >
                              {!s.deletedAt ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRenamingSessionId(s.id);
                                      setRenameDraft(s.title);
                                      setOpenMenuSessionId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-white/10 text-left cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Rename</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onTogglePinSession?.(s.id);
                                      setOpenMenuSessionId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-white/10 text-left cursor-pointer"
                                  >
                                    <Pin className="w-3 h-3" />
                                    <span>{s.pinned ? "Unpin" : "Pin"}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onToggleArchiveSession?.(s.id);
                                      setOpenMenuSessionId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-white/10 text-left cursor-pointer"
                                  >
                                    {s.archived ? <ArchiveRestore className="w-3 h-3" /> : <Archive className="w-3 h-3" />}
                                    <span>{s.archived ? "Unarchive" : "Archive"}</span>
                                  </button>
                                  {folders.length > 0 && onMoveSessionFolder && (
                                    <select
                                      value={s.folderId || ""}
                                      onChange={(e) => {
                                        onMoveSessionFolder(s.id, e.target.value || null);
                                        setOpenMenuSessionId(null);
                                      }}
                                      className="mayra-input w-full px-1.5 py-1 text-[10px]"
                                    >
                                      <option value="">Folder: None</option>
                                      {folders.map((f) => (
                                        <option key={f.id} value={f.id}>
                                          Move to: {f.name}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                  {projects.length > 0 && onAssignSessionProject && (
                                    <select
                                      value={s.projectId || ""}
                                      onChange={(e) => {
                                        onAssignSessionProject(s.id, e.target.value || null);
                                        setOpenMenuSessionId(null);
                                      }}
                                      className="mayra-input w-full px-1.5 py-1 text-[10px]"
                                    >
                                      <option value="">Project: None</option>
                                      {projects.map((p) => (
                                        <option key={p.id} value={p.id}>
                                          Project: {p.title}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                  <div className="flex items-center gap-1 pt-0.5">
                                    {(["md", "txt", "json", "pdf"] as const).map((fmt) => (
                                      <button
                                        key={fmt}
                                        type="button"
                                        onClick={() => {
                                          exportChatSession(s, fmt);
                                          setOpenMenuSessionId(null);
                                        }}
                                        className="flex-1 mayra-card py-0.5 text-[10px] font-semibold uppercase flex items-center justify-center gap-0.5 cursor-pointer"
                                      >
                                        <Download className="w-2.5 h-2.5" />
                                        <span>{fmt}</span>
                                      </button>
                                    ))}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteSession?.(s.id, false);
                                      setOpenMenuSessionId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-rose-500/15 text-rose-300 text-left cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Move to Trash</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onRestoreSession?.(s.id);
                                      setOpenMenuSessionId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-emerald-500/15 text-emerald-300 text-left cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Restore Chat</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteSession?.(s.id, true);
                                      setOpenMenuSessionId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-rose-500/15 text-rose-300 text-left cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Delete Forever</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {filteredChats.length > visibleChatLimit && (
                      <button
                        type="button"
                        onClick={() => setVisibleChatLimit((n) => n + 20)}
                        className="w-full py-1.5 mayra-card text-[11px] font-semibold cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        Load more ({filteredChats.length - visibleChatLimit} remaining)
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
          /* Core Navigation + Collapsible My Workspace + User Custom Sections */
          <nav className="space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-0.5">
              <div className="px-2 pb-1 flex items-center justify-between gap-1">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider truncate"
                  style={{ color: "var(--m-muted)" }}
                >
                  {coreTitle}
                </span>
                {onUpdateStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!itemTargetSectionId && customSections[0]) {
                        setItemTargetSectionId(customSections[0].id);
                      }
                      setCustomizerOpen(true);
                    }}
                    className="text-[10px] font-semibold flex items-center gap-1 cursor-pointer opacity-75 hover:opacity-100 shrink-0"
                    style={{ color: "var(--m-accent)" }}
                    title="Customize sections, rename items, add custom sections & shortcuts"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
              {orderedCoreItems.map(renderNavItem)}
            </div>

            <div className="space-y-2.5 pt-2.5 border-t" style={{ borderColor: "var(--m-border)" }}>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setWorkspaceOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-2 pb-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-85"
                  style={{ color: "var(--m-accent)" }}
                >
                  <span className="truncate">{workspaceTitle}</span>
                  {workspaceOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
                {workspaceOpen && orderedWorkspaceItems.map(renderNavItem)}
              </div>

              {customSections.map((sec) => (
                <div
                  key={sec.id}
                  className="space-y-0.5 pt-2 border-t"
                  style={{ borderColor: "var(--m-border)" }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStudio?.({
                        ...studio,
                        customSections: customSections.map((s) =>
                          s.id === sec.id ? { ...s, collapsed: !s.collapsed } : s
                        ),
                      })
                    }
                    className="w-full flex items-center justify-between px-2 pb-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:opacity-85"
                    style={{ color: "var(--m-accent)" }}
                  >
                    <span className="truncate">{sec.title}</span>
                    {sec.collapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>

                  {!sec.collapsed &&
                    sec.items.map((item) => {
                      const Icon = SIDEBAR_ICON_REGISTRY[item.iconKey] || Sparkles;
                      const isPageActive =
                        item.kind === "page" && activePage === (item.target as PageId);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void handleRunCustomItem(item)}
                          className={`w-full flex items-center gap-2.5 px-2.5 ${
                            compact ? "py-2 lg:py-1" : "py-2.5 lg:py-1.5"
                          } text-xs font-medium transition-all whitespace-nowrap cursor-pointer border`}
                          style={{
                            borderRadius: "var(--m-radius)",
                            backgroundColor: isPageActive ? "var(--m-accent-soft)" : "transparent",
                            borderColor: isPageActive ? "var(--m-accent)" : "transparent",
                            color: isPageActive ? "var(--m-text)" : "var(--m-muted)",
                          }}
                          title={`${item.kind}: ${item.target}`}
                        >
                          <Icon
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: isPageActive ? "var(--m-accent)" : "var(--m-muted)" }}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                </div>
              ))}

              {onUpdateStudio && (
                <button
                  type="button"
                  onClick={() => {
                    if (!itemTargetSectionId && customSections[0]) {
                      setItemTargetSectionId(customSections[0].id);
                    }
                    setCustomizerOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed text-[11px] font-semibold cursor-pointer opacity-80 hover:opacity-100"
                  style={{ borderColor: "var(--m-border)", color: "var(--m-accent)" }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add / Customize Sections</span>
                </button>
              )}
            </div>
          </nav>
          )}
        </div>

        {/* Clean Profile Summary Footer */}
        <div className="pt-2.5 border-t shrink-0" style={{ borderColor: "var(--m-border)" }}>
          <div
            className="mayra-card mayra-card-interactive p-2.5 flex items-center gap-2.5 cursor-pointer"
            style={{ borderRadius: "16px" }}
            onClick={() => {
              onSelectPage("profile");
              onCloseMobile?.();
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAvatarPreview(
                  account?.photoUrl || profile.avatarUrl,
                  account?.displayName || profile.name
                );
              }}
              className="relative shrink-0 cursor-zoom-in"
              title="Preview profile photo"
            >
              <img
                src={account?.photoUrl || profile.avatarUrl}
                alt={account?.displayName || profile.name}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border-2"
                style={{ borderColor: "var(--m-accent)" }}
              />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate flex items-center gap-1.5">
                <span className="truncate">{account?.displayName || profile.name}</span>
                {account?.role === "admin" && (
                  <span
                    className="text-[9px] px-1 py-0.2 rounded font-extrabold uppercase shrink-0"
                    style={{ backgroundColor: "var(--m-accent-soft)", color: "var(--m-accent)" }}
                  >
                    Admin
                  </span>
                )}
              </div>
              <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                {isSignedIn
                  ? account?.email || user?.email || `@${profile.username}`
                  : authLoading
                    ? "Checking session..."
                    : `@${profile.username} · Local`}
              </div>
            </div>
            {!authLoading && isSignedIn && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void signOutUser();
                }}
                className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer shrink-0"
                style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ==================== SECTION & SIDEBAR CUSTOMIZER MODAL ==================== */}
      {customizerOpen && onUpdateStudio && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCustomizerOpen(false)}
        >
          <div
            className="mayra-panel w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden border"
            style={{ borderColor: "var(--m-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="p-4 border-b flex items-center justify-between gap-2"
              style={{ borderColor: "var(--m-border)" }}
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <div>
                  <h3 className="text-sm font-extrabold">Customize All Sections &amp; Sidebar</h3>
                  <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Rename titles, change icons, reorder or hide items, and add your own custom sections &amp; buttons.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateStudio({
                      ...studio,
                      hiddenNavIds: [],
                      navOrder: undefined,
                      workspaceSectionOrder: undefined,
                      sectionTitles: undefined,
                      navLabelOverrides: {},
                      navIconOverrides: {},
                    })
                  }
                  className="mayra-card px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer text-amber-300"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Built-ins</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomizerOpen(false)}
                  className="p-1.5 mayra-card cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Section Titles */}
              <div className="mayra-card p-3.5 space-y-2">
                <div className="text-xs font-bold">Built-in Section Headings</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] block mb-1" style={{ color: "var(--m-muted)" }}>
                      Top Group Title
                    </label>
                    <input
                      type="text"
                      value={studio.sectionTitles?.core ?? "Core Navigation"}
                      onChange={(e) =>
                        onUpdateStudio({
                          ...studio,
                          sectionTitles: { ...studio.sectionTitles, core: e.target.value },
                        })
                      }
                      className="mayra-input w-full px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] block mb-1" style={{ color: "var(--m-muted)" }}>
                      Workspace Group Title
                    </label>
                    <input
                      type="text"
                      value={studio.sectionTitles?.workspace ?? "My Workspace"}
                      onChange={(e) =>
                        onUpdateStudio({
                          ...studio,
                          sectionTitles: { ...studio.sectionTitles, workspace: e.target.value },
                        })
                      }
                      className="mayra-input w-full px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Core + Workspace Items Editor */}
              {(
                [
                  { key: "core" as const, title: coreTitle, items: orderedCoreItems },
                  { key: "workspace" as const, title: workspaceTitle, items: orderedWorkspaceItems },
                ] as const
              ).map((grp) => (
                <div key={grp.key} className="mayra-card p-3.5 space-y-2">
                  <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                    {grp.title} Items (Rename · Icon · Reorder · Show/Hide)
                  </div>
                  <div className="space-y-1.5">
                    {grp.items.map((item, idx) => {
                      const hidden = hiddenSet.has(item.id);
                      const labelVal = studio.navLabelOverrides?.[item.id] ?? item.label;
                      const iconVal = studio.navIconOverrides?.[item.id] ?? "";
                      return (
                        <div
                          key={item.id}
                          className="mayra-panel p-2 flex flex-wrap items-center gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleHiddenNav(item.id)}
                            className={`p-1 rounded cursor-pointer ${
                              hidden ? "text-zinc-500" : "text-emerald-400"
                            }`}
                            title={hidden ? "Show item" : "Hide item"}
                          >
                            {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>

                          <input
                            type="text"
                            value={labelVal}
                            onChange={(e) =>
                              onUpdateStudio({
                                ...studio,
                                navLabelOverrides: {
                                  ...studio.navLabelOverrides,
                                  [item.id]: e.target.value,
                                },
                              })
                            }
                            className="mayra-input flex-1 min-w-[140px] px-2 py-1 text-xs"
                          />

                          <select
                            value={iconVal}
                            onChange={(e) =>
                              onUpdateStudio({
                                ...studio,
                                navIconOverrides: {
                                  ...studio.navIconOverrides,
                                  [item.id]: e.target.value || undefined,
                                },
                              })
                            }
                            className="mayra-input px-2 py-1 text-[11px]"
                          >
                            <option value="">Default Icon</option>
                            {Object.keys(SIDEBAR_ICON_REGISTRY).map((ik) => (
                              <option key={ik} value={ik}>
                                {ik}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveOrder(grp.key, item.id, -1)}
                              className="p-1 mayra-card cursor-pointer disabled:opacity-35"
                              title="Move up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === grp.items.length - 1}
                              onClick={() => handleMoveOrder(grp.key, item.id, 1)}
                              className="p-1 mayra-card cursor-pointer disabled:opacity-35"
                              title="Move down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Create Custom Section & Custom Items */}
              <div className="mayra-card p-3.5 space-y-3">
                <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                  Add Custom Section or Shortcut Button
                </div>

                <form onSubmit={handleAddCustomSection} className="flex gap-2">
                  <input
                    type="text"
                    value={newSectionTitle}
                    onChange={(e) => setNewSectionTitle(e.target.value)}
                    placeholder="New Section Title (e.g. Daily Tools, Kali Lab)..."
                    className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!newSectionTitle.trim()}
                    className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Section</span>
                  </button>
                </form>

                <form
                  onSubmit={handleAddCustomItem}
                  className="mayra-panel p-3 space-y-2 border"
                  style={{ borderColor: "var(--m-border)" }}
                >
                  <div className="text-[11px] font-bold">Add Button / Link inside a Custom Section</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={itemTargetSectionId || customSections[0]?.id || ""}
                      onChange={(e) => setItemTargetSectionId(e.target.value)}
                      className="mayra-input px-2 py-1.5 text-xs"
                    >
                      {customSections.length === 0 ? (
                        <option value="">Auto-create &quot;Custom Shortcuts&quot;</option>
                      ) : (
                        customSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            Section: {s.title}
                          </option>
                        ))
                      )}
                    </select>

                    <input
                      type="text"
                      value={newItemLabel}
                      onChange={(e) => setNewItemLabel(e.target.value)}
                      placeholder="Button label (e.g. Gmail Inbox)"
                      className="mayra-input px-2.5 py-1.5 text-xs"
                    />

                    <select
                      value={newItemIcon}
                      onChange={(e) => setNewItemIcon(e.target.value)}
                      className="mayra-input px-2 py-1.5 text-xs"
                    >
                      {Object.keys(SIDEBAR_ICON_REGISTRY).map((ik) => (
                        <option key={ik} value={ik}>
                          Icon: {ik}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={newItemKind}
                      onChange={(e) => {
                        const k = e.target.value as CustomSidebarItem["kind"];
                        setNewItemKind(k);
                        setNewItemTarget(k === "page" ? "plugins" : "");
                      }}
                      className="mayra-input px-2.5 py-1.5 text-xs"
                    >
                      <option value="prompt">Ask MAYRA Prompt</option>
                      <option value="page">Open MAYRA Page</option>
                      <option value="app">Launch Kali App</option>
                      <option value="url">Open Website URL</option>
                    </select>

                    {newItemKind === "page" ? (
                      <select
                        value={newItemTarget || "plugins"}
                        onChange={(e) => setNewItemTarget(e.target.value)}
                        className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
                      >
                        {CUSTOMIZABLE_PAGE_TARGETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={newItemTarget}
                        onChange={(e) => setNewItemTarget(e.target.value)}
                        placeholder={
                          newItemKind === "app"
                            ? "App name (e.g. terminal, browser, vscode)"
                            : newItemKind === "url"
                              ? "https://..."
                              : "Prompt to run (e.g. @gmail Summarize unread emails)"
                        }
                        className="mayra-input flex-1 min-w-[200px] px-2.5 py-1.5 text-xs"
                      />
                    )}

                    <button
                      type="submit"
                      disabled={!newItemLabel.trim()}
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Item</span>
                    </button>
                  </div>
                </form>

                {customSections.length > 0 && (
                  <div className="space-y-2">
                    {customSections.map((sec) => (
                      <div key={sec.id} className="mayra-panel p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={sec.title}
                            onChange={(e) =>
                              onUpdateStudio({
                                ...studio,
                                customSections: customSections.map((s) =>
                                  s.id === sec.id ? { ...s, title: e.target.value } : s
                                ),
                              })
                            }
                            className="mayra-input px-2 py-1 text-xs font-bold flex-1"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStudio({
                                ...studio,
                                customSections: customSections.filter((s) => s.id !== sec.id),
                              })
                            }
                            className="p-1 text-rose-400 hover:opacity-80 cursor-pointer"
                            title="Delete section"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {sec.items.length === 0 ? (
                          <div className="text-[11px] px-1" style={{ color: "var(--m-muted)" }}>
                            Empty section — add items using the form above.
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {sec.items.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between gap-2 text-xs px-2 py-1 rounded mayra-card"
                              >
                                <span className="truncate">
                                  <strong>{it.label}</strong>{" "}
                                  <span className="opacity-70">
                                    ({it.kind}: {it.target})
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateStudio({
                                      ...studio,
                                      customSections: customSections.map((s) =>
                                        s.id === sec.id
                                          ? { ...s, items: s.items.filter((x) => x.id !== it.id) }
                                          : s
                                      ),
                                    })
                                  }
                                  className="text-rose-400 cursor-pointer p-0.5"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
