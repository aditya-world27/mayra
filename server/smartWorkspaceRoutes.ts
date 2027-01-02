import type { Express, Response } from "express";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../src/db/index.ts";
import { knowledgeDocuments, mentorProgress, users } from "../src/db/schema.ts";
import { getUserWorkspace, saveUserWorkspace } from "../src/db/users.ts";
import { type AuthRequest, requireAuth } from "../src/middleware/auth.ts";
import { sanitizeErrorMessage } from "./authRoutes.ts";
import { createRateLimiter, recordAudit } from "./security.ts";
import {
  clearEphemeralContext,
  deleteUserMemory,
  detectDuplicateMemories,
  listUserMemories,
  rankMemoriesByRelevance,
  restoreUserMemory,
  retrieveRelevantMemories,
  updateUserMemory,
  upsertUserMemory,
} from "./memoryService.ts";
import {
  CYBERSECURITY_CURRICULUM,
  getJapaneseCurriculumCounts,
  getMentorOverview,
  getMentorTrack,
  gradeCyberQuiz,
  JAPANESE_MINNA_LESSONS,
  saveMentorTrack,
  type CyberTrackState,
  type JapaneseTrackState,
} from "./mentorService.ts";
import {
  acknowledgeReminderNotification,
  completeUserReminder,
  createUserReminder,
  deleteUserReminder,
  getDueRemindersForNotification,
  listUserReminders,
  updateUserReminder,
} from "./remindersService.ts";
import {
  isPlainObject,
  safeId,
  safeString,
  safeStringArray,
  validateMemoryInput,
  validateReminderInput,
  validateTimezone,
  validateWorkspacePayload,
} from "./workspaceValidation.ts";

function extractArrayItems(obj: unknown, key: string): Array<Record<string, unknown>> {
  if (!isPlainObject(obj)) return [];
  const val = obj[key];
  return Array.isArray(val) ? (val.filter(isPlainObject) as Array<Record<string, unknown>>) : [];
}

function findDuplicateTasks(items: Array<{ id: string; title: string; source: string }>) {
  const seen = new Map<string, Array<{ id: string; title: string; source: string }>>();
  for (const item of items) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key) continue;
    const list = seen.get(key) || [];
    list.push(item);
    seen.set(key, list);
  }
  const groups: Array<{ normalizedTitle: string; items: Array<{ id: string; title: string; source: string }> }> = [];
  for (const [normalizedTitle, list] of seen.entries()) {
    if (list.length > 1) {
      groups.push({ normalizedTitle, items: list });
    }
  }
  return groups;
}

export function registerSmartWorkspaceRoutes(app: Express) {
  const workspaceLimiter = createRateLimiter({ windowMs: 60_000, max: 120, keyPrefix: "ws" });

  // =========================================================
  // 1. PERSISTENT MEMORY SYSTEM (USER-SCOPED POSTGRESQL)
  // =========================================================

  app.get("/api/memories", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const category = typeof req.query.category === "string" ? req.query.category : undefined;
      const includeArchived = req.query.includeArchived === "true";
      const includeTrash = req.query.includeTrash === "true";
      const includeEphemeral = req.query.includeEphemeral === "true";
      const list = await listUserMemories(userId, { category, includeArchived, includeTrash, includeEphemeral });
      res.json({ memories: list, count: list.length });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/memories/search", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const q = safeString(req.query.q, 300);
      const limit = Math.max(1, Math.min(30, Number(req.query.limit) || 12));
      const all = await listUserMemories(userId, { includeArchived: req.query.includeArchived === "true" });
      const results = q ? rankMemoriesByRelevance(all, q, limit) : all.slice(0, limit);
      res.json({ results, query: q });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/memories/retrieve", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const query = safeString(req.body?.query, 600);
      const limit = Math.max(1, Math.min(20, Number(req.body?.limit) || 6));
      const memories = await retrieveRelevantMemories(req.dbUserId!, query, limit);
      res.json({ memories });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/memories/duplicates", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const all = await listUserMemories(req.dbUserId!, { includeArchived: true });
      const groups = detectDuplicateMemories(all);
      res.json({ groups, duplicateGroupCount: groups.length });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/memories", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = validateMemoryInput(req.body, false);
      if (!parsed.ok) return res.status(parsed.status).json({ error: parsed.error });
      const result = await upsertUserMemory(req.dbUserId!, {
        id: parsed.data.id,
        key: parsed.data.key || parsed.data.text!.slice(0, 60),
        text: parsed.data.text!,
        category: parsed.data.category,
        source: parsed.data.source,
        tags: parsed.data.tags,
        pinned: parsed.data.pinned,
        archived: parsed.data.archived,
        confidence: parsed.data.confidence,
        ephemeral: parsed.data.ephemeral,
      });
      await recordAudit(
        req.dbUserId!,
        result.updatedExisting ? "memory.updated_deduped" : "memory.created",
        `Memory "${result.memory.key}" (${result.memory.category})`
      );
      res.status(result.updatedExisting ? 200 : 201).json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.patch("/api/memories/:clientId", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = validateMemoryInput(req.body, true);
      if (!parsed.ok) return res.status(parsed.status).json({ error: parsed.error });
      const updated = await updateUserMemory(req.dbUserId!, safeString(req.params.clientId, 120), parsed.data);
      if (!updated) return res.status(404).json({ error: "Memory not found." });
      res.json({ ok: true, memory: updated });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/memories/:clientId", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const permanent = req.query.permanent === "true";
      const ok = await deleteUserMemory(req.dbUserId!, safeString(req.params.clientId, 120), permanent);
      if (!ok) return res.status(404).json({ error: "Memory not found." });
      await recordAudit(req.dbUserId!, permanent ? "memory.deleted_permanent" : "memory.trashed", req.params.clientId);
      res.json({ ok: true, permanent });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/memories/:clientId/restore", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const restored = await restoreUserMemory(req.dbUserId!, safeString(req.params.clientId, 120));
      if (!restored) return res.status(404).json({ error: "Trashed memory not found." });
      res.json({ ok: true, memory: restored });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/memories/ephemeral/clear", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const cleared = await clearEphemeralContext(req.dbUserId!);
      res.json({ ok: true, cleared });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/memories/backup", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const list = await listUserMemories(req.dbUserId!, { includeArchived: true, includeTrash: false });
      res.json({
        app: "mayra-ai",
        type: "memories_backup",
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        memories: list,
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/memories/restore", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const rawList = Array.isArray(req.body?.memories) ? req.body.memories : [];
      if (rawList.length > 300) return res.status(400).json({ error: "Maximum 300 memories per restore batch." });
      let inserted = 0;
      let updated = 0;
      for (const item of rawList) {
        const parsed = validateMemoryInput(item, false);
        if (!parsed.ok || !parsed.data.text) continue;
        const result = await upsertUserMemory(req.dbUserId!, {
          id: parsed.data.id,
          key: parsed.data.key || parsed.data.text.slice(0, 60),
          text: parsed.data.text,
          category: parsed.data.category,
          source: parsed.data.source || "backup_restore",
          tags: parsed.data.tags,
          pinned: parsed.data.pinned,
          archived: parsed.data.archived,
          confidence: parsed.data.confidence,
        });
        if (result.updatedExisting) updated += 1;
        else inserted += 1;
      }
      await recordAudit(req.dbUserId!, "memory.backup_restored", `Restored ${inserted} new, ${updated} merged`);
      res.json({ ok: true, inserted, updated });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // =========================================================
  // 2. UNIFIED REMINDERS & TASK ENGINE
  // =========================================================

  app.get("/api/reminders", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const includeCompleted = req.query.includeCompleted === "true";
      const kind = typeof req.query.kind === "string" ? req.query.kind : undefined;
      const items = await listUserReminders(req.dbUserId!, { includeCompleted, kind });
      res.json({ reminders: items, overdueCount: items.filter((r) => r.overdue).length });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/reminders/due", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const cooldownMinutes = Number(req.query.cooldownMinutes) || 60;
      const due = await getDueRemindersForNotification(req.dbUserId!, cooldownMinutes);
      res.json({ due, count: due.length });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/reminders", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = validateReminderInput(req.body, false);
      if (!parsed.ok) return res.status(parsed.status).json({ error: parsed.error });
      const result = await createUserReminder(req.dbUserId!, parsed.data);
      res.status(result.deduplicated ? 200 : 201).json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.patch("/api/reminders/:clientId", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = validateReminderInput(req.body, true);
      if (!parsed.ok) return res.status(parsed.status).json({ error: parsed.error });
      const updated = await updateUserReminder(req.dbUserId!, safeString(req.params.clientId, 120), parsed.data);
      if (!updated) return res.status(404).json({ error: "Reminder not found." });
      res.json({ ok: true, reminder: updated });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/reminders/:clientId/complete", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const result = await completeUserReminder(req.dbUserId!, safeString(req.params.clientId, 120));
      if (!result) return res.status(404).json({ error: "Reminder not found." });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/reminders/:clientId/ack-notify", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const ok = await acknowledgeReminderNotification(req.dbUserId!, safeString(req.params.clientId, 120));
      if (!ok) return res.status(404).json({ error: "Reminder not found." });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/reminders/:clientId", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const ok = await deleteUserReminder(req.dbUserId!, safeString(req.params.clientId, 120));
      if (!ok) return res.status(404).json({ error: "Reminder not found." });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // Unified task & reminder inbox (combines DB reminders + My Day routines + agenda events)
  app.get("/api/workspace/inbox", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const [reminderItems, ws] = await Promise.all([
        listUserReminders(userId, { includeCompleted: false }),
        getUserWorkspace(userId),
      ]);
      const todayIso = new Date().toISOString().slice(0, 10);
      const routines = extractArrayItems(ws.myLife, "routines").map((r) => ({
        id: String(r.id || ""),
        title: String(r.title || "Routine"),
        source: "myday_routine",
        dueAt: r.timeHHMM ? `${todayIso}T${String(r.timeHHMM)}:00` : null,
        priority: String(r.priority || "medium"),
        completed: Array.isArray(r.completionDates) && r.completionDates.includes(todayIso),
        overdue: false,
      }));
      const events = extractArrayItems(ws.productivity, "agendaEvents")
        .filter((ev) => String(ev.date || "") >= todayIso)
        .map((ev) => ({
          id: String(ev.id || ""),
          title: String(ev.title || "Event"),
          source: "agenda_event",
          dueAt: ev.date ? `${String(ev.date)}T${String(ev.timeHHMM || "09:00")}:00` : null,
          priority: "medium",
          completed: false,
          overdue: false,
        }));

      res.json({
        inbox: [
          ...reminderItems.map((r) => ({
            id: r.id,
            title: r.title,
            source: "reminder",
            dueAt: r.dueAt,
            priority: r.priority,
            completed: r.completed,
            overdue: r.overdue,
            recurrence: r.recurrence,
          })),
          ...routines,
          ...events,
        ],
        counts: {
          reminders: reminderItems.length,
          overdue: reminderItems.filter((r) => r.overdue).length,
          routinesToday: routines.length,
          upcomingEvents: events.length,
        },
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // =========================================================
  // 3. SMART MENTOR (CYBERSECURITY DEFENSIVE + JAPANESE N5)
  // =========================================================

  app.get("/api/mentor/overview", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const overview = await getMentorOverview(req.dbUserId!);
      res.json(overview);
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/mentor/cybersecurity", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const track = await getMentorTrack(req.dbUserId!, "cybersecurity", {
        completedLessonIds: [],
        quizScores: {},
        totalMinutes: 0,
        streakDays: 0,
        lastStudyDate: null,
        revisionQueue: [],
      });
      res.json({
        curriculum: CYBERSECURITY_CURRICULUM,
        progress: track.state,
        weeklyMinutes: track.weeklyMinutes,
        lastStudiedAt: track.lastStudiedAt,
        policy: "Defensive & ethical local-lab learning only.",
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/mentor/cybersecurity/lesson", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const lessonId = safeString(req.body?.lessonId, 80);
      const lesson = CYBERSECURITY_CURRICULUM.find((l) => l.id === lessonId);
      if (!lesson) return res.status(404).json({ error: "Cybersecurity lesson not found." });
      const minutes = Math.max(0, Math.min(240, Number(req.body?.minutes) || lesson.durationMinutes));

      const current = await getMentorTrack<CyberTrackState & Record<string, unknown>>(req.dbUserId!, "cybersecurity", {
        completedLessonIds: [],
        quizScores: {},
        totalMinutes: 0,
        streakDays: 0,
        lastStudyDate: null,
        revisionQueue: [],
      });

      const completed = Array.from(new Set([...current.state.completedLessonIds, lessonId]));
      const today = new Date().toISOString().slice(0, 10);
      const nextState: CyberTrackState = {
        ...current.state,
        completedLessonIds: completed,
        totalMinutes: (current.state.totalMinutes || 0) + minutes,
        lastStudyDate: today,
        revisionQueue: Array.from(new Set([...current.state.revisionQueue, lessonId])).slice(-20),
      };
      const saved = await saveMentorTrack(req.dbUserId!, "cybersecurity", nextState as unknown as Record<string, unknown>, minutes);
      res.json({ ok: true, progress: nextState, ...saved });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/mentor/cybersecurity/quiz", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const lessonId = safeString(req.body?.lessonId, 80);
      const answers = Array.isArray(req.body?.answers) ? req.body.answers.map(Number) : [];
      const graded = gradeCyberQuiz(lessonId, answers);
      if (!graded.ok) return res.status(404).json({ error: graded.error });

      const current = await getMentorTrack<CyberTrackState & Record<string, unknown>>(req.dbUserId!, "cybersecurity", {
        completedLessonIds: [],
        quizScores: {},
        totalMinutes: 0,
        streakDays: 0,
        lastStudyDate: null,
        revisionQueue: [],
      });
      const nextState: CyberTrackState = {
        ...current.state,
        quizScores: {
          ...current.state.quizScores,
          [lessonId]: { score: graded.score, total: graded.total, takenAt: new Date().toISOString() },
        },
        lastStudyDate: new Date().toISOString().slice(0, 10),
      };
      await saveMentorTrack(req.dbUserId!, "cybersecurity", nextState as unknown as Record<string, unknown>, 10);
      res.json({ ...graded, progress: nextState });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/mentor/japanese", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const track = await getMentorTrack(req.dbUserId!, "japanese", {
        masteredHiragana: [],
        masteredKatakana: [],
        masteredKanji: [],
        completedMinnaLessons: [],
        quizScores: {},
        totalMinutes: 0,
        lastStudyDate: null,
        revisionQueue: [],
      });
      res.json({
        counts: getJapaneseCurriculumCounts(),
        minnaLessons: JAPANESE_MINNA_LESSONS,
        progress: track.state,
        weeklyMinutes: track.weeklyMinutes,
        lastStudiedAt: track.lastStudiedAt,
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/mentor/japanese/progress", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const body = isPlainObject(req.body) ? req.body : {};
      const current = await getMentorTrack<JapaneseTrackState & Record<string, unknown>>(req.dbUserId!, "japanese", {
        masteredHiragana: [],
        masteredKatakana: [],
        masteredKanji: [],
        completedMinnaLessons: [],
        quizScores: {},
        totalMinutes: 0,
        lastStudyDate: null,
        revisionQueue: [],
      });

      const minutes = Math.max(0, Math.min(240, Number(body.addMinutes) || 0));
      const nextState: JapaneseTrackState = {
        ...current.state,
        masteredHiragana: Array.isArray(body.masteredHiragana)
          ? safeStringArray(body.masteredHiragana, 60, 8)
          : current.state.masteredHiragana,
        masteredKatakana: Array.isArray(body.masteredKatakana)
          ? safeStringArray(body.masteredKatakana, 60, 8)
          : current.state.masteredKatakana,
        masteredKanji: Array.isArray(body.masteredKanji)
          ? safeStringArray(body.masteredKanji, 120, 8)
          : current.state.masteredKanji,
        completedMinnaLessons: Array.isArray(body.completedMinnaLessons)
          ? Array.from(new Set(body.completedMinnaLessons.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 50)))
          : current.state.completedMinnaLessons,
        revisionQueue: Array.isArray(body.revisionQueue)
          ? safeStringArray(body.revisionQueue, 100, 40)
          : current.state.revisionQueue,
        totalMinutes: (current.state.totalMinutes || 0) + minutes,
        lastStudyDate: minutes > 0 ? new Date().toISOString().slice(0, 10) : current.state.lastStudyDate,
      };
      const saved = await saveMentorTrack(req.dbUserId!, "japanese", nextState as unknown as Record<string, unknown>, minutes);
      res.json({ ok: true, progress: nextState, ...saved });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // =========================================================
  // 4. GLOBAL SEARCH, BRIEFING, WEEKLY REPORT, BACKUP, SETUP
  // =========================================================

  app.get("/api/workspace/search", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const q = safeString(req.query.q, 200).toLowerCase();
      if (!q) return res.json({ query: "", results: [], total: 0 });

      const [ws, mems, rems, docs] = await Promise.all([
        getUserWorkspace(userId),
        listUserMemories(userId, { includeArchived: true }),
        listUserReminders(userId, { includeCompleted: true }),
        db
          .select({
            clientId: knowledgeDocuments.clientId,
            name: knowledgeDocuments.name,
            previewText: knowledgeDocuments.previewText,
            summaryShort: knowledgeDocuments.summaryShort,
            category: knowledgeDocuments.category,
          })
          .from(knowledgeDocuments)
          .where(and(eq(knowledgeDocuments.userId, userId), isNull(knowledgeDocuments.deletedAt))),
      ]);

      const results: Array<{ type: string; id: string; title: string; snippet: string; section: string }> = [];
      const pushIfMatch = (type: string, id: string, title: string, text: string, section: string) => {
        if (`${title} ${text}`.toLowerCase().includes(q)) {
          results.push({ type, id, title, snippet: text.slice(0, 180), section });
        }
      };

      for (const m of mems) pushIfMatch("memory", m.id, m.key, m.text, "intelligence");
      for (const r of rems) pushIfMatch("reminder", r.id, r.title, r.notes || r.dueAt, "myday");
      for (const d of docs) pushIfMatch("document", d.clientId, d.name, d.summaryShort || d.previewText, "files");
      for (const g of extractArrayItems(ws.myLife, "goals")) {
        pushIfMatch("goal", String(g.id || ""), String(g.title || ""), String(g.category || ""), "goals");
      }
      for (const rt of extractArrayItems(ws.myLife, "routines")) {
        pushIfMatch("routine", String(rt.id || ""), String(rt.title || ""), String(rt.timeHHMM || ""), "myday");
      }
      for (const n of extractArrayItems(ws.productivity, "notes")) {
        pushIfMatch("note", String(n.id || ""), String(n.title || ""), String(n.content || ""), "productivity");
      }
      for (const wf of Array.isArray(ws.workflows) ? ws.workflows : []) {
        pushIfMatch("workflow", String(wf.id || ""), String(wf.name || ""), String(wf.description || ""), "automation");
      }
      for (const c of extractArrayItems(ws.vault, "commands")) {
        pushIfMatch("command", String(c.id || ""), String(c.title || ""), String(c.command || ""), "commands");
      }
      for (const pr of extractArrayItems(ws.vault, "prompts")) {
        pushIfMatch("prompt", String(pr.id || ""), String(pr.title || ""), String(pr.prompt || ""), "intelligence");
      }

      res.json({ query: q, results: results.slice(0, 60), total: results.length });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // Real-data daily briefing (NEVER invents completed tasks, hours, or streaks)
  app.get("/api/workspace/briefing", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const [ws, rems, mentor, mems] = await Promise.all([
        getUserWorkspace(userId),
        listUserReminders(userId, { includeCompleted: false }),
        getMentorOverview(userId),
        listUserMemories(userId, { includeArchived: false }),
      ]);
      const todayIso = new Date().toISOString().slice(0, 10);
      const goals = extractArrayItems(ws.myLife, "goals");
      const routines = extractArrayItems(ws.myLife, "routines");
      const doneToday = routines.filter(
        (r) => Array.isArray(r.completionDates) && r.completionDates.includes(todayIso)
      ).length;
      const overdueReminders = rems.filter((r) => r.overdue);
      const activeGoals = goals.filter((g) => !g.completed);

      res.json({
        generatedAt: new Date().toISOString(),
        date: todayIso,
        hasData: Boolean(goals.length || routines.length || rems.length || mems.length || mentor.weeklyReport.totalMinutesThisWeek > 0),
        summary: {
          activeGoals: activeGoals.length,
          completedGoals: goals.length - activeGoals.length,
          routinesTotal: routines.length,
          routinesCompletedToday: doneToday,
          openReminders: rems.length,
          overdueReminders: overdueReminders.length,
          savedMemories: mems.length,
          weeklyMentorMinutes: mentor.weeklyReport.totalMinutesThisWeek,
        },
        topOverdue: overdueReminders.slice(0, 5),
        nextMentorSteps: {
          cybersecurity: mentor.cybersecurity.nextLesson?.title || "All current lessons completed",
          japanese: mentor.japanese.nextMinnaLesson?.title || "All listed Minna lessons completed",
        },
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/workspace/weekly-report", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const [ws, rems, mentor] = await Promise.all([
        getUserWorkspace(userId),
        listUserReminders(userId, { includeCompleted: true }),
        getMentorOverview(userId),
      ]);
      const weekAgoMs = Date.now() - 7 * 86_400_000;
      const completedRemindersThisWeek = rems.filter(
        (r) => r.completed && r.completedAt && Date.parse(r.completedAt) >= weekAgoMs
      ).length;
      const goals = extractArrayItems(ws.myLife, "goals");
      const completedGoals = goals.filter((g) => Boolean(g.completed)).length;
      const subjects = extractArrayItems(ws.learning, "subjects");
      const totalLoggedHours = Number(
        subjects.reduce((acc, s) => acc + (Number(s.hoursLogged) || 0), 0).toFixed(1)
      );

      res.json({
        windowDays: 7,
        generatedAt: new Date().toISOString(),
        completedRemindersThisWeek,
        completedGoalsTotal: completedGoals,
        totalGoals: goals.length,
        totalLoggedHours,
        mentor: mentor.weeklyReport,
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/workspace/duplicates", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const [mems, rems, ws] = await Promise.all([
        listUserMemories(userId, { includeArchived: true }),
        listUserReminders(userId, { includeCompleted: false }),
        getUserWorkspace(userId),
      ]);
      const taskItems = [
        ...rems.map((r) => ({ id: r.id, title: r.title, source: "reminder" })),
        ...extractArrayItems(ws.myLife, "routines").map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          source: "routine",
        })),
        ...extractArrayItems(ws.myLife, "goals").map((g) => ({
          id: String(g.id || ""),
          title: String(g.title || ""),
          source: "goal",
        })),
      ];
      res.json({
        duplicateMemories: detectDuplicateMemories(mems),
        duplicateTasks: findDuplicateTasks(taskItems),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/workspace/roadmap-suggestions", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const mentor = await getMentorOverview(req.dbUserId!);
      const suggestions: Array<{ track: string; title: string; reason: string; durationMinutes: number }> = [];
      if (mentor.cybersecurity.nextLesson) {
        suggestions.push({
          track: "cybersecurity",
          title: mentor.cybersecurity.nextLesson.title,
          reason: `Next uncompleted lesson (${mentor.cybersecurity.completedLessons}/${mentor.cybersecurity.totalLessons} done).`,
          durationMinutes: mentor.cybersecurity.nextLesson.durationMinutes,
        });
      }
      if (mentor.japanese.nextMinnaLesson) {
        suggestions.push({
          track: "japanese",
          title: `Minna no Nihongo Lesson ${mentor.japanese.nextMinnaLesson.lesson}: ${mentor.japanese.nextMinnaLesson.title}`,
          reason: `Hiragana ${mentor.japanese.hiraganaMastered}/${mentor.japanese.hiraganaTotal}, Kanji ${mentor.japanese.kanjiMastered}/${mentor.japanese.kanjiTotal}.`,
          durationMinutes: 25,
        });
      }
      res.json({ suggestions });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/workspace/sync-status", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const ws = await getUserWorkspace(req.dbUserId!);
      res.json({
        version: ws.version ?? 1,
        updatedAt: ws.updatedAt,
        initialized: Boolean(ws.initialized),
        backend: "postgresql",
        counts: {
          memories: ws.memories?.length || 0,
          projects: ws.projects?.length || 0,
          sessions: ws.sessions?.length || 0,
          workflows: ws.workflows?.length || 0,
          shortcuts: ws.shortcuts?.length || 0,
        },
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // Private first-run initializer (no hardcoded personal details in source code)
  app.post("/api/workspace/onboarding-init", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const body = isPlainObject(req.body) ? req.body : {};
      const displayName = safeString(body.displayName, 80);
      const timezone = validateTimezone(body.timezone);
      const focusAreas = safeStringArray(body.focusAreas, 8, 60);
      const firstGoalTitle = safeString(body.firstGoalTitle, 160);
      const dailyStudyMinutes = Math.max(0, Math.min(480, Math.round(Number(body.dailyStudyMinutes) || 0)));

      const profile = {
        name: displayName || req.dbUser?.displayName || "",
        timezone,
        focusAreas,
        dailyStudyMinutes,
        initializedAt: new Date().toISOString(),
      };
      const goals = firstGoalTitle
        ? [
            {
              id: safeId(undefined, "goal"),
              title: firstGoalTitle,
              category: focusAreas[0] || "Personal",
              horizon: "Short-Term",
              progress: 0,
              completed: false,
              createdAt: new Date().toISOString(),
            },
          ]
        : [];
      const subjects = focusAreas.map((area) => ({
        id: safeId(area.toLowerCase().replace(/[^a-z0-9]+/g, "-"), "subj"),
        name: area,
        currentModule: "",
        hoursLogged: 0,
        targetHours: Math.max(10, Math.round((dailyStudyMinutes * 30) / 60) || 20),
        topics: [],
        notes: "",
      }));

      const saved = await saveUserWorkspace(userId, {
        profile,
        myLife: { goals, milestones: [], routines: [] },
        productivity: { notes: [], focusMinutesToday: 0, completedPomodoros: 0, agendaEvents: [] },
        learning: { subjects },
      });

      await db
        .update(users)
        .set({ onboardingCompleted: true, updatedAt: new Date() })
        .where(eq(users.id, userId));
      await recordAudit(userId, "workspace.onboarding_init", "Initialized personal workspace profile");
      res.json({ ...saved, profile });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/workspace/backup", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const [ws, rems, mentorRows] = await Promise.all([
        getUserWorkspace(userId),
        listUserReminders(userId, { includeCompleted: true }),
        db.select().from(mentorProgress).where(eq(mentorProgress.userId, userId)),
      ]);
      res.json({
        app: "mayra-ai",
        type: "workspace_backup",
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        workspace: ws,
        reminders: rems,
        mentorProgress: mentorRows.map((m) => ({
          track: m.track,
          state: m.stateJson,
          weeklyMinutes: m.weeklyMinutes,
          lastStudiedAt: m.lastStudiedAt ? m.lastStudiedAt.toISOString() : null,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/workspace/restore", requireAuth, workspaceLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const backup = isPlainObject(req.body?.workspace) ? req.body.workspace : req.body;
      const parsed = validateWorkspacePayload(backup);
      if (!parsed.ok) return res.status(parsed.status).json({ error: parsed.error });
      // Explicitly omit baseVersion during full user-requested restore
      delete parsed.payload.baseVersion;
      const saved = await saveUserWorkspace(userId, parsed.payload);
      await recordAudit(userId, "workspace.backup_restored", "Restored workspace backup");
      res.json({ ...saved });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });
}
