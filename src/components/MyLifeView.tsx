import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarCheck,
  Target,
  Map as MapIcon,
  BarChart3,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Flame,
  Bell,
  Sparkles,
  Pencil,
  Check,
  X,
  FileJson,
  Focus,
} from "lucide-react";
import {
  DailyRoutineTask,
  MyLifeGoal,
  MyLifeState,
  RoadmapMilestone,
} from "../types/mayra";
import { JsonImportExportModal } from "./JsonImportExportModal";
import { FocusModePanel } from "./FocusModePanel";

interface MyLifeViewProps {
  sectionMode?: "myday" | "goals" | "all";
  myLife: MyLifeState;
  onUpdateMyLife: (next: MyLifeState) => void;
  onAskMayraReport: (period: "daily" | "weekly" | "monthly", summaryPrompt: string) => void;
}

type MyLifeTab = "routine" | "focus" | "goals" | "roadmap" | "reports";

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getLastNDaysIso(days: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export const MyLifeView: React.FC<MyLifeViewProps> = ({
  sectionMode = "all",
  myLife,
  onUpdateMyLife,
  onAskMayraReport,
}) => {
  const [tab, setTab] = useState<MyLifeTab>(sectionMode === "goals" ? "goals" : "routine");
  const [reportPeriod, setReportPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [importModalOpen, setImportModalOpen] = useState(false);

  useEffect(() => {
    if (sectionMode === "myday") {
      setTab((prev) => (prev === "routine" || prev === "focus" || prev === "reports" ? prev : "routine"));
    } else if (sectionMode === "goals") {
      setTab((prev) => (prev === "goals" || prev === "roadmap" ? prev : "goals"));
    }
  }, [sectionMode]);

  // Routine draft state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskTime, setTaskTime] = useState("21:00");
  const [taskRecurring, setTaskRecurring] =
    useState<DailyRoutineTask["recurring"]>("daily");
  const [taskPriority, setTaskPriority] =
    useState<DailyRoutineTask["priority"]>("high");
  const [taskReminder, setTaskReminder] = useState(true);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState("");
  const [editingTaskTime, setEditingTaskTime] = useState("21:00");

  // Goal draft state
  const [goalTitle, setGoalTitle] = useState("");
  const [goalCategory, setGoalCategory] = useState<MyLifeGoal["category"]>("Career");
  const [goalHorizon, setGoalHorizon] = useState<MyLifeGoal["horizon"]>("Short-Term");
  const [goalTargetDate, setGoalTargetDate] = useState("");
  const [goalFilterCat, setGoalFilterCat] = useState<"all" | "Career" | "Personal">("all");

  // Roadmap draft state
  const [milePhase, setMilePhase] = useState("Phase 1 · Core Mastery");
  const [mileTitle, setMileTitle] = useState("");
  const [mileTargetDate, setMileTargetDate] = useState("");

  const today = todayIsoDate();

  const toggleRoutineDoneToday = (id: string) => {
    const nextRoutines = myLife.routines.map((r) => {
      if (r.id !== id) return r;
      const doneToday = r.completionDates.includes(today);
      const nextDates = doneToday
        ? r.completionDates.filter((d) => d !== today)
        : Array.from(new Set([...r.completionDates, today]));

      // Compute current consecutive streak ending today (or yesterday if undone today)
      let streak = 0;
      const checkSet = new Set(nextDates);
      const cursor = new Date();
      if (!doneToday) {
        // Count including today
        while (checkSet.has(cursor.toISOString().slice(0, 10))) {
          streak += 1;
          cursor.setDate(cursor.getDate() - 1);
        }
      } else {
        cursor.setDate(cursor.getDate() - 1);
        while (checkSet.has(cursor.toISOString().slice(0, 10))) {
          streak += 1;
          cursor.setDate(cursor.getDate() - 1);
        }
      }
      return { ...r, completionDates: nextDates, streak };
    });
    onUpdateMyLife({ ...myLife, routines: nextRoutines });
  };

  const addRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const item: DailyRoutineTask = {
      id: `rt-${Date.now()}`,
      title: taskTitle.trim(),
      timeHHMM: taskTime || "09:00",
      recurring: taskRecurring,
      priority: taskPriority,
      reminderEnabled: taskReminder,
      completionDates: [],
      streak: 0,
      createdAt: new Date().toISOString(),
    };
    onUpdateMyLife({ ...myLife, routines: [item, ...myLife.routines] });
    setTaskTitle("");
  };

  const saveEditRoutine = (id: string) => {
    if (!editingTaskTitle.trim()) return;
    onUpdateMyLife({
      ...myLife,
      routines: myLife.routines.map((r) =>
        r.id === id
          ? { ...r, title: editingTaskTitle.trim(), timeHHMM: editingTaskTime || r.timeHHMM }
          : r
      ),
    });
    setEditingTaskId(null);
  };

  const addGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const g: MyLifeGoal = {
      id: `goal-${Date.now()}`,
      title: goalTitle.trim(),
      category: goalCategory,
      horizon: goalHorizon,
      progress: 0,
      targetDate: goalTargetDate || undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    onUpdateMyLife({ ...myLife, goals: [g, ...myLife.goals] });
    setGoalTitle("");
    setGoalTargetDate("");
  };

  const addMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mileTitle.trim()) return;
    const m: RoadmapMilestone = {
      id: `mile-${Date.now()}`,
      phase: milePhase.trim() || "Career Track",
      title: mileTitle.trim(),
      targetDate: mileTargetDate || undefined,
      progress: 0,
      completed: false,
    };
    onUpdateMyLife({ ...myLife, milestones: [m, ...myLife.milestones] });
    setMileTitle("");
    setMileTargetDate("");
  };

  const completedTodayCount = myLife.routines.filter((r) =>
    r.completionDates.includes(today)
  ).length;
  const todayCompletionPct =
    myLife.routines.length > 0
      ? Math.round((completedTodayCount / myLife.routines.length) * 100)
      : 0;
  const maxStreak = myLife.routines.reduce((acc, r) => Math.max(acc, r.streak), 0);

  const reportStats = useMemo(() => {
    const days = reportPeriod === "daily" ? 1 : reportPeriod === "weekly" ? 7 : 30;
    const windowDates = new Set(getLastNDaysIso(days));
    const totalRoutineSlots = Math.max(1, myLife.routines.length * days);
    let completedSlots = 0;
    for (const r of myLife.routines) {
      for (const d of r.completionDates) {
        if (windowDates.has(d)) completedSlots += 1;
      }
    }
    const routinePct =
      myLife.routines.length > 0
        ? Math.min(100, Math.round((completedSlots / totalRoutineSlots) * 100))
        : 0;
    const goalsCompleted = myLife.goals.filter((g) => g.completed).length;
    const avgGoalProgress =
      myLife.goals.length > 0
        ? Math.round(
            myLife.goals.reduce((s, g) => s + (g.completed ? 100 : g.progress), 0) /
              myLife.goals.length
          )
        : 0;
    const roadmapDone = myLife.milestones.filter((m) => m.completed).length;
    const avgRoadmapProgress =
      myLife.milestones.length > 0
        ? Math.round(
            myLife.milestones.reduce((s, m) => s + (m.completed ? 100 : m.progress), 0) /
              myLife.milestones.length
          )
        : 0;
    return {
      days,
      completedSlots,
      totalRoutineSlots: myLife.routines.length * days,
      routinePct,
      goalsCompleted,
      avgGoalProgress,
      roadmapDone,
      avgRoadmapProgress,
    };
  }, [myLife, reportPeriod]);

  const filteredGoals = myLife.goals.filter((g) =>
    goalFilterCat === "all" ? true : g.category === goalFilterCat
  );

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      {/* Header + Top KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            {sectionMode === "goals" ? (
              <Target className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            ) : (
              <CalendarCheck className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            )}
            <span>
              {sectionMode === "myday"
                ? "01. My Day — Daily Tasks, Routines & Reminders"
                : sectionMode === "goals"
                  ? "02. Goals & Career Roadmap"
                  : "My Life · Goals, Roadmap & Daily Routine"}
            </span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            {sectionMode === "goals"
              ? "Track career & personal goals, roadmap phases, learning milestones, and target dates."
              : 'Say "MAYRA, add Python practice at 9 PM every day" to schedule tasks and reminders via voice.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="mayra-card px-3 py-1.5 text-xs flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono-tabular font-bold">{maxStreak}d</span>
            <span style={{ color: "var(--m-muted)" }}>Top Streak</span>
          </div>
          <div className="mayra-card px-3 py-1.5 text-xs flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-mono-tabular font-bold">{todayCompletionPct}%</span>
            <span style={{ color: "var(--m-muted)" }}>Today</span>
          </div>
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            title="Import or Export Tasks, Goals & Roadmaps JSON"
          >
            <FileJson className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Import / Export JSON</span>
          </button>
        </div>
      </div>

      <JsonImportExportModal
        open={importModalOpen}
        target={sectionMode === "goals" ? "goals" : "myday"}
        onClose={() => setImportModalOpen(false)}
        myLife={myLife}
        onCommitMyLife={onUpdateMyLife}
      />

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "routine", label: "Daily Routine & Reminders", icon: CalendarCheck, modes: ["myday", "all"] },
            { id: "focus", label: "Focus Mode (XFCE)", icon: Focus, modes: ["myday", "all"] },
            { id: "reports", label: "Daily / Weekly Reports", icon: BarChart3, modes: ["myday", "all"] },
            { id: "goals", label: "Personal & Career Goals", icon: Target, modes: ["goals", "all"] },
            { id: "roadmap", label: "Career Roadmap & Milestones", icon: MapIcon, modes: ["goals", "all"] },
          ] as const
        )
          .filter((item) => (item.modes as readonly string[]).includes(sectionMode))
          .map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border transition-all whitespace-nowrap ${
                  active ? "mayra-accent-btn" : "mayra-card"
                }`}
                style={{ borderColor: active ? "var(--m-accent)" : "var(--m-border)" }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
      </div>

      {/* TAB 1: DAILY ROUTINE */}
      {tab === "routine" && (
        <div className="space-y-3">
          <form onSubmit={addRoutine} className="mayra-card p-3.5 grid grid-cols-1 md:grid-cols-6 gap-2 items-center">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="New daily task (e.g. Python practice)"
              className="mayra-input md:col-span-2 px-3 py-2 text-xs"
            />
            <input
              type="time"
              value={taskTime}
              onChange={(e) => setTaskTime(e.target.value)}
              className="mayra-input px-3 py-2 text-xs font-mono-tabular"
            />
            <select
              value={taskRecurring}
              onChange={(e) => setTaskRecurring(e.target.value as DailyRoutineTask["recurring"])}
              className="mayra-input px-3 py-2 text-xs"
            >
              <option value="daily">Every Day</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekends">Weekends</option>
              <option value="once">Once</option>
            </select>
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as DailyRoutineTask["priority"])}
              className="mayra-input px-3 py-2 text-xs"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-[11px] cursor-pointer" title="Reminder alert">
                <input
                  type="checkbox"
                  checked={taskReminder}
                  onChange={(e) => setTaskReminder(e.target.checked)}
                  style={{ accentColor: "var(--m-accent)" }}
                />
                <Bell className="w-3.5 h-3.5" />
              </label>
              <button
                type="submit"
                className="mayra-accent-btn flex-1 px-3 py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </form>

          {/* Completion Progress Bar */}
          <div className="mayra-panel p-3 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold">
                Today&apos;s Completion ({completedTodayCount}/{myLife.routines.length} tasks)
              </span>
              <span className="font-mono-tabular font-bold" style={{ color: "var(--m-accent)" }}>
                {todayCompletionPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/30 overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${todayCompletionPct}%`,
                  background: "linear-gradient(90deg, var(--m-accent), var(--m-accent-2))",
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            {myLife.routines.map((rt) => {
              const done = rt.completionDates.includes(today);
              const isEditing = editingTaskId === rt.id;
              const prioColor =
                rt.priority === "high"
                  ? "text-rose-400"
                  : rt.priority === "medium"
                    ? "text-amber-400"
                    : "text-emerald-400";
              return (
                <div key={rt.id} className="mayra-card p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleRoutineDoneToday(rt.id)}
                      className="cursor-pointer shrink-0"
                      style={{ color: done ? "#22c55e" : "var(--m-muted)" }}
                      title={done ? "Mark incomplete for today" : "Mark completed today"}
                    >
                      {done ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                    </button>

                    {isEditing ? (
                      <div className="flex flex-wrap items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editingTaskTitle}
                          onChange={(e) => setEditingTaskTitle(e.target.value)}
                          className="mayra-input px-2.5 py-1 text-xs flex-1 min-w-[140px]"
                        />
                        <input
                          type="time"
                          value={editingTaskTime}
                          onChange={(e) => setEditingTaskTime(e.target.value)}
                          className="mayra-input px-2 py-1 text-xs font-mono-tabular"
                        />
                        <button
                          type="button"
                          onClick={() => saveEditRoutine(rt.id)}
                          className="mayra-accent-btn px-2 py-1 text-[11px] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTaskId(null)}
                          className="mayra-panel px-2 py-1 text-[11px] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <div className={`font-bold text-xs flex items-center gap-1.5 ${done ? "line-through opacity-70" : ""}`}>
                          {rt.emoji && <span className="text-sm leading-none">{rt.emoji}</span>}
                          <span>{rt.title}</span>
                        </div>
                        {rt.notes && (
                          <div className="text-[11px] mt-0.5 opacity-80" style={{ color: "var(--m-muted)" }}>
                            {rt.notes}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
                          <span className="font-mono-tabular font-semibold" style={{ color: "var(--m-accent)" }}>
                            {rt.timeHHMM}
                          </span>
                          <span>· {rt.recurring}</span>
                          <span className={`font-semibold uppercase text-[10px] ${prioColor}`}>
                            {rt.priority}
                          </span>
                          {rt.reminderEnabled && (
                            <span className="flex items-center gap-0.5 text-[10px]">
                              <Bell className="w-3 h-3" /> Reminder ON
                            </span>
                          )}
                          <span className="flex items-center gap-0.5 text-amber-400 font-semibold">
                            <Flame className="w-3 h-3" /> {rt.streak}d streak
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTaskId(rt.id);
                          setEditingTaskTitle(rt.title);
                          setEditingTaskTime(rt.timeHHMM);
                        }}
                        className="opacity-65 hover:opacity-100 p-1 cursor-pointer"
                        title="Edit task"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMyLife({
                            ...myLife,
                            routines: myLife.routines.filter((x) => x.id !== rt.id),
                          })
                        }
                        className="opacity-60 hover:text-rose-400 p-1 cursor-pointer"
                        title="Delete task"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 1B: KALI XFCE FOCUS MODE */}
      {tab === "focus" && <FocusModePanel />}

      {/* TAB 2: MY GOALS */}
      {tab === "goals" && (
        <div className="space-y-3">
          <form onSubmit={addGoal} className="mayra-card p-3.5 grid grid-cols-1 md:grid-cols-6 gap-2 items-center">
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="New goal (e.g. Master Rust & Linux Automation)"
              className="mayra-input md:col-span-2 px-3 py-2 text-xs"
            />
            <select
              value={goalCategory}
              onChange={(e) => setGoalCategory(e.target.value as MyLifeGoal["category"])}
              className="mayra-input px-3 py-2 text-xs"
            >
              <option value="Career">Career</option>
              <option value="Personal">Personal</option>
            </select>
            <select
              value={goalHorizon}
              onChange={(e) => setGoalHorizon(e.target.value as MyLifeGoal["horizon"])}
              className="mayra-input px-3 py-2 text-xs"
            >
              <option value="Short-Term">Short-Term</option>
              <option value="Long-Term">Long-Term</option>
            </select>
            <input
              type="date"
              value={goalTargetDate}
              onChange={(e) => setGoalTargetDate(e.target.value)}
              className="mayra-input px-3 py-2 text-xs font-mono-tabular"
            />
            <button
              type="submit"
              className="mayra-accent-btn px-3 py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Goal</span>
            </button>
          </form>

          <div className="flex items-center gap-2 text-xs">
            {(["all", "Career", "Personal"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGoalFilterCat(cat)}
                className={`px-3 py-1 rounded-lg cursor-pointer border ${
                  goalFilterCat === cat ? "mayra-accent-btn" : "mayra-panel"
                }`}
                style={{ borderColor: "var(--m-border)" }}
              >
                {cat === "all" ? "All Goals" : `${cat} Goals`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredGoals.map((g) => (
              <div key={g.id} className="mayra-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase" style={{ color: "var(--m-accent)" }}>
                      <span>{g.category}</span>
                      <span>·</span>
                      <span>{g.horizon}</span>
                      {g.targetDate && <span>· Target {g.targetDate}</span>}
                    </div>
                    <div className={`font-bold text-sm mt-0.5 flex items-center gap-1.5 ${g.completed ? "line-through opacity-70" : ""}`}>
                      {g.emoji && <span>{g.emoji}</span>}
                      <span>{g.title}</span>
                    </div>
                    {g.notes && (
                      <div className="text-[11px] mt-1 opacity-80" style={{ color: "var(--m-muted)" }}>
                        {g.notes}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMyLife({
                        ...myLife,
                        goals: myLife.goals.filter((x) => x.id !== g.id),
                      })
                    }
                    className="opacity-60 hover:text-rose-400 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={g.completed ? 100 : g.progress}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onUpdateMyLife({
                        ...myLife,
                        goals: myLife.goals.map((x) =>
                          x.id === g.id ? { ...x, progress: val, completed: val >= 100 } : x
                        ),
                      });
                    }}
                    className="flex-1 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                  <span className="text-xs font-mono-tabular font-bold w-10 text-right">
                    {g.completed ? 100 : g.progress}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MY ROADMAP */}
      {tab === "roadmap" && (
        <div className="space-y-3">
          <form onSubmit={addMilestone} className="mayra-card p-3.5 grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
            <input
              type="text"
              value={milePhase}
              onChange={(e) => setMilePhase(e.target.value)}
              placeholder="Phase (e.g. Phase 1 · Foundations)"
              className="mayra-input px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={mileTitle}
              onChange={(e) => setMileTitle(e.target.value)}
              placeholder="Learning milestone..."
              className="mayra-input md:col-span-2 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={mileTargetDate}
              onChange={(e) => setMileTargetDate(e.target.value)}
              className="mayra-input px-3 py-2 text-xs font-mono-tabular"
            />
            <button
              type="submit"
              className="mayra-accent-btn px-3 py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Milestone</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {myLife.milestones.map((m) => (
              <div key={m.id} className="mayra-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-[11px] font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
                    <span>{m.phase}</span>
                    {m.targetDate && (
                      <span className="font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                        · Target: {m.targetDate}
                      </span>
                    )}
                  </div>
                  <div className={`font-bold text-sm flex items-center gap-1.5 ${m.completed ? "line-through opacity-70" : ""}`}>
                    {m.emoji && <span>{m.emoji}</span>}
                    <span>{m.title}</span>
                  </div>
                  {m.notes && (
                    <div className="text-[11px] opacity-80" style={{ color: "var(--m-muted)" }}>
                      {m.notes}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 sm:w-64">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="10"
                    value={m.completed ? 100 : m.progress}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onUpdateMyLife({
                        ...myLife,
                        milestones: myLife.milestones.map((x) =>
                          x.id === m.id ? { ...x, progress: val, completed: val >= 100 } : x
                        ),
                      });
                    }}
                    className="flex-1 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                  <span className="text-xs font-mono-tabular font-bold w-10 text-right">
                    {m.completed ? 100 : m.progress}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMyLife({
                        ...myLife,
                        milestones: myLife.milestones.filter((x) => x.id !== m.id),
                      })
                    }
                    className="opacity-60 hover:text-rose-400 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PROGRESS REPORTS */}
      {tab === "reports" && (
        <div className="space-y-4">
          <div className="mayra-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(["daily", "weekly", "monthly"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setReportPeriod(p)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer border ${
                    reportPeriod === p ? "mayra-accent-btn" : "mayra-panel"
                  }`}
                  style={{ borderColor: "var(--m-border)" }}
                >
                  {p} Report
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const prompt = `Analyze my ${reportPeriod} My Life progress report and give actionable coaching:\n- Routine Completion (${reportPeriod}): ${reportStats.routinePct}% (${reportStats.completedSlots}/${reportStats.totalRoutineSlots} task check-ins)\n- Active Tasks: ${myLife.routines.map((r) => `${r.title} (${r.streak}d streak)`).join(", ") || "None"}\n- Goals: ${myLife.goals.length} total, ${reportStats.goalsCompleted} completed, avg progress ${reportStats.avgGoalProgress}%\n- Career Roadmap: ${myLife.milestones.length} milestones, ${reportStats.roadmapDone} completed, avg progress ${reportStats.avgRoadmapProgress}%`;
                onAskMayraReport(reportPeriod, prompt);
              }}
              className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask MAYRA for AI Coaching</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="mayra-card p-4">
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {reportPeriod.toUpperCase()} ROUTINE RATE
              </div>
              <div className="text-2xl font-extrabold font-mono-tabular mt-1" style={{ color: "var(--m-accent)" }}>
                {reportStats.routinePct}%
              </div>
              <div className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>
                {reportStats.completedSlots} / {reportStats.totalRoutineSlots} completions
              </div>
            </div>

            <div className="mayra-card p-4">
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                TOP ROUTINE STREAK
              </div>
              <div className="text-2xl font-extrabold font-mono-tabular text-amber-400 mt-1">
                {maxStreak} Days
              </div>
              <div className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>
                Across {myLife.routines.length} tracked habits
              </div>
            </div>

            <div className="mayra-card p-4">
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                GOALS PROGRESS
              </div>
              <div className="text-2xl font-extrabold font-mono-tabular text-emerald-400 mt-1">
                {reportStats.avgGoalProgress}%
              </div>
              <div className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>
                {reportStats.goalsCompleted} / {myLife.goals.length} completed
              </div>
            </div>

            <div className="mayra-card p-4">
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                ROADMAP MILESTONES
              </div>
              <div className="text-2xl font-extrabold font-mono-tabular mt-1" style={{ color: "var(--m-accent)" }}>
                {reportStats.avgRoadmapProgress}%
              </div>
              <div className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>
                {reportStats.roadmapDone} / {myLife.milestones.length} done
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
