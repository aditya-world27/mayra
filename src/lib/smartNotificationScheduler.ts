import {
  AgendaEventItem,
  CustomNotificationAlert,
  DailyRoutineTask,
  NotificationSettings,
  ProjectItem,
} from "../types/mayra";
import {
  formatSpokenNotificationMessage,
  isWithinQuietHours,
} from "../data/welcomeSentences";

export type NotificationCategory = "task" | "routine" | "project" | "custom";
export type NotificationPriority = "normal" | "urgent";

export interface SpokenNotificationItem {
  dedupeKey: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  detail?: string;
  dueLabel?: string;
  spokenText: string;
  desktopPush: boolean;
  soundAllowed: boolean;
}

export interface LocalTaskSnapshot {
  id: string;
  title: string;
  dueDate?: string;
  priority?: "high" | "normal" | "low";
  notes?: string;
  completed?: boolean;
}

export function isCategoryVoiceEnabled(
  prefs: NotificationSettings,
  category: NotificationCategory
): boolean {
  if (prefs.voiceNotificationsEnabled === false || prefs.reminderSound === false) {
    return false;
  }
  const cats = prefs.spokenCategories;
  if (!cats) return true;
  if (category === "task") return cats.tasks !== false;
  if (category === "routine") return cats.routines !== false;
  if (category === "project") return cats.projects !== false;
  return cats.custom !== false;
}

export function evaluateSpokenAlertPolicy(params: {
  prefs: NotificationSettings;
  item: SpokenNotificationItem;
  now: Date;
  inVoiceCall: boolean;
  isSpeaking: boolean;
  isSpeakerMuted: boolean;
}): "speak_now" | "queue_until_call_ends" | "suppress_quiet_hours" | "suppress_disabled" {
  const { prefs, item, now, inVoiceCall, isSpeaking, isSpeakerMuted } = params;
  if (!item.soundAllowed || !isCategoryVoiceEnabled(prefs, item.category)) {
    return "suppress_disabled";
  }
  if (isSpeakerMuted || (prefs.notificationVolume ?? 0.9) <= 0.01) {
    return "suppress_disabled";
  }
  if (
    prefs.quietHoursEnabled &&
    item.priority !== "urgent" &&
    isWithinQuietHours(now, prefs.quietStartHHMM || "23:00", prefs.quietEndHHMM || "07:00")
  ) {
    return "suppress_quiet_hours";
  }
  // If user is in a live voice conversation (or AI is actively speaking), queue normal priority alerts
  // so MAYRA never talks over herself or disrupts hands-free dialogue.
  if ((inVoiceCall || isSpeaking) && item.priority !== "urgent") {
    return "queue_until_call_ends";
  }
  return "speak_now";
}

export function collectDueNotificationItems(params: {
  now: Date;
  userName: string;
  prefs: NotificationSettings;
  routines: DailyRoutineTask[];
  agendaEvents: AgendaEventItem[];
  localTasks: LocalTaskSnapshot[];
  projects: ProjectItem[];
  alreadyFiredKeys: Set<string>;
  intervalLastTs: Record<string, number>;
}): {
  dueItems: SpokenNotificationItem[];
  onceAlertsToDisable: string[];
  updatedIntervalTs: Record<string, number>;
} {
  const {
    now,
    userName,
    prefs,
    routines,
    agendaEvents,
    localTasks,
    projects,
    alreadyFiredKeys,
    intervalLastTs,
  } = params;

  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const dayOfWeek = now.getDay();
  const nowMs = now.getTime();
  const dueItems: SpokenNotificationItem[] = [];
  const onceAlertsToDisable: string[] = [];
  const updatedIntervalTs = { ...intervalLastTs };

  // 1. Routines
  if (prefs.routineReminders) {
    for (const r of routines) {
      if (!r.reminderEnabled || r.timeHHMM !== hhmm) continue;
      if (r.completionDates.includes(today)) continue;
      if (r.recurring === "weekdays" && (dayOfWeek === 0 || dayOfWeek === 6)) continue;
      if (r.recurring === "weekends" && dayOfWeek !== 0 && dayOfWeek !== 6) continue;
      const dedupeKey = `routine:${r.id}:${today}:${hhmm}`;
      if (alreadyFiredKeys.has(dedupeKey)) continue;
      dueItems.push({
        dedupeKey,
        category: "routine",
        priority: r.priority === "high" ? "urgent" : "normal",
        title: r.title,
        dueLabel: hhmm,
        spokenText: formatSpokenNotificationMessage({
          kind: "routine",
          title: r.title,
          dueLabel: hhmm,
          userName,
        }),
        desktopPush: prefs.desktopEnabled,
        soundAllowed: prefs.reminderSound,
      });
    }
  }

  // 2. Agenda Tasks / Work Events due at current HH:MM
  for (const ev of agendaEvents) {
    if (ev.date !== today || ev.timeHHMM !== hhmm) continue;
    const dedupeKey = `agenda:${ev.id}:${today}:${hhmm}`;
    if (alreadyFiredKeys.has(dedupeKey)) continue;
    dueItems.push({
      dedupeKey,
      category: "task",
      priority: "normal",
      title: ev.title,
      detail: ev.category,
      dueLabel: hhmm,
      spokenText: formatSpokenNotificationMessage({
        kind: "task",
        title: ev.title,
        dueLabel: hhmm,
        userName,
      }),
      desktopPush: prefs.desktopEnabled,
      soundAllowed: prefs.reminderSound,
    });
  }

  // 3. Personal Quick Tasks due today (announced once at 09:00 or immediately once per day if overdue/due today & high priority)
  const isMorningBriefMinute = hhmm === "09:00";
  for (const lt of localTasks) {
    if (lt.completed || !lt.dueDate) continue;
    const isOverdueOrToday = lt.dueDate <= today;
    if (!isOverdueOrToday) continue;
    if (!isMorningBriefMinute && lt.priority !== "high") continue;
    const dedupeKey = `ltask:${lt.id}:${today}`;
    if (alreadyFiredKeys.has(dedupeKey)) continue;
    dueItems.push({
      dedupeKey,
      category: "task",
      priority: lt.priority === "high" ? "urgent" : "normal",
      title: lt.title,
      detail: lt.notes,
      dueLabel: lt.dueDate === today ? "today" : `overdue since ${lt.dueDate}`,
      spokenText: formatSpokenNotificationMessage({
        kind: "task",
        title: lt.title,
        dueLabel: lt.dueDate === today ? "today" : `since ${lt.dueDate}`,
        detail: lt.notes,
        userName,
      }),
      desktopPush: prefs.desktopEnabled,
      soundAllowed: prefs.reminderSound,
    });
  }

  // 4. Active Projects reminder (digest at 10:00 daily once if category enabled)
  if (hhmm === "10:00" && projects.some((p) => p.status === "Active")) {
    const activeNames = projects
      .filter((p) => p.status === "Active")
      .slice(0, 3)
      .map((p) => p.title);
    const dedupeKey = `projects-digest:${today}:10:00`;
    if (!alreadyFiredKeys.has(dedupeKey) && activeNames.length > 0) {
      const joined = activeNames.join(", ");
      dueItems.push({
        dedupeKey,
        category: "project",
        priority: "normal",
        title: `Active Projects (${activeNames.length})`,
        detail: joined,
        dueLabel: "10:00",
        spokenText: formatSpokenNotificationMessage({
          kind: "project",
          title: joined,
          dueLabel: "today",
          userName,
        }),
        desktopPush: prefs.desktopEnabled,
        soundAllowed: prefs.reminderSound,
      });
    }
  }

  // 5. Custom Alerts (once, daily, interval)
  for (const al of prefs.customAlerts || []) {
    if (!al.enabled) continue;
    if (al.repeat === "interval") {
      const everyMs = Math.max(1, Number(al.intervalMinutes || 30)) * 60000;
      const prevTs = updatedIntervalTs[al.id];
      if (!prevTs) {
        updatedIntervalTs[al.id] = nowMs;
        continue;
      }
      if (nowMs - prevTs >= everyMs) {
        updatedIntervalTs[al.id] = nowMs;
        const bucket = Math.floor(nowMs / everyMs);
        const dedupeKey = `custom-interval:${al.id}:${bucket}`;
        if (!alreadyFiredKeys.has(dedupeKey)) {
          dueItems.push({
            dedupeKey,
            category: "custom",
            priority: al.priority || "normal",
            title: al.title,
            detail: al.message,
            spokenText: formatSpokenNotificationMessage({
              kind: "custom",
              title: al.title,
              detail: al.message,
              userName,
            }),
            desktopPush: al.desktopPush,
            soundAllowed: al.sound,
          });
        }
      }
      continue;
    }

    if (al.timeHHMM !== hhmm) continue;
    const dedupeKey = `custom:${al.id}:${today}:${hhmm}`;
    if (alreadyFiredKeys.has(dedupeKey)) continue;
    dueItems.push({
      dedupeKey,
      category: "custom",
      priority: al.priority || "normal",
      title: al.title,
      detail: al.message,
      dueLabel: hhmm,
      spokenText: formatSpokenNotificationMessage({
        kind: "custom",
        title: al.title,
        dueLabel: hhmm,
        detail: al.message,
        userName,
      }),
      desktopPush: al.desktopPush,
      soundAllowed: al.sound,
    });
    if (al.repeat === "once") {
      onceAlertsToDisable.push(al.id);
    }
  }

  return { dueItems, onceAlertsToDisable, updatedIntervalTs };
}

export function detectSleepOrClosedGap(
  lastHeartbeatMs: number | null,
  nowMs: number,
  thresholdMs = 180000
): { wasAsleepOrClosed: boolean; gapMinutes: number } {
  if (!lastHeartbeatMs || lastHeartbeatMs <= 0) {
    return { wasAsleepOrClosed: false, gapMinutes: 0 };
  }
  const diff = nowMs - lastHeartbeatMs;
  if (diff > thresholdMs) {
    return {
      wasAsleepOrClosed: true,
      gapMinutes: Math.round(diff / 60000),
    };
  }
  return { wasAsleepOrClosed: false, gapMinutes: 0 };
}

export function buildCustomAlertNotificationItem(
  al: CustomNotificationAlert,
  userName: string
): SpokenNotificationItem {
  return {
    dedupeKey: `manual:${al.id}:${Date.now()}`,
    category: "custom",
    priority: al.priority || "normal",
    title: al.title,
    detail: al.message,
    dueLabel: al.timeHHMM,
    spokenText: formatSpokenNotificationMessage({
      kind: "custom",
      title: al.title,
      dueLabel: al.timeHHMM,
      detail: al.message,
      userName,
    }),
    desktopPush: al.desktopPush,
    soundAllowed: al.sound,
  };
}
