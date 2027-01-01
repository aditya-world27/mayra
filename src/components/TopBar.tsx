import React, { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  Check,
  CheckCheck,
  ChevronDown,
  Clipboard,
  Download,
  FileDown,
  Ghost,
  HelpCircle,
  Laptop,
  LogIn,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  OctagonX,
  Palette,
  Play,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import {
  CustomNotificationAlert,
  HackerAccentId,
  NotificationInboxItem,
  NotificationSettings,
  PageId,
  SettingsCategoryId,
  StudioConfig,
  ThemeId,
  UserAccount,
} from "../types/mayra";
import {
  CLASSIC_THEME_IDS,
  FEATURED_THEME_IDS,
  THEME_DEFINITIONS,
} from "../styles/themes";
import { useAuth } from "../lib/authContext";
import { isCapacitorNative } from "../lib/mobileRuntime";
import {
  desktopBridge,
  useDesktopBridgeStatus,
} from "../lib/desktopBridge";
import { CustomNotificationsPanel } from "./CustomNotificationsPanel";

interface TopBarProps {
  studio: StudioConfig;
  activePage?: PageId;
  onSelectTheme: (theme: ThemeId, preferredMode?: "dark" | "light") => void;
  onSelectHackerAccent: (accent: HackerAccentId) => void;
  onToggleLightDark: () => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onDownloadZip: () => void;
  recentEvents: string[];
  onClearEvents: () => void;
  notificationsPrefs?: NotificationSettings;
  onUpdateNotificationsPrefs?: (next: NotificationSettings) => void;
  onTestNotification?: (alert: CustomNotificationAlert) => void;
  notificationInbox?: NotificationInboxItem[];
  onMarkNotificationRead?: (id: string, read?: boolean) => void;
  onMarkAllNotificationsRead?: () => void;
  onDismissNotification?: (id: string) => void;
  onOpenMobileMenu?: () => void;
  account?: UserAccount | null;
  onNavigate?: (page: PageId) => void;
  onOpenSettingsTab?: (tab: SettingsCategoryId) => void;
  onOpenAuthModal?: (initialMode?: "login" | "register" | "verify") => void;
  onOpenScreenContext?: () => void;
  onOpenClipboardTools?: () => void;
  onOpenAgentMode?: () => void;
  hauntedMode?: boolean;
  onToggleHauntedMode?: () => void;
  weatherControl?: React.ReactNode;
}

const TOTAL_THEME_COUNT = FEATURED_THEME_IDS.length + CLASSIC_THEME_IDS.length;

const TOP_NAV_LINKS: Array<{ id: PageId; label: string }> = [
  { id: "dashboard", label: "Dashboard" },
  { id: "chat", label: "Chat" },
  { id: "voice", label: "Voice" },
  { id: "linux", label: "Control" },
  { id: "agents_hub", label: "Agents" },
];

export const TopBar: React.FC<TopBarProps> = ({
  studio,
  activePage,
  onSelectTheme,
  onSelectHackerAccent,
  onToggleLightDark,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  searchInputRef,
  isFullscreen,
  onToggleFullscreen,
  onDownloadZip,
  recentEvents,
  onClearEvents,
  notificationsPrefs,
  onUpdateNotificationsPrefs,
  onTestNotification,
  notificationInbox = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onDismissNotification,
  onOpenMobileMenu,
  account,
  onNavigate,
  onOpenSettingsTab,
  onOpenAuthModal,
  onOpenScreenContext,
  onOpenClipboardTools,
  onOpenAgentMode,
  hauntedMode = false,
  onToggleHauntedMode,
  weatherControl,
}) => {
  const { signOutUser, getAuthHeaders } = useAuth();
  const [themeOpen, setThemeOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<"inbox" | "alerts" | "activity">("inbox");
  const [inboxReadFilter, setInboxReadFilter] = useState<"all" | "unread">("all");
  const [inboxCategoryFilter, setInboxCategoryFilter] = useState<string>("all");
  const [inboxPriorityFilter, setInboxPriorityFilter] = useState<"all" | "urgent">("all");
  const [accountOpen, setAccountOpen] = useState(false);
  const desktopSnap = useDesktopBridgeStatus();

  const activeInboxItems = notificationInbox.filter((n) => !n.dismissed);
  const unreadInboxCount = activeInboxItems.filter((n) => !n.read).length;
  const filteredInboxItems = activeInboxItems.filter((n) => {
    if (inboxReadFilter === "unread" && n.read) return false;
    if (inboxCategoryFilter !== "all" && n.category !== inboxCategoryFilter) return false;
    if (inboxPriorityFilter === "urgent" && n.priority !== "urgent") return false;
    return true;
  });

  const activeDef = THEME_DEFINITIONS[studio.theme] || THEME_DEFINITIONS["velvet-sphere"];
  const headerH = Math.max(48, Math.min(84, studio.headerHeightPx ?? 56));
  const headerStyle = studio.headerStyle || "glass";

  const handleExportAccountJson = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/account/export", { credentials: "include", headers });
      if (!res.ok) return;
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mayra-backup-${account?.email?.split("@")[0] || "account"}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore export error
    }
  };

  return (
    <header
      className={`flex items-center justify-between gap-2.5 z-30 relative shrink-0 ${
        headerStyle === "solid"
          ? "mayra-panel px-3.5"
          : headerStyle === "glass"
            ? "px-1.5"
            : "px-0"
      }`}
      style={{ minHeight: `${headerH}px` }}
    >
      {/* Left: Mobile Menu + Refined Search Pill */}
      <div className="flex items-center gap-2 flex-1 max-w-xs xl:max-w-sm min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="mayra-btn-icon w-9 h-9 flex items-center justify-center lg:hidden cursor-pointer shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
          </button>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="mayra-input flex-1 px-3.5 h-9 flex items-center gap-2 min-w-0"
          style={{ borderRadius: "9999px" }}
        >
          <Search className="w-3.5 h-3.5 shrink-0 opacity-75" style={{ color: "var(--m-accent)" }} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search or ask MAYRA..."
            className="bg-transparent w-full text-xs focus:outline-none min-w-0 placeholder:opacity-65"
          />
          <kbd
            className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono-tabular rounded shrink-0 opacity-60"
            style={{ backgroundColor: "var(--m-hover)", color: "var(--m-text)" }}
          >
            ⌘K
          </kbd>
        </form>
      </div>

      {/* Center: Assessor-Inspired Minimal Navigation Links (Desktop) */}
      {onNavigate && (
        <nav
          aria-label="Quick navigation"
          className="hidden xl:flex items-center gap-1 px-1.5 py-1 rounded-full border shrink-0"
          style={{
            borderColor: "var(--m-border)",
            backgroundColor: "var(--m-card)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
          }}
        >
          {TOP_NAV_LINKS.map((link) => {
            const isActive = activePage === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.id)}
                className="relative px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5"
                style={{
                  color: isActive ? "var(--m-text)" : "var(--m-muted)",
                  backgroundColor: isActive ? "var(--m-accent-soft)" : "transparent",
                }}
              >
                {isActive && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: "var(--m-accent)" }}
                  />
                )}
                <span>{link.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Right: Theme, Ghost Mode, Helper, Emergency Stop, Primary CTA, Account & Icons */}
      <div className="flex items-center gap-1.5 shrink-0 relative">
        {/* Theme Selector */}
        <button
          type="button"
          onClick={() => {
            setThemeOpen((o) => !o);
            setNotifOpen(false);
            setAccountOpen(false);
          }}
          className="mayra-btn-glass h-9 px-3 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          title="Change visual theme"
        >
          <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
          <span className="hidden 2xl:inline text-[11px] font-medium">{activeDef.name}</span>
          <ChevronDown className="w-3 h-3 opacity-65 shrink-0" />
        </button>

        {studio.theme === "ethical-hacker" && (
          <div className="mayra-seg-wrap hidden sm:flex items-center gap-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => onSelectHackerAccent("red-green")}
              className="mayra-seg-btn px-2 py-1 font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor:
                  studio.hackerAccent === "red-green" ? "var(--m-accent-soft)" : "transparent",
                color: studio.hackerAccent === "red-green" ? "var(--m-accent)" : "var(--m-muted)",
              }}
            >
              R+G
            </button>
            <button
              type="button"
              onClick={() => onSelectHackerAccent("blue-red")}
              className="mayra-seg-btn px-2 py-1 font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor:
                  studio.hackerAccent === "blue-red" ? "var(--m-accent-soft)" : "transparent",
                color: studio.hackerAccent === "blue-red" ? "var(--m-accent)" : "var(--m-muted)",
              }}
            >
              B+R
            </button>
          </div>
        )}

        {themeOpen && (
          <div className="absolute top-full right-0 mt-2 w-80 max-h-[75vh] overflow-y-auto mayra-panel p-3 space-y-2.5 z-50">
            <div className="px-1.5 py-1 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>
                  Appearance
                </div>
                <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                  {TOTAL_THEME_COUNT} curated themes
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleLightDark}
                className="mayra-btn-glass px-3 py-1 text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                title="Switch Light / Dark Mode"
              >
                {studio.isLight ? (
                  <>
                    <Sun className="w-3 h-3 text-amber-500" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1">
              <div className="px-1.5 pt-0.5 text-[10px] font-medium" style={{ color: "var(--m-muted)" }}>
                Signature Collection ({FEATURED_THEME_IDS.length})
              </div>
              {FEATURED_THEME_IDS.map((id) => {
                const def = THEME_DEFINITIONS[id];
                const active = studio.theme === id;
                const previewMode = active
                  ? studio.isLight
                    ? "light"
                    : "dark"
                  : def.preferredMode || (studio.isLight ? "light" : "dark");
                const pal = previewMode === "light" ? def.light : def.dark;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSelectTheme(id, def.preferredMode);
                      setThemeOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-left transition-all cursor-pointer border rounded-xl"
                    style={{
                      backgroundColor: active ? "var(--m-accent-soft)" : "transparent",
                      borderColor: active ? "var(--m-accent)" : "transparent",
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg shrink-0 border border-white/15 shadow-inner"
                        style={{
                          background: pal.canvasBackground || pal.bgCanvas,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold truncate">{def.name}</span>
                          {def.mood && (
                            <span
                              className="text-[10px] truncate opacity-75"
                              style={{ color: "var(--m-accent)" }}
                            >
                              · {def.mood}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                          {def.subtitle}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
              <div className="px-1.5 text-[10px] font-medium" style={{ color: "var(--m-muted)" }}>
                Classic Themes ({CLASSIC_THEME_IDS.length})
              </div>
              {CLASSIC_THEME_IDS.map((id) => {
                const def = THEME_DEFINITIONS[id];
                const active = studio.theme === id;
                const pal = studio.isLight ? def.light : def.dark;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSelectTheme(id, def.preferredMode);
                      setThemeOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 text-left transition-all cursor-pointer border rounded-xl"
                    style={{
                      backgroundColor: active ? "var(--m-accent-soft)" : "transparent",
                      borderColor: active ? "var(--m-accent)" : "transparent",
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full shrink-0 border border-white/15"
                        style={{
                          background: `linear-gradient(135deg, ${pal.bgCanvas} 0%, ${def.badgeColor} 100%)`,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{def.name}</div>
                        <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                          {def.subtitle}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Light / Dark Toggle */}
        <button
          type="button"
          onClick={onToggleLightDark}
          className="mayra-btn-icon w-9 h-9 hidden sm:flex items-center justify-center cursor-pointer shrink-0"
          title={studio.isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
          aria-label="Toggle light and dark mode"
        >
          {studio.isLight ? (
            <Moon className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-300" />
          )}
        </button>

        {onToggleHauntedMode && (
          <button
            type="button"
            onClick={onToggleHauntedMode}
            className={`h-9 px-3 flex items-center gap-1.5 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 rounded-full border transition-all ${
              hauntedMode ? "haunted-btn-active" : "mayra-btn-glass"
            }`}
            style={
              hauntedMode
                ? {
                    backgroundColor: "rgba(185, 28, 52, 0.25)",
                    borderColor: "rgba(244, 63, 94, 0.55)",
                    color: "#ffe4e6",
                  }
                : undefined
            }
            title={
              hauntedMode
                ? "Exit Ghost Mode and restore normal voice & UI"
                : "Enable Ghost Mode (cinematic dark look & voice)"
            }
          >
            <Ghost
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: hauntedMode ? "#fda4af" : "var(--m-accent)" }}
            />
            <span className="hidden lg:inline">{hauntedMode ? "Normal" : "Ghost"}</span>
          </button>
        )}

        {/* Desktop Helper Status & Controls */}
        {!isCapacitorNative() && (
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onOpenSettingsTab) {
                  onOpenSettingsTab("desktop_automation");
                } else {
                  onNavigate?.("settings");
                }
              }}
              className="mayra-btn-glass h-9 px-3 flex items-center gap-1.5 text-[11px] cursor-pointer whitespace-nowrap shrink-0"
              title={
                desktopSnap.status === "connected"
                  ? "Kali Desktop Helper Connected (127.0.0.1:8765)"
                  : desktopSnap.status === "stopped"
                    ? "Desktop Bridge Stopped via Emergency Stop"
                    : desktopSnap.status === "unauthorized"
                      ? "Desktop Helper Token Required or Invalid"
                      : "Kali Desktop Helper Offline (Click to configure)"
              }
            >
              <Laptop className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    desktopSnap.status === "connected"
                      ? "#22c55e"
                      : desktopSnap.status === "stopped"
                        ? "#f43f5e"
                        : desktopSnap.status === "unauthorized"
                          ? "#f59e0b"
                          : "#64748b",
                }}
              />
              <span className="hidden 2xl:inline">
                {desktopSnap.status === "connected"
                  ? "Helper"
                  : desktopSnap.status === "stopped"
                    ? "Stopped"
                    : desktopSnap.status === "unauthorized"
                      ? "Token"
                      : "Offline"}
              </span>
            </button>

            {desktopSnap.status === "connected" && onOpenScreenContext && (
              <button
                type="button"
                onClick={onOpenScreenContext}
                className="mayra-btn-icon w-9 h-9 flex items-center justify-center cursor-pointer shrink-0"
                style={
                  desktopSnap.health?.screen_context_enabled
                    ? { borderColor: "rgba(244, 63, 94, 0.55)", color: "#fda4af" }
                    : undefined
                }
                title="Screen Context & Region Vision"
              >
                <Monitor
                  className="w-3.5 h-3.5"
                  style={{
                    color: desktopSnap.health?.screen_context_enabled
                      ? "#fb7185"
                      : "var(--m-accent)",
                  }}
                />
              </button>
            )}

            {desktopSnap.status === "connected" && onOpenClipboardTools && (
              <button
                type="button"
                onClick={onOpenClipboardTools}
                className="mayra-btn-icon w-9 h-9 flex items-center justify-center cursor-pointer shrink-0"
                title="Kali Clipboard Tools & Secret-Filtered History"
              >
                <Clipboard className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              </button>
            )}

            {desktopSnap.status === "connected" && onOpenAgentMode && (
              <button
                type="button"
                onClick={onOpenAgentMode}
                className="mayra-btn-icon w-9 h-9 flex items-center justify-center cursor-pointer shrink-0"
                title="MAYRA Agent Mode: Multi-Step Planner, Tier 2 Confirm & Undo"
              >
                <Bot className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              </button>
            )}

            {desktopSnap.emergencyStopped ? (
              <button
                type="button"
                onClick={() => void desktopBridge.resume()}
                className="mayra-btn-glass h-9 px-3 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
                title="Resume Desktop Helper Bridge"
              >
                <Play className="w-3 h-3" />
                <span>Resume</span>
              </button>
            ) : (desktopSnap.status === "connected" || Boolean(desktopSnap.token)) && (
              <button
                type="button"
                onClick={() => desktopBridge.emergencyStop()}
                className="mayra-btn-danger h-9 px-3 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Emergency Stop: Immediately disable Kali desktop control"
              >
                <OctagonX className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Stop</span>
              </button>
            )}
          </div>
        )}

        {weatherControl}

        <button
          type="button"
          onClick={() => {
            setNotifOpen((o) => !o);
            setThemeOpen(false);
            setAccountOpen(false);
          }}
          className="mayra-btn-icon w-9 h-9 flex items-center justify-center cursor-pointer relative shrink-0"
          title="Notifications Inbox, Custom Alerts & Activity Log"
          aria-label="Open notifications center"
        >
          <Bell className="w-4 h-4" />
          {(unreadInboxCount > 0 || recentEvents.length > 0) && (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center font-mono-tabular shadow"
              style={{ backgroundColor: unreadInboxCount > 0 ? "var(--m-accent)" : "#64748b" }}
            >
              {unreadInboxCount > 0 ? Math.min(unreadInboxCount, 99) : Math.min(recentEvents.length, 9)}
            </span>
          )}
        </button>

        {notifOpen && (
          <div className="absolute top-full right-0 mt-2 w-[26rem] max-w-[94vw] mayra-panel p-3.5 space-y-3 z-50">
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: "var(--m-border)" }}>
              <div className="mayra-seg-wrap flex items-center gap-0.5 text-[11px]">
                {(
                  [
                    { id: "inbox", label: `Inbox (${unreadInboxCount})` },
                    { id: "alerts", label: "Alerts" },
                    { id: "activity", label: `Log (${recentEvents.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setNotifTab(t.id)}
                    className={`mayra-seg-btn px-2.5 py-1 font-semibold cursor-pointer whitespace-nowrap ${
                      notifTab === t.id ? "mayra-btn-primary" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="mayra-btn-icon w-7 h-7 flex items-center justify-center cursor-pointer"
                aria-label="Close notifications"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {notifTab === "inbox" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInboxReadFilter(inboxReadFilter === "all" ? "unread" : "all")}
                      className="mayra-btn-glass px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
                    >
                      {inboxReadFilter === "unread" ? "Unread Only" : "All"}
                    </button>
                    <select
                      value={inboxCategoryFilter}
                      onChange={(e) => setInboxCategoryFilter(e.target.value)}
                      className="mayra-input px-2 py-1 text-[10px]"
                      aria-label="Filter notification category"
                    >
                      <option value="all">All Categories</option>
                      <option value="task">Tasks</option>
                      <option value="routine">Routines</option>
                      <option value="project">Projects</option>
                      <option value="custom">Custom</option>
                      <option value="system">System</option>
                      <option value="security">Security</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setInboxPriorityFilter(inboxPriorityFilter === "all" ? "urgent" : "all")
                      }
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer ${
                        inboxPriorityFilter === "urgent" ? "mayra-btn-primary" : "mayra-btn-glass"
                      }`}
                    >
                      {inboxPriorityFilter === "urgent" ? "Urgent" : "Any"}
                    </button>
                  </div>
                  {unreadInboxCount > 0 && onMarkAllNotificationsRead && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark all read</span>
                    </button>
                  )}
                </div>

                {filteredInboxItems.length === 0 ? (
                  <p className="text-xs py-5 text-center" style={{ color: "var(--m-muted)" }}>
                    {activeInboxItems.length === 0
                      ? "Your notification inbox is clear."
                      : "No notifications match these filters."}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                    {filteredInboxItems.map((item) => (
                      <div
                        key={item.id}
                        className={`mayra-card p-2.5 space-y-1 transition-opacity ${
                          item.read ? "opacity-70" : ""
                        }`}
                        style={!item.read ? { borderColor: "var(--m-accent)" } : undefined}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold">
                              {item.priority === "urgent" && (
                                <span className="text-rose-400 uppercase font-mono-tabular">Urgent ·</span>
                              )}
                              <span className="truncate">{item.title}</span>
                            </div>
                            <div className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                              {item.category} · {new Date(item.createdAt).toLocaleTimeString()}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onMarkNotificationRead && (
                              <button
                                type="button"
                                onClick={() => onMarkNotificationRead(item.id, !item.read)}
                                className="p-1 opacity-75 hover:opacity-100 cursor-pointer"
                                title={item.read ? "Mark as unread" : "Mark as read"}
                              >
                                <Check className="w-3.5 h-3.5" style={{ color: item.read ? "var(--m-muted)" : "var(--m-accent)" }} />
                              </button>
                            )}
                            {onDismissNotification && (
                              <button
                                type="button"
                                onClick={() => onDismissNotification(item.id)}
                                className="p-1 opacity-65 hover:text-rose-400 cursor-pointer"
                                title="Dismiss"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-[11px] leading-snug" style={{ color: "var(--m-muted)" }}>
                          {item.message}
                        </p>
                        {item.targetPage && onNavigate && (
                          <button
                            type="button"
                            onClick={() => {
                              onMarkNotificationRead?.(item.id, true);
                              onNavigate(item.targetPage!);
                              setNotifOpen(false);
                            }}
                            className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                            style={{ color: "var(--m-accent)" }}
                          >
                            <span>Open {item.targetPage.replace("_", " ")}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {notifTab === "alerts" && (
              <div>
                {notificationsPrefs && onUpdateNotificationsPrefs ? (
                  <CustomNotificationsPanel
                    compact
                    notificationsPrefs={notificationsPrefs}
                    onUpdateNotificationsPrefs={onUpdateNotificationsPrefs}
                    onTestNotification={onTestNotification}
                  />
                ) : (
                  <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                    Custom alert settings unavailable.
                  </p>
                )}
              </div>
            )}

            {notifTab === "activity" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Recent Activity</span>
                  {recentEvents.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearEvents}
                      className="text-[11px] font-medium cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                {recentEvents.length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--m-muted)" }}>
                    Auto-saved memories and app actions will appear here.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {recentEvents.map((ev, i) => (
                      <div key={i} className="mayra-card px-2.5 py-2 text-[11px] leading-snug">
                        {ev}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate("help")}
            className="mayra-btn-icon w-9 h-9 hidden sm:flex items-center justify-center cursor-pointer shrink-0"
            title="Help, Feedback & Support"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onDownloadZip}
          className="mayra-btn-icon w-9 h-9 hidden md:flex items-center justify-center cursor-pointer shrink-0"
          title="Download Complete Project ZIP"
        >
          <Download className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="mayra-btn-icon w-9 h-9 hidden sm:flex items-center justify-center cursor-pointer shrink-0"
          title="Toggle Fullscreen"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Account Menu */}
        {account && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setAccountOpen((o) => !o);
                setThemeOpen(false);
                setNotifOpen(false);
              }}
              className="mayra-btn-glass h-9 pl-1.5 pr-2.5 flex items-center gap-2 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              title="Account Menu"
            >
              {account.photoUrl ? (
                <img
                  src={account.photoUrl}
                  alt={account.displayName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover border"
                  style={{ borderColor: "var(--m-accent)" }}
                />
              ) : (
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                  style={{ background: "var(--m-btn-bg)" }}
                >
                  {(account.displayName || account.email || "U")[0].toUpperCase()}
                </span>
              )}
              <span className="hidden xl:inline max-w-[96px] truncate">{account.displayName}</span>
              <ChevronDown className="w-3 h-3 opacity-65" />
            </button>

            {accountOpen && (
              <div className="absolute top-full right-0 mt-2 w-68 mayra-panel p-2.5 space-y-1.5 z-50">
                <div className="mayra-card p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{account.displayName}</span>
                    <span
                      className="text-[10px] font-semibold uppercase shrink-0"
                      style={{ color: "var(--m-accent)" }}
                    >
                      {account.role}
                    </span>
                  </div>
                  <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                    {account.email}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[10px]">
                    <span className={account.emailVerified ? "text-emerald-400" : "text-amber-400"}>
                      {account.emailVerified ? "Email Verified" : "Verification Pending"}
                    </span>
                    {!account.emailVerified && onOpenAuthModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onOpenAuthModal("verify");
                        }}
                        className="underline font-semibold cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        Verify now
                      </button>
                    )}
                  </div>
                  {account.deletionRequestedAt && (
                    <div className="text-[10px] text-rose-400 flex items-center gap-1 pt-0.5">
                      <ShieldAlert className="w-3 h-3" />
                      <span>Deletion request pending</span>
                    </div>
                  )}
                </div>

                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onNavigate("profile");
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 hover:bg-white/5 cursor-pointer text-left"
                  >
                    <UserIcon className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>Profile</span>
                  </button>
                )}

                {onOpenSettingsTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenSettingsTab("usage");
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 hover:bg-white/5 cursor-pointer text-left"
                  >
                    <BarChart3 className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>Usage &amp; Quotas</span>
                  </button>
                )}

                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onNavigate("settings");
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 hover:bg-white/5 cursor-pointer text-left"
                  >
                    <Settings className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                    <span>Account Settings</span>
                  </button>
                )}

                {account.role === "admin" && onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onNavigate("admin");
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 hover:bg-white/5 cursor-pointer text-left font-semibold"
                    style={{ color: "var(--m-accent)" }}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Admin Control Center</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    void handleExportAccountJson();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 hover:bg-white/5 cursor-pointer text-left"
                >
                  <FileDown className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                  <span>Export Account JSON</span>
                </button>

                <div className="pt-1 border-t" style={{ borderColor: "var(--m-border)" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      void signOutUser();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 text-rose-400 hover:bg-rose-500/10 cursor-pointer text-left font-semibold"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Signature Primary CTA Button (Assessor Rose-Magenta Pill) */}
        {!account && onOpenAuthModal ? (
          <button
            type="button"
            onClick={() => onOpenAuthModal("login")}
            className="mayra-btn-primary h-9 px-4 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="Sign In or Create Account"
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Sign In</span>
          </button>
        ) : onNavigate ? (
          <button
            type="button"
            onClick={() => onNavigate("chat")}
            className="mayra-btn-primary h-9 px-4 hidden sm:flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="Open Active Chat"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>New Chat</span>
          </button>
        ) : null}
      </div>
    </header>
  );
};
