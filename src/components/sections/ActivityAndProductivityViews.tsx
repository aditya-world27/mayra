import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Calendar,
  Clipboard,
  Clock,
  Copy,
  FileText,
  FolderOpen,
  MessageSquare,
  Pause,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  Terminal,
  Timer,
  Trash2,
  Workflow,
} from "lucide-react";
import {
  ActivityLogItem,
  ChatSession,
  DailyRoutineTask,
  PageId,
  ProductivityState,
  VaultState,
} from "../../types/mayra";

interface SmartActivityViewProps {
  activities: ActivityLogItem[];
  sessions: ChatSession[];
  onLoadSession: (s: ChatSession) => void;
  onNavigate: (page: PageId) => void;
  onClearActivities: () => void;
}

export const SmartActivityView: React.FC<SmartActivityViewProps> = ({
  activities,
  sessions,
  onLoadSession,
  onNavigate,
  onClearActivities,
}) => {
  const [filterKind, setFilterKind] = useState<"all" | ActivityLogItem["kind"]>("all");
  const [query, setQuery] = useState("");

  const combinedFeed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activities.filter((item) => {
      if (filterKind !== "all" && item.kind !== filterKind) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
      );
    });
  }, [activities, filterKind, query]);

  const kindIcon = (kind: ActivityLogItem["kind"]) => {
    if (kind === "chat") return MessageSquare;
    if (kind === "file") return FolderOpen;
    if (kind === "command") return Terminal;
    if (kind === "automation") return Workflow;
    return Activity;
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Activity className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>03. Smart Activity — Chats, Files &amp; Command History</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Unified timeline of conversations, file operations, executed commands, and automation runs.
          </p>
        </div>
        {activities.length > 0 && (
          <button
            type="button"
            onClick={onClearActivities}
            className="mayra-card px-3 py-1.5 text-xs font-semibold text-rose-400 cursor-pointer"
          >
            Clear Timeline
          </button>
        )}
      </div>

      {/* Filter + Search Bar */}
      <div className="mayra-card p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "chat", "command", "file", "automation", "system"] as const).map((k) => {
            const active = filterKind === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setFilterKind(k)}
                className={`px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer border whitespace-nowrap ${
                  active ? "mayra-accent-btn" : "mayra-panel"
                }`}
                style={{ borderColor: active ? "var(--m-accent)" : "var(--m-border)" }}
              >
                {k}
              </button>
            );
          })}
        </div>

        <div className="mayra-input px-3 py-1.5 flex items-center gap-2 min-w-[210px] flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-muted)" }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter activity log..."
            className="bg-transparent text-xs w-full focus:outline-none"
          />
        </div>
      </div>

      {/* Two-Column Activity Stream + Recent Chats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-2">
          <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
            Activity Log ({combinedFeed.length})
          </div>
          {combinedFeed.length === 0 ? (
            <div className="mayra-card p-6 text-xs text-center space-y-2" style={{ color: "var(--m-muted)" }}>
              <p>No activity recorded for this filter yet. Chat with MAYRA, run a command, or manage files.</p>
              <button
                type="button"
                onClick={() => onNavigate("chat")}
                className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer"
              >
                Open Active Chat
              </button>
            </div>
          ) : (
            combinedFeed.slice(0, 60).map((item) => {
              const Icon = kindIcon(item.kind);
              return (
                <div
                  key={item.id}
                  className="mayra-card p-3 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: "var(--m-accent-soft)", color: "var(--m-accent)" }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.title}</div>
                      <div className="text-[11px] mt-0.5 break-words" style={{ color: "var(--m-muted)" }}>
                        {item.detail}
                      </div>
                      <div className="text-[10px] font-mono-tabular mt-1" style={{ color: "var(--m-muted)" }}>
                        {item.kind.toUpperCase()} · {new Date(item.timestamp).toLocaleString()} ·{" "}
                        <span
                          className={
                            item.status === "ok"
                              ? "text-emerald-400"
                              : item.status === "restricted"
                                ? "text-amber-400"
                                : "text-rose-400"
                          }
                        >
                          {item.status === "ok"
                            ? "Verified"
                            : item.status === "restricted"
                              ? "Restricted"
                              : "Error"}
                        </span>
                      </div>
                    </div>
                  </div>
                  {item.targetPage && (
                    <button
                      type="button"
                      onClick={() => onNavigate(item.targetPage!)}
                      className="mayra-panel px-2.5 py-1 text-[11px] font-semibold shrink-0 cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      Open
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Recent Chat Sessions Column */}
        <div className="space-y-2">
          <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
            Recent Conversations ({sessions.length})
          </div>
          {sessions.length === 0 ? (
            <div className="mayra-card p-4 text-xs" style={{ color: "var(--m-muted)" }}>
              No saved chat sessions yet.
            </div>
          ) : (
            sessions.slice(0, 12).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onLoadSession(s)}
                className="w-full mayra-card mayra-card-interactive p-3 text-left cursor-pointer space-y-1"
              >
                <div className="text-xs font-bold truncate">{s.title}</div>
                <div className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                  {s.messages.length} msgs · {new Date(s.updatedAt).toLocaleDateString()}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface ProductivityCenterViewProps {
  productivity: ProductivityState;
  routines: DailyRoutineTask[];
  onUpdateProductivity: (next: ProductivityState) => void;
  onAskMayra: (prompt: string) => void;
  vault?: VaultState;
  onUpdateVault?: (next: VaultState) => void;
}

export const ProductivityCenterView: React.FC<ProductivityCenterViewProps> = ({
  productivity,
  routines,
  onUpdateProductivity,
  onAskMayra,
  vault,
  onUpdateVault,
}) => {
  const [subTab, setSubTab] = useState<"workspace" | "clipboard" | "meetings">("workspace");
  const [focusMins, setFocusMins] = useState(25);
  const [breakMins, setBreakMins] = useState(5);
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState("16:00");
  const [eventCategory, setEventCategory] = useState<"Work" | "Study" | "Personal">("Study");

  // Clipboard & Snippets state
  const [snipLabel, setSnipLabel] = useState("");
  const [snipContent, setSnipContent] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Meeting Notes state
  const [meetTitle, setMeetTitle] = useState("");
  const [meetDate, setMeetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [meetSummary, setMeetSummary] = useState("");
  const [meetActions, setMeetActions] = useState("");

  const prodRef = useRef(productivity);
  prodRef.current = productivity;

  const playChime = () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch {}
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playChime();
          setRunning(false);
          if (mode === "focus") {
            const p = prodRef.current;
            onUpdateProductivity({
              ...p,
              focusMinutesToday: p.focusMinutesToday + focusMins,
              completedPomodoros: p.completedPomodoros + 1,
            });
            setMode("break");
            return breakMins * 60;
          }
          setMode("focus");
          return focusMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, mode, focusMins, breakMins, onUpdateProductivity]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const totalSec = (mode === "focus" ? focusMins : breakMins) * 60;
  const pct = totalSec > 0 ? Math.round(((totalSec - secondsLeft) / totalSec) * 100) : 0;

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteContent.trim()) return;
    const nextNote = {
      id: `note-${Date.now()}`,
      title: noteTitle.trim() || "Quick Note",
      content: noteContent.trim(),
      updatedAt: new Date().toISOString(),
    };
    onUpdateProductivity({
      ...productivity,
      notes: [nextNote, ...productivity.notes],
    });
    setNoteTitle("");
    setNoteContent("");
  };

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    onUpdateProductivity({
      ...productivity,
      agendaEvents: [
        {
          id: `ev-${Date.now()}`,
          title: eventTitle.trim(),
          date: eventDate,
          timeHHMM: eventTime,
          category: eventCategory,
        },
        ...productivity.agendaEvents,
      ],
    });
    setEventTitle("");
  };

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Timer className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>04. Productivity Center — Pomodoro, Calendar &amp; Notes</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Deep work focus timer, daily schedule agenda, and quick notes synced with MAYRA AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1 mayra-panel p-1">
            {(
              [
                ["workspace", "Workspace"],
                ["clipboard", `Clipboard & Snippets (${vault?.clipboard.length || 0})`],
                ["meetings", `Meeting Notes (${vault?.meetingNotes.length || 0})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  subTab === id ? "mayra-accent-btn" : ""
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="mayra-card px-3 py-1.5 font-mono-tabular">
            <strong>{productivity.completedPomodoros}</strong> sessions ·{" "}
            <strong style={{ color: "var(--m-accent)" }}>{productivity.focusMinutesToday}m</strong> focused
          </div>
        </div>
      </div>

      {subTab === "clipboard" && vault && onUpdateVault && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!snipLabel.trim() || !snipContent.trim()) return;
              onUpdateVault({
                ...vault,
                clipboard: [
                  {
                    id: `clip-${Date.now()}`,
                    label: snipLabel.trim(),
                    content: snipContent.trim(),
                    pinned: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...vault.clipboard,
                ],
              });
              setSnipLabel("");
              setSnipContent("");
            }}
            className="mayra-card p-4 space-y-2.5"
          >
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Clipboard className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Save Clipboard Snippet</span>
            </h3>
            <input
              type="text"
              value={snipLabel}
              onChange={(e) => setSnipLabel(e.target.value)}
              placeholder="Snippet label (e.g. Docker Compose Restart, Greeting)"
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              value={snipContent}
              onChange={(e) => setSnipContent(e.target.value)}
              placeholder="Paste reusable text, command, or template..."
              className="mayra-input w-full px-3 py-1.5 text-xs font-mono-tabular"
            />
            <button type="submit" className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer">
              Save Snippet
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[...vault.clipboard]
              .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
              .map((item) => (
                <div key={item.id} className="mayra-card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{item.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(item.content);
                          setCopiedId(item.id);
                          window.setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="mayra-panel px-2 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                        <span>{copiedId === item.id ? "Copied" : "Copy"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVault({
                            ...vault,
                            clipboard: vault.clipboard.map((c) =>
                              c.id === item.id ? { ...c, pinned: !c.pinned } : c
                            ),
                          })
                        }
                        className={`p-1 cursor-pointer ${item.pinned ? "text-amber-400" : "opacity-60"}`}
                        title="Pin snippet"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVault({
                            ...vault,
                            clipboard: vault.clipboard.filter((c) => c.id !== item.id),
                          })
                        }
                        className="p-1 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <pre className="mayra-panel p-2.5 text-[11px] font-mono-tabular whitespace-pre-wrap max-h-28 overflow-auto">
                    {item.content}
                  </pre>
                </div>
              ))}
          </div>
        </div>
      )}

      {subTab === "meetings" && vault && onUpdateVault && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!meetTitle.trim() || !meetSummary.trim()) return;
              onUpdateVault({
                ...vault,
                meetingNotes: [
                  {
                    id: `meet-${Date.now()}`,
                    title: meetTitle.trim(),
                    date: meetDate,
                    summary: meetSummary.trim(),
                    actionItems: meetActions.trim(),
                  },
                  ...vault.meetingNotes,
                ],
              });
              setMeetTitle("");
              setMeetSummary("");
              setMeetActions("");
            }}
            className="mayra-card p-4 space-y-2.5"
          >
            <h3 className="text-sm font-bold">Capture Meeting Note</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={meetTitle}
                onChange={(e) => setMeetTitle(e.target.value)}
                placeholder="Meeting or sprint review title..."
                className="mayra-input sm:col-span-2 px-3 py-1.5 text-xs"
              />
              <input
                type="date"
                value={meetDate}
                onChange={(e) => setMeetDate(e.target.value)}
                className="mayra-input px-3 py-1.5 text-xs font-mono-tabular"
              />
            </div>
            <textarea
              rows={2}
              value={meetSummary}
              onChange={(e) => setMeetSummary(e.target.value)}
              placeholder="Key discussion points & decisions..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={meetActions}
              onChange={(e) => setMeetActions(e.target.value)}
              placeholder="Action items (comma separated)..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <button type="submit" className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer">
              Save Meeting Note
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vault.meetingNotes.map((mn) => (
              <div key={mn.id} className="mayra-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{mn.title}</div>
                    <div className="text-[10px] font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                      {mn.date}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onAskMayra(
                          `Refine these meeting notes into structured follow-up emails and tasks:\nTitle: ${mn.title}\nDate: ${mn.date}\nSummary: ${mn.summary}\nAction items: ${mn.actionItems}`
                        )
                      }
                      className="mayra-panel px-2 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>AI Polish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVault({
                          ...vault,
                          meetingNotes: vault.meetingNotes.filter((x) => x.id !== mn.id),
                        })
                      }
                      className="p-1 text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs" style={{ color: "var(--m-muted)" }}>{mn.summary}</p>
                {mn.actionItems && (
                  <div className="mayra-panel p-2 text-[11px]">
                    <strong>Actions:</strong> {mn.actionItems}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "workspace" && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pomodoro & Focus Timer */}
        <div className="mayra-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Clock className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Pomodoro Focus Timer</span>
            </h3>
            <div className="flex gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMode("focus");
                  setSecondsLeft(focusMins * 60);
                }}
                className={`px-2 py-1 rounded cursor-pointer ${
                  mode === "focus" ? "mayra-accent-btn font-bold" : "mayra-panel"
                }`}
              >
                Focus
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMode("break");
                  setSecondsLeft(breakMins * 60);
                }}
                className={`px-2 py-1 rounded cursor-pointer ${
                  mode === "break" ? "mayra-accent-btn font-bold" : "mayra-panel"
                }`}
              >
                Break
              </button>
            </div>
          </div>

          <div className="text-center py-4 space-y-2">
            <div className="text-5xl font-extrabold font-mono-tabular tracking-tight" style={{ color: "var(--m-accent)" }}>
              {mm}:{ss}
            </div>
            <div className="h-2 rounded-full bg-black/30 overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: "linear-gradient(90deg, var(--m-accent), var(--m-accent-2))",
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="mayra-panel p-2 space-y-1">
              <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>Focus (min)</span>
              <input
                type="number"
                min={5}
                max={90}
                value={focusMins}
                onChange={(e) => {
                  const v = Math.max(5, Math.min(90, Number(e.target.value) || 25));
                  setFocusMins(v);
                  if (!running && mode === "focus") setSecondsLeft(v * 60);
                }}
                className="mayra-input w-full px-2 py-1 text-xs font-mono-tabular"
              />
            </label>
            <label className="mayra-panel p-2 space-y-1">
              <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>Break (min)</span>
              <input
                type="number"
                min={1}
                max={30}
                value={breakMins}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(30, Number(e.target.value) || 5));
                  setBreakMins(v);
                  if (!running && mode === "break") setSecondsLeft(v * 60);
                }}
                className="mayra-input w-full px-2 py-1 text-xs font-mono-tabular"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="mayra-accent-btn flex-1 py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? "Pause" : "Start Focus"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft((mode === "focus" ? focusMins : breakMins) * 60);
              }}
              className="mayra-panel p-2 cursor-pointer"
              title="Reset Timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Calendar & Schedule Agenda */}
        <div className="mayra-card p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Calendar className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Schedule &amp; Agenda</span>
          </h3>

          <form onSubmit={addEvent} className="space-y-2">
            <input
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Schedule event or study block..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="mayra-input px-2 py-1 text-[11px] font-mono-tabular"
              />
              <input
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="mayra-input px-2 py-1 text-[11px] font-mono-tabular"
              />
              <select
                value={eventCategory}
                onChange={(e) => setEventCategory(e.target.value as "Work" | "Study" | "Personal")}
                className="mayra-input px-2 py-1 text-[11px]"
              >
                <option value="Study">Study</option>
                <option value="Work">Work</option>
                <option value="Personal">Personal</option>
              </select>
            </div>
            <button
              type="submit"
              className="mayra-accent-btn w-full py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add to Calendar</span>
            </button>
          </form>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1">
            {routines.map((rt) => (
              <div key={rt.id} className="mayra-panel px-2.5 py-2 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{rt.title}</div>
                  <div className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                    Routine · {rt.timeHHMM} · {rt.recurring}
                  </div>
                </div>
              </div>
            ))}
            {productivity.agendaEvents.map((ev) => (
              <div key={ev.id} className="mayra-panel px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{ev.title}</div>
                  <div className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                    {ev.date} · {ev.timeHHMM} · {ev.category}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProductivity({
                      ...productivity,
                      agendaEvents: productivity.agendaEvents.filter((x) => x.id !== ev.id),
                    })
                  }
                  className="text-rose-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Notes + AI Summarize */}
        <div className="mayra-card p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <StickyNote className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Quick Notes</span>
          </h3>

          <form onSubmit={addNote} className="space-y-2">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write ideas, study points, or meeting notes..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="mayra-accent-btn w-full py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Save Note</span>
            </button>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto pt-1">
            {productivity.notes.length === 0 ? (
              <div className="text-xs" style={{ color: "var(--m-muted)" }}>
                No notes saved yet.
              </div>
            ) : (
              productivity.notes.map((n) => (
                <div key={n.id} className="mayra-panel p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{n.title}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onAskMayra(
                            `Summarize and turn this note into action items:\nTitle: ${n.title}\n${n.content}`
                          )
                        }
                        className="text-[10px] font-semibold flex items-center gap-0.5 cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                        title="Summarize with MAYRA"
                      >
                        <Sparkles className="w-3 h-3" />
                        AI
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProductivity({
                            ...productivity,
                            notes: productivity.notes.filter((x) => x.id !== n.id),
                          })
                        }
                        className="text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] whitespace-pre-wrap" style={{ color: "var(--m-muted)" }}>
                    {n.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
