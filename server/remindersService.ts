import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "../src/db/index.ts";
import { reminders } from "../src/db/schema.ts";
import { safeId, validateTimezone, type ReminderInput } from "./workspaceValidation.ts";

export interface ReminderDto {
  id: string;
  title: string;
  notes: string;
  kind: string;
  dueAt: string;
  timezone: string;
  recurrence: string;
  priority: string;
  completed: boolean;
  completedAt: string | null;
  linkedModule: string | null;
  linkedRefId: string | null;
  dedupeKey: string | null;
  lastNotifiedAt: string | null;
  version: number;
  overdue: boolean;
  createdAt: string;
  updatedAt: string;
}

function toDto(row: typeof reminders.$inferSelect, nowMs = Date.now()): ReminderDto {
  const dueMs = Date.parse(row.dueAt);
  return {
    id: row.clientId,
    title: row.title,
    notes: row.notes || "",
    kind: row.kind,
    dueAt: row.dueAt,
    timezone: row.timezone || "UTC",
    recurrence: row.recurrence || "none",
    priority: row.priority || "medium",
    completed: Boolean(row.completed),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    linkedModule: row.linkedModule || null,
    linkedRefId: row.linkedRefId || null,
    dedupeKey: row.dedupeKey || null,
    lastNotifiedAt: row.lastNotifiedAt ? row.lastNotifiedAt.toISOString() : null,
    version: row.version || 1,
    overdue: !row.completed && !row.deletedAt && Number.isFinite(dueMs) && dueMs < nowMs,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function getWeekdayInTimezone(date: Date, timezone: string): number {
  const tz = validateTimezone(timezone);
  const label = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: tz }).format(date);
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return map[label] ?? date.getUTCDay();
}

export function computeNextOccurrence(dueAtIso: string, recurrence: string, timezone = "UTC"): string | null {
  const baseMs = Date.parse(dueAtIso);
  if (!Number.isFinite(baseMs)) return null;
  const rule = (recurrence || "none").toLowerCase();
  if (rule === "none") return null;

  const d = new Date(baseMs);
  if (rule === "daily") {
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString();
  }
  if (rule === "weekdays") {
    do {
      d.setUTCDate(d.getUTCDate() + 1);
    } while ([0, 6].includes(getWeekdayInTimezone(d, timezone)));
    return d.toISOString();
  }
  if (rule === "weekends") {
    do {
      d.setUTCDate(d.getUTCDate() + 1);
    } while (![0, 6].includes(getWeekdayInTimezone(d, timezone)));
    return d.toISOString();
  }
  if (rule === "weekly") {
    d.setUTCDate(d.getUTCDate() + 7);
    return d.toISOString();
  }
  if (rule === "monthly") {
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.toISOString();
  }
  return null;
}

export async function listUserReminders(
  userId: number,
  opts: { includeCompleted?: boolean; kind?: string } = {}
): Promise<ReminderDto[]> {
  const conds = [eq(reminders.userId, userId), isNull(reminders.deletedAt)];
  if (!opts.includeCompleted) conds.push(eq(reminders.completed, false));
  if (opts.kind && opts.kind !== "all") conds.push(eq(reminders.kind, opts.kind));

  const rows = await db
    .select()
    .from(reminders)
    .where(and(...conds))
    .orderBy(asc(reminders.dueAt));

  const nowMs = Date.now();
  return rows.map((r) => toDto(r, nowMs));
}

export async function createUserReminder(
  userId: number,
  input: ReminderInput
): Promise<{ reminder: ReminderDto; deduplicated: boolean }> {
  const now = new Date();
  const title = (input.title || "Reminder").trim();
  const dueAt = input.dueAt || now.toISOString();
  const dedupeKey =
    input.dedupeKey ||
    `${title.toLowerCase().replace(/\s+/g, "_").slice(0, 60)}::${dueAt.slice(0, 16)}`;

  // Avoid duplicate active reminders with identical dedupeKey
  const existing = await db
    .select()
    .from(reminders)
    .where(
      and(
        eq(reminders.userId, userId),
        eq(reminders.dedupeKey, dedupeKey),
        eq(reminders.completed, false),
        isNull(reminders.deletedAt)
      )
    )
    .limit(1);

  if (existing[0]) {
    return { reminder: toDto(existing[0]), deduplicated: true };
  }

  const clientId = safeId(input.id, "rem");
  const [inserted] = await db
    .insert(reminders)
    .values({
      userId,
      clientId,
      title,
      notes: input.notes || "",
      kind: input.kind || "reminder",
      dueAt,
      timezone: validateTimezone(input.timezone),
      recurrence: input.recurrence || "none",
      priority: input.priority || "medium",
      completed: Boolean(input.completed),
      completedAt: input.completed ? now : null,
      linkedModule: input.linkedModule || null,
      linkedRefId: input.linkedRefId || null,
      dedupeKey,
      version: 1,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return { reminder: toDto(inserted), deduplicated: false };
}

export async function updateUserReminder(
  userId: number,
  clientId: string,
  patch: ReminderInput
): Promise<ReminderDto | null> {
  const rows = await db
    .select()
    .from(reminders)
    .where(and(eq(reminders.userId, userId), eq(reminders.clientId, clientId), isNull(reminders.deletedAt)))
    .limit(1);
  if (!rows[0]) return null;
  const prev = rows[0];
  const now = new Date();
  const nextCompleted = patch.completed !== undefined ? patch.completed : prev.completed;

  const [updated] = await db
    .update(reminders)
    .set({
      title: patch.title !== undefined ? patch.title : prev.title,
      notes: patch.notes !== undefined ? patch.notes : prev.notes,
      kind: patch.kind !== undefined ? patch.kind : prev.kind,
      dueAt: patch.dueAt !== undefined ? patch.dueAt : prev.dueAt,
      timezone: patch.timezone !== undefined ? validateTimezone(patch.timezone) : prev.timezone,
      recurrence: patch.recurrence !== undefined ? patch.recurrence : prev.recurrence,
      priority: patch.priority !== undefined ? patch.priority : prev.priority,
      completed: nextCompleted,
      completedAt: nextCompleted ? prev.completedAt || now : null,
      linkedModule: patch.linkedModule !== undefined ? patch.linkedModule : prev.linkedModule,
      linkedRefId: patch.linkedRefId !== undefined ? patch.linkedRefId : prev.linkedRefId,
      dedupeKey: patch.dedupeKey !== undefined ? patch.dedupeKey : prev.dedupeKey,
      version: (prev.version || 1) + 1,
      updatedAt: now,
    })
    .where(and(eq(reminders.id, prev.id), eq(reminders.userId, userId)))
    .returning();

  return updated ? toDto(updated) : null;
}

export async function completeUserReminder(
  userId: number,
  clientId: string
): Promise<{ completed: ReminderDto; nextOccurrence: ReminderDto | null } | null> {
  const rows = await db
    .select()
    .from(reminders)
    .where(and(eq(reminders.userId, userId), eq(reminders.clientId, clientId), isNull(reminders.deletedAt)))
    .limit(1);
  if (!rows[0]) return null;
  const current = rows[0];
  const now = new Date();

  const [doneRow] = await db
    .update(reminders)
    .set({
      completed: true,
      completedAt: now,
      version: (current.version || 1) + 1,
      updatedAt: now,
    })
    .where(and(eq(reminders.id, current.id), eq(reminders.userId, userId)))
    .returning();

  let nextOccurrence: ReminderDto | null = null;
  const nextDueAt = computeNextOccurrence(current.dueAt, current.recurrence, current.timezone);
  if (nextDueAt) {
    const created = await createUserReminder(userId, {
      title: current.title,
      notes: current.notes,
      kind: current.kind,
      dueAt: nextDueAt,
      timezone: current.timezone,
      recurrence: current.recurrence,
      priority: current.priority,
      linkedModule: current.linkedModule,
      linkedRefId: current.linkedRefId,
    });
    nextOccurrence = created.reminder;
  }

  return { completed: toDto(doneRow), nextOccurrence };
}

export async function deleteUserReminder(userId: number, clientId: string): Promise<boolean> {
  const rows = await db
    .update(reminders)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reminders.userId, userId), eq(reminders.clientId, clientId), isNull(reminders.deletedAt)))
    .returning({ id: reminders.id });
  return rows.length > 0;
}

export async function getDueRemindersForNotification(
  userId: number,
  cooldownMinutes = 60
): Promise<ReminderDto[]> {
  const active = await listUserReminders(userId, { includeCompleted: false });
  const nowMs = Date.now();
  const cooldownMs = Math.max(5, cooldownMinutes) * 60_000;
  return active.filter((r) => {
    const dueMs = Date.parse(r.dueAt);
    if (!Number.isFinite(dueMs) || dueMs > nowMs) return false;
    if (r.lastNotifiedAt) {
      const lastMs = Date.parse(r.lastNotifiedAt);
      if (Number.isFinite(lastMs) && nowMs - lastMs < cooldownMs) return false;
    }
    return true;
  });
}

export async function acknowledgeReminderNotification(userId: number, clientId: string): Promise<boolean> {
  const rows = await db
    .update(reminders)
    .set({ lastNotifiedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reminders.userId, userId), eq(reminders.clientId, clientId)))
    .returning({ id: reminders.id });
  return rows.length > 0;
}
