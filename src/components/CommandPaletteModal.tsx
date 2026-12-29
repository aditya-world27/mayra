import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AudioLines,
  Blocks,
  Brain,
  CalendarCheck,
  Command,
  FolderKanban,
  LayoutGrid,
  MapPin,
  MessageSquare,
  Plug,
  Puzzle,
  Search,
  Settings,
  Sparkles,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import { ChatSession, PageId, ProjectItem } from "../types/mayra";
import { getAllPlugins, getPluginStatus } from "../plugins/registry";
import { isPluginEnabled, usePluginStore } from "../plugins/store";

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
  onAskMayra: (prompt: string) => void;
  sessions?: ChatSession[];
  projects?: ProjectItem[];
  onSelectSession?: (session: ChatSession) => void;
  onCreateQuickTask?: (title: string) => void;
  onLaunchDesktopApp?: (appName: string) => void;
}

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  group: "Chats" | "Projects" | "Plugins" | "Pages" | "Desktop Apps" | "Quick Actions";
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  onSelect: () => void;
}

const DESKTOP_QUICK_APPS = [
  { id: "terminal", label: "Launch Kali Terminal", subtitle: "Open desktop terminal window" },
  { id: "vscode", label: "Launch VS Code", subtitle: "Open code editor on desktop" },
  { id: "firefox", label: "Launch Firefox Browser", subtitle: "Open desktop web browser" },
  { id: "files", label: "Launch File Manager", subtitle: "Open Linux desktop files" },
];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onNavigate,
  onAskMayra,
  sessions = [],
  projects = [],
  onSelectSession,
  onCreateQuickTask,
  onLaunchDesktopApp,
}) => {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pluginState = usePluginStore();

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 25);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    void pluginState;
    const allPlugins = getAllPlugins();
    const list: PaletteItem[] = [
      {
        id: "nav-system-center",
        label: "11. System, Health & Security Center",
        subtitle: "Provider health, token analytics, jobs, error recovery & approvals",
        group: "Pages",
        icon: Activity,
        onSelect: () => {
          onNavigate("system_center");
          onClose();
        },
      },
      {
        id: "nav-plugins",
        label: "Open Plugins Manager",
        subtitle: "Manage, customize & configure all plugins",
        group: "Pages",
        icon: Plug,
        onSelect: () => {
          onNavigate("plugins");
          onClose();
        },
      },
      {
        id: "nav-commands",
        label: "Open 10. Command Center",
        subtitle: "App launcher & terminal shortcuts",
        group: "Pages",
        icon: Zap,
        onSelect: () => {
          onNavigate("commands");
          onClose();
        },
      },
      {
        id: "nav-dashboard",
        label: "Dashboard",
        subtitle: "Main command view",
        group: "Pages",
        icon: LayoutGrid,
        onSelect: () => {
          onNavigate("dashboard");
          onClose();
        },
      },
      {
        id: "nav-chat",
        label: "Active Chat",
        subtitle: "Open AI conversation",
        group: "Pages",
        icon: MessageSquare,
        onSelect: () => {
          onNavigate("chat");
          onClose();
        },
      },
      {
        id: "nav-voice",
        label: "Voice Mode",
        subtitle: "Hands-free Hinglish/English/Japanese voice",
        group: "Pages",
        icon: AudioLines,
        onSelect: () => {
          onNavigate("voice");
          onClose();
        },
      },
      {
        id: "nav-integrations",
        label: "Integrations (Google Workspace Hub)",
        subtitle: "Workspace Hub & saved contacts",
        group: "Pages",
        icon: Blocks,
        onSelect: () => {
          onNavigate("integrations");
          onClose();
        },
      },
      {
        id: "nav-memory",
        label: "Memory",
        subtitle: "Saved facts & preferences",
        group: "Pages",
        icon: Brain,
        onSelect: () => {
          onNavigate("memory");
          onClose();
        },
      },
      {
        id: "nav-map",
        label: "Maps & Places",
        subtitle: "Interactive maps search",
        group: "Pages",
        icon: MapPin,
        onSelect: () => {
          onNavigate("map");
          onClose();
        },
      },
      {
        id: "nav-activity",
        label: "03. Smart Activity",
        subtitle: "Unified execution & workspace activity log",
        group: "Pages",
        icon: Activity,
        onSelect: () => {
          onNavigate("activity");
          onClose();
        },
      },
      {
        id: "nav-settings",
        label: "Settings",
        subtitle: "Providers, appearance, shortcuts & security",
        group: "Pages",
        icon: Settings,
        onSelect: () => {
          onNavigate("settings");
          onClose();
        },
      },
    ];

    if (onSelectSession) {
      for (const s of sessions.filter((x) => !x.deletedAt).slice(0, 30)) {
        const msgSnippet =
          s.lastMessagePreview ||
          s.messages[s.messages.length - 1]?.content?.slice(0, 90) ||
          "Empty chat";
        list.push({
          id: `chat-${s.id}`,
          label: s.title,
          subtitle: `${s.messages.length} msgs · ${msgSnippet}`,
          group: "Chats",
          icon: MessageSquare,
          onSelect: () => {
            onSelectSession(s);
            onClose();
          },
        });
      }
    }

    for (const p of projects) {
      list.push({
        id: `proj-${p.id}`,
        label: `Project: ${p.title}`,
        subtitle: `${p.stack} · ${p.description}`,
        group: "Projects",
        icon: FolderKanban,
        onSelect: () => {
          onNavigate("projects");
          onClose();
        },
      });
    }

    if (onLaunchDesktopApp) {
      for (const app of DESKTOP_QUICK_APPS) {
        list.push({
          id: `app-${app.id}`,
          label: app.label,
          subtitle: app.subtitle,
          group: "Desktop Apps",
          icon: Terminal,
          onSelect: () => {
            onLaunchDesktopApp(app.id);
            onClose();
          },
        });
      }
    }

    for (const p of allPlugins) {
      const enabled = isPluginEnabled(p.id, p.defaultEnabled ?? true);
      const st = getPluginStatus(p).status;
      list.push({
        id: `plug-${p.id}`,
        label: `@${p.id} · ${p.name}`,
        subtitle: `${enabled ? st : "disabled"} — ${p.description}`,
        group: "Plugins",
        icon: p.id === "desktop" ? Terminal : Puzzle,
        onSelect: () => {
          if (p.pageId) {
            onNavigate(p.pageId);
          } else {
            onNavigate("plugins");
          }
          onClose();
        },
      });
    }

    return list;
  }, [pluginState, sessions, projects, onSelectSession, onLaunchDesktopApp, onNavigate, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    if (q.startsWith("!task ")) return [];
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.subtitle.toLowerCase().includes(q) ||
        it.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  if (!open) return null;

  const trimmedQuery = query.trim();
  const quickTaskTitle = trimmedQuery.toLowerCase().startsWith("!task ")
    ? trimmedQuery.slice(6).trim()
    : trimmedQuery;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-16 p-4"
      onClick={onClose}
    >
      <div
        className="mayra-panel w-full max-w-xl overflow-hidden shadow-2xl border"
        style={{ borderColor: "var(--m-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3 border-b flex items-center gap-2.5" style={{ borderColor: "var(--m-border)" }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (trimmedQuery.toLowerCase().startsWith("!task ") && quickTaskTitle && onCreateQuickTask) {
                  onCreateQuickTask(quickTaskTitle);
                  onClose();
                } else if (filtered[selectedIdx]) {
                  filtered[selectedIdx].onSelect();
                } else if (trimmedQuery) {
                  onAskMayra(trimmedQuery);
                  onClose();
                }
              }
            }}
            placeholder="Search chats, plugins, projects, !task <title>, or ask MAYRA..."
            className="bg-transparent text-sm w-full focus:outline-none"
          />
          <span className="px-1.5 py-0.5 rounded mayra-card text-[10px] font-mono-tabular shrink-0">
            ESC
          </span>
          <button type="button" onClick={onClose} className="p-1 opacity-75 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === selectedIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onSelect}
                onMouseEnter={() => setSelectedIdx(idx)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left cursor-pointer border transition-colors ${
                  active ? "mayra-card" : "border-transparent hover:bg-white/5"
                }`}
                style={active ? { borderColor: "var(--m-accent)" } : undefined}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{item.label}</div>
                    <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded mayra-panel shrink-0" style={{ color: "var(--m-muted)" }}>
                  {item.group}
                </span>
              </button>
            );
          })}

          {trimmedQuery && onCreateQuickTask && quickTaskTitle && (
            <button
              type="button"
              onClick={() => {
                onCreateQuickTask(quickTaskTitle);
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left mayra-panel hover:opacity-95 cursor-pointer border"
              style={{ borderColor: "var(--m-border)" }}
            >
              <CalendarCheck className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">Create Quick Task: "{quickTaskTitle}"</div>
                <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                  Adds directly to 01. My Day daily routines
                </div>
              </div>
            </button>
          )}

          {trimmedQuery && (
            <button
              type="button"
              onClick={() => {
                onAskMayra(trimmedQuery);
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left mayra-panel hover:opacity-95 cursor-pointer border"
              style={{ borderColor: "var(--m-border)" }}
            >
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">Ask MAYRA: "{trimmedQuery}"</div>
                <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                  Send directly to Active Chat (supports @gmail, @calendar, @drive, @tasks, @desktop)
                </div>
              </div>
            </button>
          )}
        </div>

        <div className="px-3 py-2 border-t flex items-center justify-between text-[10px]" style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}>
          <span className="flex items-center gap-1">
            <Command className="w-3 h-3" /> ↑/↓ &amp; Enter · Try !task Buy milk
          </span>
          <span>Tip: type @plugin in chat</span>
        </div>
      </div>
    </div>
  );
};
