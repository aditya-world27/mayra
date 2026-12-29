import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckSquare,
  Loader2,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import {
  GoogleTaskItem,
  GoogleTaskList,
  createTask,
  deleteTask,
  listTaskLists,
  listTasks,
  logWorkspaceActivity,
  toggleTaskCompleted,
} from "../../lib/workspaceApi";
import { ProductivityState } from "../../types/mayra";
import {
  GoogleServiceShell,
  PendingWorkspaceMutation,
  useGoogleServiceConnection,
} from "./GoogleServiceShell";
import { tasksPlugin } from "../../plugins/manifests/tasksPlugin";
import { getPluginSettings } from "../../plugins/store";

interface TasksPageProps {
  productivity: ProductivityState;
  onUpdateProductivity: (next: ProductivityState) => void;
  onAskMayra: (prompt: string) => void;
}

interface LocalTaskItem {
  id: string;
  title: string;
  dueDate?: string;
  priority: "high" | "normal" | "low";
  notes?: string;
  completed: boolean;
  createdAt: string;
}

const LOCAL_TASKS_STORAGE_KEY = "mayra_local_tasks_v1";

function loadLocalTasks(): LocalTaskItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_TASKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const TasksPage: React.FC<TasksPageProps> = ({
  productivity,
  onUpdateProductivity,
  onAskMayra,
}) => {
  const {
    token,
    wsUser,
    hasRequiredScope,
    emergencyStopped,
    connecting,
    authNotice,
    connect,
    disconnectAll,
    parseError,
  } = useGoogleServiceConnection("tasks");

  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState(
    () => String(getPluginSettings(tasksPlugin).defaultListId || "@default").trim() || "@default"
  );
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed">("all");

  const [newTitle, setNewTitle] = useState("");
  const [newDue, setNewDue] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingWorkspaceMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  const [localTasks, setLocalTasks] = useState<LocalTaskItem[]>(() => loadLocalTasks());
  const [localFilter, setLocalFilter] = useState<"all" | "pending" | "completed">("all");
  const [localTitle, setLocalTitle] = useState("");
  const [localDue, setLocalDue] = useState("");
  const [localPriority, setLocalPriority] = useState<"high" | "normal" | "low">("normal");
  const [localNotes, setLocalNotes] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LOCAL_TASKS_STORAGE_KEY, JSON.stringify(localTasks));
      window.dispatchEvent(new CustomEvent("mayra-local-tasks-updated"));
    } catch {
      // Ignore storage quota errors
    }
  }, [localTasks]);

  const filteredLocalTasks = useMemo(() => {
    return localTasks.filter((t) => {
      if (localFilter === "pending") return !t.completed;
      if (localFilter === "completed") return t.completed;
      return true;
    });
  }, [localTasks, localFilter]);

  const handleAddLocalTask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = localTitle.trim();
    if (!clean) return;
    const item: LocalTaskItem = {
      id: `ltask-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: clean,
      dueDate: localDue || undefined,
      priority: localPriority,
      notes: localNotes.trim() || undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setLocalTasks((prev) => [item, ...prev]);
    setLocalTitle("");
    setLocalDue("");
    setLocalNotes("");
    setStatusMsg(`Added local task "${clean}".`);
  };

  const handleSyncLocalToProductivity = () => {
    const pending = localTasks.filter((t) => !t.completed);
    if (pending.length === 0) {
      setStatusMsg("No pending local tasks to sync to Productivity Center.");
      return;
    }
    const existingKeys = new Set(
      productivity.agendaEvents.map((ev) => `${ev.title.trim().toLowerCase()}::${ev.date}`)
    );
    const todayIso = new Date().toISOString().slice(0, 10);
    const addedEvents = pending
      .map((t) => ({
        id: `ltask-${t.id}`,
        title: t.title,
        date: t.dueDate || todayIso,
        timeHHMM: "09:00",
        category: "Work" as const,
      }))
      .filter((ev) => !existingKeys.has(`${ev.title.trim().toLowerCase()}::${ev.date}`));

    onUpdateProductivity({
      ...productivity,
      agendaEvents: [...addedEvents, ...productivity.agendaEvents],
    });
    setStatusMsg(
      `Synced ${pending.length} local task(s) to Productivity Center (${addedEvents.length} new agenda item(s)).`
    );
  };

  const loadTasksData = useCallback(
    async (explicitListId?: string) => {
      if (!token || !hasRequiredScope || emergencyStopped) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const lists = await listTaskLists(token);
        setTaskLists(lists);
        const targetId =
          explicitListId ||
          (lists.some((l) => l.id === selectedListId) ? selectedListId : lists[0]?.id || "@default");
        setSelectedListId(targetId);
        const items = await listTasks(token, targetId);
        setTasks(items);
      } catch (err) {
        setErrorMsg(parseError(err).message);
      } finally {
        setLoading(false);
      }
    },
    [token, hasRequiredScope, emergencyStopped, selectedListId, parseError]
  );

  useEffect(() => {
    if (token && hasRequiredScope && !emergencyStopped) {
      void loadTasksData();
    }
  }, [token, hasRequiredScope, emergencyStopped, loadTasksData]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter === "pending") return t.status === "needsAction";
      if (statusFilter === "completed") return t.status === "completed";
      return true;
    });
  }, [tasks, statusFilter]);

  const activeListTitle =
    taskLists.find((l) => l.id === selectedListId)?.title || "My Tasks";

  const pendingGoogleTasks = useMemo(
    () => tasks.filter((t) => t.status === "needsAction"),
    [tasks]
  );

  const pushableAgendaItems = useMemo(() => {
    const existingLower = new Set(tasks.map((t) => t.title.trim().toLowerCase()));
    return productivity.agendaEvents.filter(
      (ev) => !existingLower.has(ev.title.trim().toLowerCase())
    );
  }, [productivity.agendaEvents, tasks]);

  const handleImportToProductivity = () => {
    if (pendingGoogleTasks.length === 0) {
      setStatusMsg("No pending Google Tasks to import right now.");
      return;
    }

    const existingKeys = new Set(
      productivity.agendaEvents.map(
        (ev) => `${ev.title.trim().toLowerCase()}::${ev.date}`
      )
    );
    const todayIso = new Date().toISOString().slice(0, 10);
    const addedEvents = pendingGoogleTasks
      .map((t) => {
        const date = t.due ? t.due.slice(0, 10) : todayIso;
        return {
          id: `gtask-${t.id}`,
          title: t.title,
          date,
          timeHHMM: "09:00",
          category: "Work" as const,
        };
      })
      .filter((ev) => !existingKeys.has(`${ev.title.trim().toLowerCase()}::${ev.date}`));

    const noteTitle = `Google Tasks · ${activeListTitle}`;
    const noteBody = pendingGoogleTasks
      .map((t) => `• ${t.title}${t.due ? ` (due ${t.due.slice(0, 10)})` : ""}`)
      .join("\n");
    const otherNotes = productivity.notes.filter((n) => n.title !== noteTitle);

    onUpdateProductivity({
      ...productivity,
      agendaEvents: [...addedEvents, ...productivity.agendaEvents],
      notes: [
        {
          id: `note-gtask-${Date.now()}`,
          title: noteTitle,
          content: noteBody,
          updatedAt: new Date().toISOString(),
        },
        ...otherNotes,
      ],
    });

    logWorkspaceActivity(
      "Tasks · Synced to Productivity Center",
      `Imported ${pendingGoogleTasks.length} pending task(s) (${addedEvents.length} new agenda item(s))`,
      "ok",
      "g_tasks"
    );
    setStatusMsg(
      `Synced ${pendingGoogleTasks.length} pending Google Task(s) into 04. Productivity Center (${addedEvents.length} new schedule entries).`
    );
  };

  const runConfirm = async () => {
    if (!pendingConfirm) return;
    setMutating(true);
    setErrorMsg(null);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } catch (err) {
      setErrorMsg(parseError(err).message);
      setPendingConfirm(null);
    } finally {
      setMutating(false);
    }
  };

  return (
    <GoogleServiceShell
      serviceId="tasks"
      title="Google Tasks"
      subtitle="Manage task lists, deadlines, and two-way sync with Productivity Center"
      icon={CheckSquare}
      token={token}
      wsUser={wsUser}
      hasRequiredScope={hasRequiredScope}
      emergencyStopped={emergencyStopped}
      connecting={connecting}
      loading={loading}
      errorMsg={errorMsg}
      statusMsg={statusMsg}
      authNotice={authNotice}
      pendingConfirm={pendingConfirm}
      mutating={mutating}
      onConnect={() => void connect()}
      onRefresh={() => void loadTasksData()}
      onDisconnectAll={disconnectAll}
      onAskMayra={() =>
        onAskMayra(
          `Help me prioritize my tasks:\n` +
            [
              ...localTasks
                .filter((t) => !t.completed)
                .slice(0, 12)
                .map((t) => `- [Local · ${t.priority}] ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ""}`),
              ...pendingGoogleTasks
                .slice(0, 12)
                .map((t) => `- [Google] ${t.title}${t.due ? ` (due ${t.due.slice(0, 10)})` : ""}`),
            ].join("\n")
        )
      }
      onCancelConfirm={() => setPendingConfirm(null)}
      onRunConfirm={() => void runConfirm()}
      connectBenefits="Connect Google Tasks with incremental permissions to sync cloud lists, or use Personal Quick Tasks below anytime offline."
      alwaysShowContent={
        <div className="mayra-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
                <CheckSquare className="w-4 h-4" />
                <span>Personal Quick Tasks (Instant &amp; Offline)</span>
              </h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Add, complete, and organize tasks immediately without waiting for Google sign-in.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "pending", "completed"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setLocalFilter(f)}
                  className={`px-2.5 py-1 text-[11px] font-semibold capitalize rounded-lg cursor-pointer ${
                    localFilter === f ? "mayra-accent-btn" : "mayra-panel"
                  }`}
                >
                  {f}
                </button>
              ))}
              <button
                type="button"
                onClick={handleSyncLocalToProductivity}
                className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                title="Sync pending local tasks into Productivity Center"
              >
                <ArrowDownToLine className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                <span>Sync to Productivity</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleAddLocalTask} className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={localTitle}
                onChange={(e) => setLocalTitle(e.target.value)}
                placeholder="Add a personal task (e.g. Finish Nmap scan notes)..."
                className="mayra-input sm:col-span-5 px-3 py-1.5 text-xs"
              />
              <input
                type="date"
                value={localDue}
                onChange={(e) => setLocalDue(e.target.value)}
                className="mayra-input sm:col-span-3 px-2.5 py-1.5 text-xs font-mono-tabular"
              />
              <select
                value={localPriority}
                onChange={(e) => setLocalPriority(e.target.value as "high" | "normal" | "low")}
                className="mayra-input sm:col-span-2 px-2 py-1.5 text-xs"
              >
                <option value="high">High Priority</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
              <button
                type="submit"
                disabled={!localTitle.trim()}
                className="mayra-accent-btn sm:col-span-2 px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
            <input
              type="text"
              value={localNotes}
              onChange={(e) => setLocalNotes(e.target.value)}
              placeholder="Optional notes..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
          </form>

          {filteredLocalTasks.length === 0 ? (
            <div className="mayra-panel p-4 text-xs text-center" style={{ color: "var(--m-muted)" }}>
              No {localFilter === "all" ? "" : `${localFilter} `}personal tasks yet. Add one above to get started.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
              {filteredLocalTasks.map((task) => (
                <div
                  key={task.id}
                  className="mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setLocalTasks((prev) =>
                        prev.map((t) =>
                          t.id === task.id ? { ...t, completed: !t.completed } : t
                        )
                      )
                    }
                    className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    {task.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 opacity-60 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-semibold ${task.completed ? "line-through opacity-60" : ""}`}>
                          {task.title}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase ${
                            task.priority === "high"
                              ? "bg-rose-500/20 text-rose-300"
                              : task.priority === "low"
                                ? "bg-slate-500/20 text-slate-300"
                                : "bg-sky-500/20 text-sky-300"
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>
                      {(task.dueDate || task.notes) && (
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                          {task.dueDate ? `Due ${task.dueDate}` : ""}
                          {task.dueDate && task.notes ? " · " : ""}
                          {task.notes || ""}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {token && !task.completed && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            title: "Push Local Task to Google Tasks?",
                            description: `Upload "${task.title}" into Google Tasks list "${activeListTitle}"?`,
                            confirmLabel: "Push to Google",
                            onConfirm: async () => {
                              await createTask(token, selectedListId, {
                                title: task.title,
                                dueDate: task.dueDate,
                                notes: task.notes,
                              });
                              setStatusMsg(`Uploaded "${task.title}" to Google Tasks.`);
                              await loadTasksData(selectedListId);
                            },
                          })
                        }
                        className="mayra-card px-2 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        title="Push to Google Tasks"
                      >
                        <ArrowUpFromLine className="w-3 h-3" />
                        <span>Google</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setLocalTasks((prev) => prev.filter((t) => t.id !== task.id))
                      }
                      className="p-1.5 opacity-70 hover:text-rose-400 cursor-pointer"
                      title="Delete local task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Task List & Add Form */}
        <div className="lg:col-span-8 space-y-4">
          <div className="mayra-card p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedListId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedListId(nextId);
                  void loadTasksData(nextId);
                }}
                className="mayra-input px-3 py-1.5 text-xs font-semibold"
              >
                {taskLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>

              {(["all", "pending", "completed"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`px-2.5 py-1 text-xs font-semibold capitalize rounded-lg cursor-pointer ${
                    statusFilter === f ? "mayra-accent-btn" : "mayra-panel"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
              {pendingGoogleTasks.length} pending · {tasks.length - pendingGoogleTasks.length} done
            </div>
          </div>

          {/* Add Task Card */}
          <div className="mayra-card p-3.5 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New Google Task title..."
                className="mayra-input sm:col-span-2 px-3 py-1.5 text-xs"
              />
              <input
                type="date"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="mayra-input px-2.5 py-1.5 text-xs font-mono-tabular"
              />
              <button
                type="button"
                disabled={!token || !newTitle.trim()}
                onClick={() =>
                  token &&
                  setPendingConfirm({
                    title: "Create Google Task?",
                    description: `Add "${newTitle.trim()}" to "${activeListTitle}"?`,
                    confirmLabel: "Create Task",
                    onConfirm: async () => {
                      await createTask(token, selectedListId, {
                        title: newTitle,
                        dueDate: newDue || undefined,
                        notes: newNotes || undefined,
                      });
                      setStatusMsg(`Added task "${newTitle.trim()}".`);
                      setNewTitle("");
                      setNewDue("");
                      setNewNotes("");
                      await loadTasksData(selectedListId);
                    },
                  })
                }
                className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional task notes..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
          </div>

          {/* Tasks Rows */}
          <div className="mayra-card p-3 space-y-2 max-h-[460px] overflow-y-auto">
            {loading && tasks.length === 0 ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs">
                <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--m-accent)" }} />
                <span>Loading Google Tasks...</span>
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="mayra-panel p-6 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                No tasks match this filter in "{activeListTitle}".
              </div>
            ) : (
              filteredTasks.map((task) => {
                const done = task.status === "completed";
                return (
                  <div
                    key={task.id}
                    className="mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!token) return;
                        const nextDone = !done;
                        setPendingConfirm({
                          title: nextDone ? "Complete Task?" : "Reopen Task?",
                          description: `Mark "${task.title}" as ${nextDone ? "completed" : "needs action"} in Google Tasks?`,
                          confirmLabel: nextDone ? "Complete" : "Reopen",
                          onConfirm: async () => {
                            await toggleTaskCompleted(token, selectedListId, task.id, nextDone);
                            setStatusMsg(`Marked "${task.title}" as ${nextDone ? "completed" : "pending"}.`);
                            await loadTasksData(selectedListId);
                          },
                        });
                      }}
                      className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {done ? (
                        <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 opacity-60 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className={`font-semibold ${done ? "line-through opacity-60" : ""}`}>
                          {task.title}
                        </div>
                        {(task.due || task.notes) && (
                          <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                            {task.due ? `Due ${task.due.slice(0, 10)}` : ""}
                            {task.due && task.notes ? " · " : ""}
                            {task.notes || ""}
                          </div>
                        )}
                      </div>
                    </button>

                    {token && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            title: "Delete Google Task?",
                            description: `Permanently delete "${task.title}" from "${activeListTitle}"?`,
                            destructive: true,
                            confirmLabel: "Delete Task",
                            onConfirm: async () => {
                              await deleteTask(token, selectedListId, task.id);
                              setStatusMsg(`Deleted "${task.title}".`);
                              await loadTasksData(selectedListId);
                            },
                          })
                        }
                        className="p-1.5 opacity-70 hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Productivity Center Sync */}
        <div className="lg:col-span-4 space-y-4">
          <div className="mayra-card p-4 space-y-3">
            <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
              Productivity Center Sync
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
              Keep your MAYRA 04. Productivity agenda &amp; notes aligned with Google Tasks.
            </p>
            <div className="mayra-panel p-2.5 text-[11px] font-mono-tabular space-y-1">
              <div>Agenda events in Productivity: {productivity.agendaEvents.length}</div>
              <div>Pending Google Tasks: {pendingGoogleTasks.length}</div>
            </div>

            <button
              type="button"
              onClick={handleImportToProductivity}
              className="mayra-accent-btn w-full py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span>Import Google Tasks → Productivity</span>
            </button>

            <div className="pt-2 border-t space-y-2" style={{ borderColor: "var(--m-border)" }}>
              <div className="text-[11px] font-semibold">
                Push Productivity Agenda → Google Tasks ({pushableAgendaItems.length})
              </div>
              {pushableAgendaItems.length === 0 ? (
                <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  All local Productivity agenda items are already in this Google Task list.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {pushableAgendaItems.slice(0, 8).map((ev) => (
                    <div
                      key={ev.id}
                      className="mayra-panel p-2 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{ev.title}</div>
                        <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                          {ev.date} · {ev.category}
                        </div>
                      </div>
                      {token && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              title: "Push Item to Google Tasks?",
                              description: `Create Google Task "${ev.title}" (due ${ev.date}) in "${activeListTitle}"?`,
                              confirmLabel: "Push Task",
                              onConfirm: async () => {
                                await createTask(token, selectedListId, {
                                  title: ev.title,
                                  dueDate: ev.date,
                                  notes: `Synced from MAYRA Productivity (${ev.category})`,
                                });
                                setStatusMsg(`Pushed "${ev.title}" to Google Tasks.`);
                                await loadTasksData(selectedListId);
                              },
                            })
                          }
                          className="mayra-card px-2 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <ArrowUpFromLine className="w-3 h-3" />
                          <span>Push</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </GoogleServiceShell>
  );
};
