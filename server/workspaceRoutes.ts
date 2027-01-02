import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import type { Express, Response } from "express";
import { and, desc, eq, gte, ilike, isNotNull, isNull, or, sql } from "drizzle-orm";
import JSZip from "jszip";
import { GoogleGenAI } from "@google/genai";
import { db } from "../src/db/index.ts";
import {
  auditLogs,
  backgroundJobs,
  chatSessions,
  conversationFolders,
  conversationMessages,
  knowledgeCollections,
  knowledgeDocuments,
  usageLogs,
} from "../src/db/schema.ts";
import { type AuthRequest, optionalAuth, requireAuth } from "../src/middleware/auth.ts";
import { getUserDecryptedKeys, sanitizeErrorMessage } from "./authRoutes.ts";
import {
  buildProviderCatalog,
  completeWithProviderManager,
  enforceRoutingPolicy,
  loadProviderVault,
  resolveModelPricingTier,
} from "./providerManager.ts";
import { recordAudit } from "./security.ts";

const execFileAsync = promisify(execFile);

function isLoopbackReq(req: AuthRequest): boolean {
  const remote = req.socket.remoteAddress || "";
  const fwd = String(req.headers["x-forwarded-for"] || "").trim();
  const host = String(req.headers.host || "").split(":")[0].toLowerCase();
  const isLocalRemote =
    remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
  const isLocalHost = host === "127.0.0.1" || host === "localhost";
  return isLocalRemote && isLocalHost && !fwd;
}

function autoTitleFromMessages(messages: Array<Record<string, unknown>>, fallback = "New Conversation"): string {
  const firstUser = messages.find((m) => m.role === "user" && typeof m.content === "string" && m.content.trim());
  if (!firstUser) return fallback;
  const raw = String(firstUser.content).replace(/\s+/g, " ").trim();
  if (!raw) return fallback;
  return raw.length > 52 ? `${raw.slice(0, 49)}...` : raw;
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/<\/w:p>/gi, "\n")
    .replace(/<\/row>/gi, "\n")
    .replace(/<\/t>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractReadablePdfText(buf: Buffer): string {
  // Pure JS literal-string PDF stream extractor for simple text-layer PDFs
  const raw = buf.toString("latin1");
  const matches: string[] = [];
  const tjRegex = /\(([^()\\]{2,200}(?:\\.[^()\\]{0,200})*)\)\s*T[jJ]/g;
  let m: RegExpExecArray | null;
  while ((m = tjRegex.exec(raw)) !== null && matches.length < 1500) {
    const cleaned = m[1]
      .replace(/\\([()\\])/g, "$1")
      .replace(/\\n/g, "\n")
      .replace(/[^\x20-\x7E\n\u00A0-\u024F]/g, " ")
      .trim();
    if (cleaned.length > 1) matches.push(cleaned);
  }
  return matches.join(" ").replace(/\s{2,}/g, " ").trim();
}

async function extractTextFromUploadedFile(params: {
  name: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  geminiKey?: string | null;
}): Promise<{ contentText: string; previewText: string }> {
  if (typeof params.textContent === "string" && params.textContent.trim()) {
    const clean = params.textContent.slice(0, 250_000);
    return { contentText: clean, previewText: clean.slice(0, 4000) };
  }

  const b64 = (params.base64Data || "").replace(/^data:[^;]+;base64,/, "").trim();
  if (!b64) {
    return { contentText: "", previewText: "" };
  }
  const buf = Buffer.from(b64, "base64");
  const ext = path.extname(params.name).toLowerCase();
  const mime = (params.mimeType || "").toLowerCase();

  // Plain text / code / csv / markdown / json
  if (
    mime.startsWith("text/") ||
    mime.includes("json") ||
    mime.includes("csv") ||
    mime.includes("xml") ||
    [".txt", ".md", ".csv", ".json", ".ts", ".tsx", ".js", ".jsx", ".py", ".sh", ".sql", ".html", ".css", ".yml", ".yaml", ".log"].includes(ext)
  ) {
    const text = buf.toString("utf8").slice(0, 250_000);
    return { contentText: text, previewText: text.slice(0, 4000) };
  }

  // DOCX via jszip
  if (ext === ".docx" || mime.includes("wordprocessingml")) {
    try {
      const zip = await JSZip.loadAsync(buf);
      const docXml = await zip.file("word/document.xml")?.async("string");
      if (docXml) {
        const text = decodeXmlEntities(docXml).slice(0, 250_000);
        return { contentText: text, previewText: text.slice(0, 4000) };
      }
    } catch {
      // fall through
    }
  }

  // XLSX via jszip
  if (ext === ".xlsx" || mime.includes("spreadsheetml")) {
    try {
      const zip = await JSZip.loadAsync(buf);
      const parts: string[] = [];
      const sharedXml = await zip.file("xl/sharedStrings.xml")?.async("string");
      const sharedStrings: string[] = [];
      if (sharedXml) {
        const siMatches = sharedXml.match(/<si>[\s\S]*?<\/si>/gi) || [];
        for (const si of siMatches) {
          sharedStrings.push(decodeXmlEntities(si));
        }
      }
      const sheetNames = Object.keys(zip.files)
        .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
        .sort();
      for (const sName of sheetNames.slice(0, 6)) {
        const sheetXml = await zip.file(sName)?.async("string");
        if (!sheetXml) continue;
        parts.push(`--- ${path.basename(sName)} ---`);
        const rows = sheetXml.match(/<row[\s\S]*?<\/row>/gi) || [];
        for (const row of rows.slice(0, 200)) {
          const cells = row.match(/<c[\s\S]*?<\/c>/gi) || [];
          const rowVals: string[] = [];
          for (const c of cells) {
            const isShared = /\bt="s"/.test(c);
            const vMatch = c.match(/<v>([^<]*)<\/v>/);
            if (vMatch) {
              const rawVal = vMatch[1];
              rowVals.push(isShared ? sharedStrings[Number(rawVal)] ?? rawVal : rawVal);
            } else {
              const inlineMatch = c.match(/<is>([\s\S]*?)<\/is>/);
              if (inlineMatch) rowVals.push(decodeXmlEntities(inlineMatch[1]));
            }
          }
          if (rowVals.length > 0) parts.push(rowVals.join(" | "));
        }
      }
      const text = parts.join("\n").slice(0, 250_000);
      if (text.trim()) return { contentText: text, previewText: text.slice(0, 4000) };
    } catch {
      // fall through
    }
  }

  // PDF or Image -> try Gemini extraction first if configured, else PDF text layer
  if (params.geminiKey && (ext === ".pdf" || mime === "application/pdf" || mime.startsWith("image/"))) {
    try {
      const ai = new GoogleGenAI({ apiKey: params.geminiKey, apiVersion: "v1beta" });
      const res = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: mime || (ext === ".pdf" ? "application/pdf" : "image/png"),
                  data: b64,
                },
              },
              {
                text: "Extract all readable text, headings, tables, and key visual facts from this file verbatim in clean plain text or markdown.",
              },
            ],
          },
        ],
      });
      const extracted = (res.text || "").trim().slice(0, 250_000);
      if (extracted) {
        return { contentText: extracted, previewText: extracted.slice(0, 4000) };
      }
    } catch {
      // Fall back below
    }
  }

  if (ext === ".pdf" || mime === "application/pdf") {
    const pdfText = extractReadablePdfText(buf).slice(0, 250_000);
    if (pdfText) return { contentText: pdfText, previewText: pdfText.slice(0, 4000) };
    return {
      contentText: `[PDF uploaded: ${params.name} (${Math.round(buf.length / 1024)} KB). Configure Gemini API key for OCR/scanned PDF extraction.]`,
      previewText: `PDF Document (${Math.round(buf.length / 1024)} KB)`,
    };
  }

  if (mime.startsWith("image/")) {
    const dataUri = `data:${mime};base64,${b64}`;
    return {
      contentText: `[Image uploaded: ${params.name}]`,
      previewText: dataUri.slice(0, 180_000),
    };
  }

  return {
    contentText: `[Binary file uploaded: ${params.name} (${mime || "unknown"})]`,
    previewText: `${params.name} (${Math.round(buf.length / 1024)} KB)`,
  };
}

function deterministicSummary(name: string, text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => s.length > 15);
  const short = sentences.slice(0, 2).join(" ") || clean.slice(0, 260) || `Document "${name}" ready.`;
  const detailed = sentences.slice(0, 6).join(" ") || clean.slice(0, 900) || short;
  const keyPoints = sentences.slice(0, 5).map((s) => s.slice(0, 180));
  const actionItems = sentences
    .filter((s) => /\b(must|should|need|todo|action|verify|install|check|fix|create|review)\b/i.test(s))
    .slice(0, 4)
    .map((s) => s.slice(0, 180));
  return {
    summaryShort: short,
    summaryDetailed: detailed,
    keyPoints: keyPoints.length > 0 ? keyPoints : [short],
    actionItems: actionItems.length > 0 ? actionItems : ["Review extracted sections for key tasks."],
  };
}

async function syncMessagesTableForSession(
  userId: number,
  conversationClientId: string,
  messages: Array<Record<string, unknown>>
) {
  await db
    .delete(conversationMessages)
    .where(
      and(
        eq(conversationMessages.userId, userId),
        eq(conversationMessages.conversationClientId, conversationClientId)
      )
    );
  if (messages.length === 0) return;

  await db.insert(conversationMessages).values(
    messages.slice(0, 500).map((m, idx) => {
      const fb = m.feedback as { rating?: string; reason?: string; comment?: string } | undefined;
      return {
        userId,
        conversationClientId,
        clientId: String(m.id || `msg-${idx}`),
        role: String(m.role || "user"),
        content: String(m.content || ""),
        sortOrder: idx,
        parentMessageId: m.parentMessageId ? String(m.parentMessageId) : null,
        branchGroupId: m.branchGroupId ? String(m.branchGroupId) : null,
        providerUsed: m.providerUsed ? String(m.providerUsed) : null,
        modelUsed: m.modelUsed ? String(m.modelUsed) : null,
        promptTokens: Number(m.promptTokens || 0),
        completionTokens: Number(m.completionTokens || 0),
        latencyMs: Number(m.latencyMs || 0),
        feedback: fb?.rating || null,
        feedbackReason: fb?.reason || null,
        feedbackComment: fb?.comment || null,
        contextSourcesJson:
          m.contextSources && typeof m.contextSources === "object"
            ? (m.contextSources as Record<string, unknown>)
            : null,
        metadataJson: { timestamp: m.timestamp || new Date().toISOString() },
      };
    })
  );
}

export function registerWorkspaceRoutes(app: Express) {
  // =========================================================
  // 1. CONVERSATIONS & FOLDERS (PAGINATED, SEARCH, BRANCH, TRASH, EXPORT)
  // =========================================================

  app.get("/api/conversations", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(5, Number(req.query.limit || 25)));
      const offset = (page - 1) * limit;
      const filter = String(req.query.filter || "active");
      const folderId = req.query.folderId ? String(req.query.folderId) : null;
      const projectId = req.query.projectId ? String(req.query.projectId) : null;
      const q = String(req.query.q || "").trim();

      const conditions = [eq(chatSessions.userId, userId)];
      if (filter === "trash") {
        conditions.push(isNotNull(chatSessions.deletedAt));
      } else {
        conditions.push(isNull(chatSessions.deletedAt));
        if (filter === "archived") {
          conditions.push(eq(chatSessions.archived, true));
        } else if (filter === "pinned") {
          conditions.push(eq(chatSessions.pinned, true), eq(chatSessions.archived, false));
        } else if (filter === "active") {
          conditions.push(eq(chatSessions.archived, false));
        }
      }
      if (folderId) conditions.push(eq(chatSessions.folderId, folderId));
      if (projectId) conditions.push(eq(chatSessions.projectId, projectId));

      const [rows, folderRows] = await Promise.all([
        db
          .select()
          .from(chatSessions)
          .where(and(...conditions))
          .orderBy(desc(chatSessions.pinned), desc(chatSessions.updatedAt)),
        db
          .select()
          .from(conversationFolders)
          .where(eq(conversationFolders.userId, userId))
          .orderBy(conversationFolders.sortOrder),
      ]);

      const lowerQ = q.toLowerCase();
      const matched = lowerQ
        ? rows
            .map((s) => {
              const msgs = Array.isArray(s.messagesJson) ? s.messagesJson : [];
              const titleHit = s.title.toLowerCase().includes(lowerQ);
              let matchedSnippet = "";
              for (const m of msgs) {
                const c = typeof m.content === "string" ? m.content : "";
                const idx = c.toLowerCase().indexOf(lowerQ);
                if (idx >= 0) {
                  const start = Math.max(0, idx - 36);
                  const end = Math.min(c.length, idx + lowerQ.length + 72);
                  matchedSnippet = (start > 0 ? "..." : "") + c.slice(start, end) + (end < c.length ? "..." : "");
                  break;
                }
              }
              if (!titleHit && !matchedSnippet) return null;
              return { row: s, matchedSnippet };
            })
            .filter((x): x is { row: typeof rows[number]; matchedSnippet: string } => Boolean(x))
        : rows.map((row) => ({ row, matchedSnippet: "" }));

      const paged = matched.slice(offset, offset + limit).map(({ row: s, matchedSnippet }) => ({
        id: s.clientId,
        title: s.title,
        messages: s.messagesJson || [],
        pinned: s.pinned,
        archived: s.archived,
        folderId: s.folderId,
        projectId: s.projectId,
        deletedAt: s.deletedAt ? s.deletedAt.toISOString() : null,
        parentConversationId: s.parentConversationId,
        branchedFromMessageId: s.branchedFromMessageId,
        branchLabel: s.branchLabel,
        memoryEnabled: s.memoryEnabled,
        includeProjectContext: s.includeProjectContext,
        responseMode: s.responseMode,
        messageCount: s.messageCount || (Array.isArray(s.messagesJson) ? s.messagesJson.length : 0),
        lastMessagePreview: s.lastMessagePreview || "",
        matchedSnippet: matchedSnippet || undefined,
        updatedAt: s.updatedAt,
      }));

      res.json({
        conversations: paged,
        folders: folderRows.map((f) => ({
          id: f.clientId,
          name: f.name,
          icon: f.icon,
          color: f.color,
          sortOrder: f.sortOrder,
        })),
        total: matched.length,
        page,
        limit,
        hasMore: offset + limit < matched.length,
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/conversations", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const body = req.body || {};
      const clientId = String(body.id || `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
      const messages = Array.isArray(body.messages) ? (body.messages as Array<Record<string, unknown>>) : [];
      const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
      const title =
        !rawTitle || /^(new chat|new conversation|conversation)$/i.test(rawTitle)
          ? autoTitleFromMessages(messages, rawTitle || "New Chat")
          : rawTitle.slice(0, 120);
      const updatedAt = String(body.updatedAt || new Date().toISOString());
      const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
      const preview =
        lastMsg && typeof lastMsg.content === "string" ? String(lastMsg.content).slice(0, 140) : "";

      const existing = await db
        .select()
        .from(chatSessions)
        .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)))
        .limit(1);

      if (existing[0]) {
        await db
          .update(chatSessions)
          .set({
            title,
            messagesJson: messages,
            pinned: body.pinned !== undefined ? Boolean(body.pinned) : existing[0].pinned,
            archived: body.archived !== undefined ? Boolean(body.archived) : existing[0].archived,
            folderId: body.folderId !== undefined ? (body.folderId ? String(body.folderId) : null) : existing[0].folderId,
            projectId: body.projectId !== undefined ? (body.projectId ? String(body.projectId) : null) : existing[0].projectId,
            memoryEnabled: body.memoryEnabled !== undefined ? Boolean(body.memoryEnabled) : existing[0].memoryEnabled,
            includeProjectContext:
              body.includeProjectContext !== undefined
                ? Boolean(body.includeProjectContext)
                : existing[0].includeProjectContext,
            responseMode: body.responseMode ? String(body.responseMode) : existing[0].responseMode,
            messageCount: messages.length,
            lastMessagePreview: preview,
            updatedAt,
          })
          .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)));
      } else {
        await db.insert(chatSessions).values({
          userId,
          clientId,
          title,
          messagesJson: messages,
          pinned: Boolean(body.pinned),
          archived: Boolean(body.archived),
          folderId: body.folderId ? String(body.folderId) : null,
          projectId: body.projectId ? String(body.projectId) : null,
          parentConversationId: body.parentConversationId ? String(body.parentConversationId) : null,
          branchedFromMessageId: body.branchedFromMessageId ? String(body.branchedFromMessageId) : null,
          branchLabel: body.branchLabel ? String(body.branchLabel) : null,
          memoryEnabled: body.memoryEnabled !== false,
          includeProjectContext: body.includeProjectContext !== false,
          responseMode: String(body.responseMode || "balanced"),
          messageCount: messages.length,
          lastMessagePreview: preview,
          updatedAt,
        });
      }

      await syncMessagesTableForSession(userId, clientId, messages);
      res.json({ ok: true, id: clientId, title });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.patch("/api/conversations/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const body = req.body || {};
      const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
      if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 120);
      if (body.pinned !== undefined) patch.pinned = Boolean(body.pinned);
      if (body.archived !== undefined) patch.archived = Boolean(body.archived);
      if (body.folderId !== undefined) patch.folderId = body.folderId ? String(body.folderId) : null;
      if (body.projectId !== undefined) patch.projectId = body.projectId ? String(body.projectId) : null;
      if (body.memoryEnabled !== undefined) patch.memoryEnabled = Boolean(body.memoryEnabled);
      if (body.includeProjectContext !== undefined)
        patch.includeProjectContext = Boolean(body.includeProjectContext);
      if (typeof body.responseMode === "string") patch.responseMode = body.responseMode;

      await db
        .update(chatSessions)
        .set(patch)
        .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/conversations/:clientId/branch", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const sourceClientId = String(req.params.clientId || "");
      const { messageId, branchLabel } = req.body || {};
      const rows = await db
        .select()
        .from(chatSessions)
        .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, sourceClientId)))
        .limit(1);
      if (!rows[0]) {
        res.status(404).json({ error: "Source conversation not found." });
        return;
      }
      const src = rows[0];
      const srcMsgs = (Array.isArray(src.messagesJson) ? src.messagesJson : []) as Array<Record<string, unknown>>;
      const cutIdx = messageId ? srcMsgs.findIndex((m) => String(m.id) === String(messageId)) : srcMsgs.length - 1;
      const branchedMsgs: Array<Record<string, unknown>> = (cutIdx >= 0 ? srcMsgs.slice(0, cutIdx + 1) : srcMsgs).map((m) => ({
        ...m,
        branchGroupId: String(messageId || ""),
      }));
      const newId = `conv-${Date.now()}-br`;
      const now = new Date().toISOString();
      const newTitle = `${src.title} (Branch)`;
      const lastMsg = branchedMsgs[branchedMsgs.length - 1];

      await db.insert(chatSessions).values({
        userId,
        clientId: newId,
        title: newTitle,
        messagesJson: branchedMsgs,
        pinned: false,
        archived: false,
        folderId: src.folderId,
        projectId: src.projectId,
        parentConversationId: src.clientId,
        branchedFromMessageId: messageId ? String(messageId) : null,
        branchLabel: branchLabel ? String(branchLabel) : "Alternate Branch",
        memoryEnabled: src.memoryEnabled,
        includeProjectContext: src.includeProjectContext,
        responseMode: src.responseMode,
        messageCount: branchedMsgs.length,
        lastMessagePreview:
          lastMsg && typeof lastMsg.content === "string" ? String(lastMsg.content).slice(0, 140) : "",
        updatedAt: now,
      });
      await syncMessagesTableForSession(userId, newId, branchedMsgs);

      res.json({
        ok: true,
        conversation: {
          id: newId,
          title: newTitle,
          messages: branchedMsgs,
          pinned: false,
          archived: false,
          folderId: src.folderId,
          projectId: src.projectId,
          parentConversationId: src.clientId,
          branchedFromMessageId: messageId ? String(messageId) : null,
          branchLabel: branchLabel ? String(branchLabel) : "Alternate Branch",
          memoryEnabled: src.memoryEnabled,
          includeProjectContext: src.includeProjectContext,
          responseMode: src.responseMode,
          updatedAt: now,
        },
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/conversations/trash/empty", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const trashed = await db
        .select({ clientId: chatSessions.clientId })
        .from(chatSessions)
        .where(and(eq(chatSessions.userId, userId), isNotNull(chatSessions.deletedAt)));
      await db
        .delete(chatSessions)
        .where(and(eq(chatSessions.userId, userId), isNotNull(chatSessions.deletedAt)));
      for (const t of trashed) {
        await db
          .delete(conversationMessages)
          .where(and(eq(conversationMessages.userId, userId), eq(conversationMessages.conversationClientId, t.clientId)));
      }
      res.json({ ok: true, purged: trashed.length });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/conversations/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const permanent = req.query.permanent === "true";
      if (permanent) {
        await db
          .delete(chatSessions)
          .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)));
        await db
          .delete(conversationMessages)
          .where(and(eq(conversationMessages.userId, userId), eq(conversationMessages.conversationClientId, clientId)));
      } else {
        await db
          .update(chatSessions)
          .set({ deletedAt: new Date(), pinned: false })
          .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)));
      }
      res.json({ ok: true, permanent });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/conversations/:clientId/restore", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      await db
        .update(chatSessions)
        .set({ deletedAt: null, updatedAt: new Date().toISOString() })
        .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/conversations/:clientId/messages/:messageId/feedback", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const messageId = String(req.params.messageId || "");
      const { rating, reason = "", comment = "" } = req.body || {};
      if (rating !== "helpful" && rating !== "not_helpful") {
        res.status(400).json({ error: "rating must be 'helpful' or 'not_helpful'" });
        return;
      }

      const now = new Date().toISOString();
      const feedbackObj = {
        rating,
        reason: String(reason).slice(0, 120),
        comment: String(comment).slice(0, 600),
        updatedAt: now,
      };

      const rows = await db
        .select()
        .from(chatSessions)
        .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)))
        .limit(1);

      if (rows[0]) {
        const msgs = (Array.isArray(rows[0].messagesJson) ? rows[0].messagesJson : []).map((m) =>
          String(m.id) === messageId ? { ...m, feedback: feedbackObj } : m
        );
        await db
          .update(chatSessions)
          .set({ messagesJson: msgs })
          .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)));
      }

      await db
        .update(conversationMessages)
        .set({
          feedback: rating,
          feedbackReason: feedbackObj.reason,
          feedbackComment: feedbackObj.comment,
        })
        .where(
          and(
            eq(conversationMessages.userId, userId),
            eq(conversationMessages.conversationClientId, clientId),
            eq(conversationMessages.clientId, messageId)
          )
        );

      res.json({ ok: true, feedback: feedbackObj });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/conversations/feedback/analytics", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const rows = await db
        .select({
          feedback: conversationMessages.feedback,
          reason: conversationMessages.feedbackReason,
          modelUsed: conversationMessages.modelUsed,
          providerUsed: conversationMessages.providerUsed,
        })
        .from(conversationMessages)
        .where(and(eq(conversationMessages.userId, userId), isNotNull(conversationMessages.feedback)));

      let helpful = 0;
      let notHelpful = 0;
      const reasons: Record<string, number> = {};
      for (const r of rows) {
        if (r.feedback === "helpful") helpful += 1;
        else if (r.feedback === "not_helpful") notHelpful += 1;
        if (r.reason) reasons[r.reason] = (reasons[r.reason] || 0) + 1;
      }
      res.json({ helpful, notHelpful, total: rows.length, reasons });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/conversations/:clientId/export", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const format = String(req.query.format || "md").toLowerCase();
      const rows = await db
        .select()
        .from(chatSessions)
        .where(and(eq(chatSessions.userId, userId), eq(chatSessions.clientId, clientId)))
        .limit(1);
      if (!rows[0]) {
        res.status(404).json({ error: "Conversation not found." });
        return;
      }
      const s = rows[0];
      const msgs = Array.isArray(s.messagesJson) ? s.messagesJson : [];
      const safeSlug = s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "conversation";

      if (format === "json") {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Content-Disposition", `attachment; filename="${safeSlug}.json"`);
        res.send(JSON.stringify({ id: s.clientId, title: s.title, updatedAt: s.updatedAt, messages: msgs }, null, 2));
        return;
      }
      if (format === "txt") {
        const txt = [
          `MAYRA AI Conversation Export: ${s.title}`,
          `Updated: ${s.updatedAt}`,
          "=".repeat(60),
          "",
          ...msgs.map((m) => `[${String(m.role || "user").toUpperCase()}] (${String(m.timestamp || "")})\n${String(m.content || "")}\n`),
        ].join("\n");
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${safeSlug}.txt"`);
        res.send(txt);
        return;
      }
      const md = [
        `# ${s.title}`,
        `_Updated: ${s.updatedAt}_`,
        "",
        ...msgs.map((m) => `### ${m.role === "assistant" ? "MAYRA AI" : "User"} (${String(m.timestamp || "")})\n\n${String(m.content || "")}\n`),
      ].join("\n---\n\n");
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${safeSlug}.md"`);
      res.send(md);
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // Conversation Folders
  app.get("/api/conversation-folders", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(conversationFolders)
        .where(eq(conversationFolders.userId, req.dbUserId!))
        .orderBy(conversationFolders.sortOrder);
      res.json({
        folders: rows.map((f) => ({
          id: f.clientId,
          name: f.name,
          icon: f.icon,
          color: f.color,
          sortOrder: f.sortOrder,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/conversation-folders", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const { id, name, icon = "Folder", color = "#d4af37", sortOrder = 0 } = req.body || {};
      if (!name || typeof name !== "string" || !name.trim()) {
        res.status(400).json({ error: "Folder name is required." });
        return;
      }
      const clientId = String(id || `folder-${Date.now()}`);
      await db.insert(conversationFolders).values({
        userId,
        clientId,
        name: name.trim().slice(0, 60),
        icon: String(icon).slice(0, 40),
        color: String(color).slice(0, 30),
        sortOrder: Number(sortOrder) || 0,
      });
      res.json({ ok: true, folder: { id: clientId, name: name.trim(), icon, color, sortOrder } });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.patch("/api/conversation-folders/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const { name, icon, color, sortOrder } = req.body || {};
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof name === "string" && name.trim()) patch.name = name.trim().slice(0, 60);
      if (typeof icon === "string") patch.icon = icon.slice(0, 40);
      if (typeof color === "string") patch.color = color.slice(0, 30);
      if (typeof sortOrder === "number") patch.sortOrder = sortOrder;
      await db
        .update(conversationFolders)
        .set(patch)
        .where(and(eq(conversationFolders.userId, userId), eq(conversationFolders.clientId, clientId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/conversation-folders/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      await db
        .delete(conversationFolders)
        .where(and(eq(conversationFolders.userId, userId), eq(conversationFolders.clientId, clientId)));
      await db
        .update(chatSessions)
        .set({ folderId: null })
        .where(and(eq(chatSessions.userId, userId), eq(chatSessions.folderId, clientId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // =========================================================
  // 2. KNOWLEDGE COLLECTIONS, FILE UPLOADS, SUMMARIES & Q&A
  // =========================================================

  app.get("/api/knowledge/collections", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(knowledgeCollections)
        .where(eq(knowledgeCollections.userId, req.dbUserId!))
        .orderBy(desc(knowledgeCollections.createdAt));
      res.json({
        collections: rows.map((c) => ({
          id: c.clientId,
          name: c.name,
          description: c.description,
          color: c.color,
          createdAt: c.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/knowledge/collections", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const { name, description = "", color = "#d4af37" } = req.body || {};
      if (!name || typeof name !== "string" || !name.trim()) {
        res.status(400).json({ error: "Collection name is required." });
        return;
      }
      const clientId = `col-${Date.now()}`;
      await db.insert(knowledgeCollections).values({
        userId,
        clientId,
        name: name.trim().slice(0, 80),
        description: String(description).slice(0, 300),
        color: String(color).slice(0, 30),
      });
      res.json({
        ok: true,
        collection: {
          id: clientId,
          name: name.trim().slice(0, 80),
          description: String(description).slice(0, 300),
          color: String(color).slice(0, 30),
          createdAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/knowledge/collections/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      await db
        .delete(knowledgeCollections)
        .where(and(eq(knowledgeCollections.userId, userId), eq(knowledgeCollections.clientId, clientId)));
      await db
        .update(knowledgeDocuments)
        .set({ collectionClientId: null })
        .where(and(eq(knowledgeDocuments.userId, userId), eq(knowledgeDocuments.collectionClientId, clientId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  const KNOWLEDGE_STORAGE_ROOT = path.resolve(process.cwd(), "data", "knowledge_files");

  function getUserKnowledgeDir(userId: number): string {
    const dir = path.resolve(KNOWLEDGE_STORAGE_ROOT, `user_${userId}`);
    if (!dir.startsWith(KNOWLEDGE_STORAGE_ROOT + path.sep)) {
      throw new Error("Invalid storage path boundary.");
    }
    return dir;
  }

  function resolveUserStorageFile(userId: number, storageKey: string | null | undefined): string | null {
    if (!storageKey || storageKey.includes("\0") || storageKey.includes("..") || path.isAbsolute(storageKey)) {
      return null;
    }
    const base = getUserKnowledgeDir(userId);
    const resolved = path.resolve(base, storageKey);
    if (!resolved.startsWith(base + path.sep)) return null;
    if (fs.existsSync(resolved)) {
      try {
        const realBase = fs.realpathSync(base);
        const realTarget = fs.realpathSync(resolved);
        if (!realTarget.startsWith(realBase + path.sep)) return null;
        return realTarget;
      } catch {
        return null;
      }
    }
    return resolved;
  }

  app.get("/api/knowledge/documents", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const collectionId = req.query.collectionId ? String(req.query.collectionId) : null;
      const includeTrash = req.query.includeTrash === "true";
      const conds = [eq(knowledgeDocuments.userId, userId)];
      if (!includeTrash) conds.push(isNull(knowledgeDocuments.deletedAt));
      if (collectionId) conds.push(eq(knowledgeDocuments.collectionClientId, collectionId));
      const rows = await db
        .select()
        .from(knowledgeDocuments)
        .where(and(...conds))
        .orderBy(desc(knowledgeDocuments.createdAt));

      res.json({
        documents: rows.map((d) => ({
          id: d.clientId,
          collectionId: d.collectionClientId,
          name: d.name,
          mimeType: d.mimeType,
          sizeBytes: d.sizeBytes,
          category: d.category || "general",
          tags: Array.isArray(d.tagsJson) ? d.tagsJson : [],
          sha256: d.sha256 || null,
          hasFileBytes: Boolean(d.storageKey),
          previewText: d.previewText,
          summaryShort: d.summaryShort,
          summaryDetailed: d.summaryDetailed,
          keyPoints: d.keyPointsJson || [],
          actionItems: d.actionItemsJson || [],
          deletedAt: d.deletedAt ? d.deletedAt.toISOString() : null,
          createdAt: d.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/knowledge/trash", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(knowledgeDocuments)
        .where(and(eq(knowledgeDocuments.userId, req.dbUserId!), isNotNull(knowledgeDocuments.deletedAt)))
        .orderBy(desc(knowledgeDocuments.deletedAt));
      res.json({
        documents: rows.map((d) => ({
          id: d.clientId,
          name: d.name,
          mimeType: d.mimeType,
          sizeBytes: d.sizeBytes,
          category: d.category || "general",
          deletedAt: d.deletedAt ? d.deletedAt.toISOString() : null,
          createdAt: d.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/knowledge/search", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const q = String(req.query.q || "").trim().toLowerCase();
      if (!q) return res.json({ results: [] });
      const rows = await db
        .select()
        .from(knowledgeDocuments)
        .where(and(eq(knowledgeDocuments.userId, req.dbUserId!), isNull(knowledgeDocuments.deletedAt)));
      const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
      const scored = rows
        .map((d) => {
          const hay = `${d.name} ${d.category || ""} ${(d.tagsJson || []).join(" ")} ${d.summaryShort || ""} ${d.contentText || ""}`.toLowerCase();
          let score = 0;
          for (const tok of tokens) {
            if (d.name.toLowerCase().includes(tok)) score += 3;
            if (hay.includes(tok)) score += 1;
          }
          return {
            id: d.clientId,
            name: d.name,
            mimeType: d.mimeType,
            sizeBytes: d.sizeBytes,
            category: d.category || "general",
            snippet: (d.summaryShort || d.previewText || "").slice(0, 220),
            score,
          };
        })
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 25);
      res.json({ results: scored, query: q });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/knowledge/upload", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const {
        name = "document.txt",
        mimeType = "text/plain",
        sizeBytes = 0,
        base64Data,
        textContent,
        collectionId = null,
        category = "general",
        tags = [],
      } = req.body || {};

      const b64Clean = typeof base64Data === "string"
        ? base64Data.replace(/^data:[^;]+;base64,/, "").trim()
        : "";
      const rawBuf = b64Clean
        ? Buffer.from(b64Clean, "base64")
        : typeof textContent === "string"
          ? Buffer.from(textContent, "utf8")
          : null;
      const byteSize = rawBuf ? rawBuf.length : Number(sizeBytes) || 0;

      // Strict MIME/extension/size validation & filename sanitization
      const { validateUploadMetadata } = await import("./workspaceValidation.ts");
      const cryptoMod = await import("crypto");
      const checked = validateUploadMetadata(name, mimeType, byteSize);
      if (!checked.ok) {
        res.status(checked.status).json({ error: checked.error });
        return;
      }

      const keys = await getUserDecryptedKeys(userId);
      const { contentText, previewText } = await extractTextFromUploadedFile({
        name: checked.safeName,
        mimeType: checked.mime,
        base64Data: b64Clean || undefined,
        textContent: typeof textContent === "string" ? textContent : undefined,
        geminiKey: keys.geminiKey,
      });

      let storageKey: string | null = null;
      let sha256: string | null = null;
      if (rawBuf && rawBuf.length > 0) {
        const userDir = getUserKnowledgeDir(userId);
        fs.mkdirSync(userDir, { recursive: true, mode: 0o700 });
        storageKey = `${cryptoMod.randomUUID()}${checked.ext}`;
        const dest = resolveUserStorageFile(userId, storageKey);
        if (!dest) {
          res.status(400).json({ error: "Invalid file storage destination." });
          return;
        }
        fs.writeFileSync(dest, rawBuf, { mode: 0o600 });
        sha256 = cryptoMod.createHash("sha256").update(rawBuf).digest("hex");
      }

      const clientId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const safeTags = Array.isArray(tags) ? tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12) : [];
      const safeCategory = String(category || "general").trim().slice(0, 40) || "general";

      await db.insert(knowledgeDocuments).values({
        userId,
        clientId,
        collectionClientId: collectionId ? String(collectionId) : null,
        name: checked.safeName,
        mimeType: checked.mime,
        sizeBytes: byteSize,
        storageKey,
        sha256,
        category: safeCategory,
        tagsJson: safeTags,
        contentText,
        previewText,
        deletedAt: null,
      });
      await recordAudit(userId, "knowledge.uploaded", `Uploaded "${checked.safeName}" (${byteSize} bytes)`);

      res.json({
        ok: true,
        document: {
          id: clientId,
          collectionId: collectionId ? String(collectionId) : null,
          name: checked.safeName,
          mimeType: checked.mime,
          sizeBytes: byteSize,
          category: safeCategory,
          tags: safeTags,
          sha256,
          hasFileBytes: Boolean(storageKey),
          previewText,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/knowledge/documents/:clientId/preview", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const rows = await db
        .select()
        .from(knowledgeDocuments)
        .where(and(eq(knowledgeDocuments.userId, userId), eq(knowledgeDocuments.clientId, String(req.params.clientId))))
        .limit(1);
      if (!rows[0]) return res.status(404).json({ error: "Document not found." });
      const doc = rows[0];
      res.json({
        id: doc.clientId,
        name: doc.name,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        category: doc.category,
        tags: doc.tagsJson || [],
        sha256: doc.sha256,
        hasFileBytes: Boolean(doc.storageKey),
        previewText: doc.previewText,
        summaryShort: doc.summaryShort,
        summaryDetailed: doc.summaryDetailed,
        keyPoints: doc.keyPointsJson || [],
        actionItems: doc.actionItemsJson || [],
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/knowledge/documents/:clientId/download", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const rows = await db
        .select()
        .from(knowledgeDocuments)
        .where(and(eq(knowledgeDocuments.userId, userId), eq(knowledgeDocuments.clientId, String(req.params.clientId))))
        .limit(1);
      if (!rows[0]) return res.status(404).json({ error: "Document not found." });
      const doc = rows[0];
      const safeDownloadName = path.basename(doc.name).replace(/["\r\n]/g, "_");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", `attachment; filename="${safeDownloadName}"`);
      if (doc.storageKey) {
        const resolved = resolveUserStorageFile(userId, doc.storageKey);
        if (resolved && fs.existsSync(resolved)) {
          res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
          fs.createReadStream(resolved).pipe(res);
          return;
        }
      }
      // Fallback for legacy extracted-text-only records
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(doc.contentText || doc.previewText || "");
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.patch("/api/knowledge/documents/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const body = req.body || {};
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof body.name === "string" && body.name.trim()) {
        patch.name = path.basename(body.name.trim()).slice(0, 160);
      }
      if (body.collectionId !== undefined) {
        patch.collectionClientId = body.collectionId ? String(body.collectionId).slice(0, 100) : null;
      }
      if (typeof body.category === "string") {
        patch.category = body.category.trim().slice(0, 40) || "general";
      }
      if (Array.isArray(body.tags)) {
        patch.tagsJson = body.tags.map((t: unknown) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12);
      }
      const updated = await db
        .update(knowledgeDocuments)
        .set(patch)
        .where(and(eq(knowledgeDocuments.userId, userId), eq(knowledgeDocuments.clientId, clientId)))
        .returning({ id: knowledgeDocuments.clientId, name: knowledgeDocuments.name });
      if (!updated[0]) return res.status(404).json({ error: "Document not found." });
      res.json({ ok: true, document: updated[0] });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/knowledge/documents/:clientId/restore", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const updated = await db
        .update(knowledgeDocuments)
        .set({ deletedAt: null, updatedAt: new Date() })
        .where(
          and(
            eq(knowledgeDocuments.userId, userId),
            eq(knowledgeDocuments.clientId, String(req.params.clientId)),
            isNotNull(knowledgeDocuments.deletedAt)
          )
        )
        .returning({ id: knowledgeDocuments.clientId });
      if (!updated[0]) return res.status(404).json({ error: "Trashed document not found." });
      res.json({ ok: true, id: updated[0].id });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/knowledge/documents/:clientId/summarize", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const rows = await db
        .select()
        .from(knowledgeDocuments)
        .where(
          and(
            eq(knowledgeDocuments.userId, userId),
            eq(knowledgeDocuments.clientId, clientId),
            isNull(knowledgeDocuments.deletedAt)
          )
        )
        .limit(1);
      if (!rows[0]) {
        res.status(404).json({ error: "Document not found." });
        return;
      }
      const doc = rows[0];
      const excerpt = (doc.contentText || doc.previewText || "").slice(0, 28_000);
      let summaryObj = deterministicSummary(doc.name, excerpt);

      try {
        const keys = await getUserDecryptedKeys(userId);
        const vault = await loadProviderVault(userId, isLoopbackReq(req));
        const aiResult = await completeWithProviderManager({
          providerId: vault.activeProviderId,
          modelId: vault.activeModelId,
          geminiKey: keys.geminiKey,
          groqKey: keys.groqKey,
          vault,
          prompt: `Analyze the document "${doc.name}" and return ONLY strict JSON with keys: summaryShort (2 sentences), summaryDetailed (1 paragraph), keyPoints (array of 4-6 concise bullets), actionItems (array of 3-5 concrete next actions).\n\nDOCUMENT:\n${excerpt}`,
          systemInstruction: "You are a precise document analyst. Respond only with valid JSON.",
        });
        const match = aiResult.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]) as Partial<typeof summaryObj>;
          if (parsed.summaryShort) {
            summaryObj = {
              summaryShort: String(parsed.summaryShort),
              summaryDetailed: String(parsed.summaryDetailed || parsed.summaryShort),
              keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : summaryObj.keyPoints,
              actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems.map(String) : summaryObj.actionItems,
            };
          }
        }
      } catch {
        // Keep deterministic summary cleanly if no provider key is configured
      }

      await db
        .update(knowledgeDocuments)
        .set({
          summaryShort: summaryObj.summaryShort,
          summaryDetailed: summaryObj.summaryDetailed,
          keyPointsJson: summaryObj.keyPoints,
          actionItemsJson: summaryObj.actionItems,
          updatedAt: new Date(),
        })
        .where(and(eq(knowledgeDocuments.userId, userId), eq(knowledgeDocuments.clientId, clientId)));

      res.json({ ok: true, ...summaryObj });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/knowledge/ask", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const { question = "", collectionId = null, documentId = null } = req.body || {};
      if (!question || typeof question !== "string" || !question.trim()) {
        res.status(400).json({ error: "Question is required." });
        return;
      }

      const conds = [eq(knowledgeDocuments.userId, userId), isNull(knowledgeDocuments.deletedAt)];
      if (documentId) conds.push(eq(knowledgeDocuments.clientId, String(documentId)));
      else if (collectionId) conds.push(eq(knowledgeDocuments.collectionClientId, String(collectionId)));

      const docs = await db.select().from(knowledgeDocuments).where(and(...conds));
      if (docs.length === 0) {
        res.json({
          answer: "No uploaded knowledge documents matched this filter. Upload a document first to ask questions.",
          citations: [],
        });
        return;
      }

      // Score text chunks against question keywords
      const qTokens = question
        .toLowerCase()
        .split(/[^a-z0-9\u0900-\u097F]+/)
        .filter((t) => t.length >= 3);
      const chunks: Array<{ docName: string; docId: string; chunkIndex: number; text: string; score: number }> = [];
      for (const d of docs) {
        const body = d.contentText || d.previewText || "";
        const sliceSize = 900;
        for (let i = 0, idx = 1; i < Math.min(body.length, 45_000); i += sliceSize, idx += 1) {
          const segment = body.slice(i, i + sliceSize);
          const lower = segment.toLowerCase();
          let score = 0;
          for (const tok of qTokens) {
            if (lower.includes(tok)) score += 1;
          }
          chunks.push({ docName: d.name, docId: d.clientId, chunkIndex: idx, text: segment, score });
        }
      }
      chunks.sort((a, b) => b.score - a.score);
      const topChunks = chunks.slice(0, 5);
      const citations = topChunks.map((c) => ({
        docId: c.docId,
        docName: c.docName,
        section: c.chunkIndex,
        excerpt: c.text.slice(0, 220),
      }));

      const contextBlock = topChunks
        .map((c) => `[Source: ${c.docName} §${c.chunkIndex}]\n${c.text}`)
        .join("\n\n");

      try {
        const keys = await getUserDecryptedKeys(userId);
        const vault = await loadProviderVault(userId, isLoopbackReq(req));
        const aiRes = await completeWithProviderManager({
          providerId: vault.activeProviderId,
          modelId: vault.activeModelId,
          geminiKey: keys.geminiKey,
          groqKey: keys.groqKey,
          vault,
          prompt: `Question: ${question.trim()}\n\nRetrieved Document Excerpts:\n${contextBlock}\n\nAnswer accurately using ONLY these excerpts and cite [SourceName §N]. If the excerpts don't contain the answer, state that clearly.`,
          systemInstruction: "You are MAYRA's grounded document Q&A assistant. Cite exact sources.",
        });
        res.json({
          answer: aiRes.text,
          citations,
          providerUsed: aiRes.providerUsed,
          modelUsed: aiRes.modelUsed,
        });
      } catch {
        res.json({
          answer:
            topChunks.length > 0
              ? `Most relevant excerpt from ${topChunks[0].docName} (§${topChunks[0].chunkIndex}):\n\n${topChunks[0].text.slice(0, 550)}`
              : "No matching passage found.",
          citations,
        });
      }
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/knowledge/documents/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const permanent = req.query.permanent === "true";
      if (permanent) {
        const rows = await db
          .select()
          .from(knowledgeDocuments)
          .where(and(eq(knowledgeDocuments.userId, userId), eq(knowledgeDocuments.clientId, clientId)))
          .limit(1);
        if (!rows[0]) return res.status(404).json({ error: "Document not found." });
        if (rows[0].storageKey) {
          const filePath = resolveUserStorageFile(userId, rows[0].storageKey);
          if (filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
        await db
          .delete(knowledgeDocuments)
          .where(and(eq(knowledgeDocuments.userId, userId), eq(knowledgeDocuments.clientId, clientId)));
        await recordAudit(userId, "knowledge.deleted_permanent", `Permanently deleted "${rows[0].name}"`);
        res.json({ ok: true, permanent: true });
        return;
      }
      const updated = await db
        .update(knowledgeDocuments)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(knowledgeDocuments.userId, userId),
            eq(knowledgeDocuments.clientId, clientId),
            isNull(knowledgeDocuments.deletedAt)
          )
        )
        .returning({ id: knowledgeDocuments.clientId, name: knowledgeDocuments.name });
      if (!updated[0]) return res.status(404).json({ error: "Document not found." });
      await recordAudit(userId, "knowledge.trashed", `Moved "${updated[0].name}" to trash`);
      res.json({ ok: true, trashed: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // =========================================================
  // 2B. MULTI-MODEL COMPARISON (RESPECTS ROUTING POLICY)
  // =========================================================
  app.post("/api/ai/compare", optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { prompt = "", targets = [] } = req.body || {};
      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Prompt is required for comparison." });
        return;
      }
      const list = Array.isArray(targets) ? targets.slice(0, 4) : [];
      if (list.length === 0) {
        res.status(400).json({ error: "Select at least 1 model target to compare." });
        return;
      }
      const keys = await getUserDecryptedKeys(req.dbUserId);
      const vault = await loadProviderVault(req.dbUserId, isLoopbackReq(req));

      const results = await Promise.all(
        list.map(async (t: { providerId?: string; modelId?: string }) => {
          const providerId = String(t.providerId || "gemini") as
            | "gemini"
            | "groq"
            | "openrouter"
            | "ollama"
            | "custom_openai";
          const modelId = String(t.modelId || "").trim();
          const tier = resolveModelPricingTier(providerId, modelId, vault);
          const policy = enforceRoutingPolicy({
            routingMode: vault.routingMode,
            providerId,
            pricingTier: tier,
            modelId,
          });
          if (!policy.allowed) {
            return {
              providerId,
              modelId,
              ok: false,
              latencyMs: 0,
              text: "",
              error: policy.reason || "Blocked by active routing policy.",
            };
          }
          const started = Date.now();
          try {
            const out = await completeWithProviderManager({
              providerId,
              modelId,
              prompt: prompt.trim(),
              systemInstruction: "Answer clearly and concisely so the user can compare model outputs.",
              vault,
              geminiKey: keys.geminiKey,
              groqKey: keys.groqKey,
            });
            const latencyMs = Date.now() - started;
            return {
              providerId: out.providerUsed,
              modelId: out.modelUsed,
              ok: true,
              latencyMs,
              tokensEstimate: Math.ceil((prompt.length + out.text.length) / 4),
              text: out.text,
            };
          } catch (err) {
            return {
              providerId,
              modelId,
              ok: false,
              latencyMs: Date.now() - started,
              text: "",
              error: sanitizeErrorMessage(err),
            };
          }
        })
      );

      res.json({ results, routingMode: vault.routingMode });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // =========================================================
  // 3. PROVIDER HEALTH, ANALYTICS, BACKGROUND JOBS, SECURITY AUDIT
  // =========================================================

  app.get("/api/providers/health", optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const keys = await getUserDecryptedKeys(req.dbUserId);
      const vault = await loadProviderVault(req.dbUserId, isLoopbackReq(req));
      const catalog = await buildProviderCatalog({
        vault,
        geminiModels: [
          { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
          { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
        ],
        groqModels: [
          { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile" },
          { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
        ],
        geminiConfigured: Boolean(keys.geminiKey),
        geminiSource: keys.geminiSource,
        groqConfigured: Boolean(keys.groqKey),
        groqSource: keys.groqSource,
      });

      const weekAgo = new Date(Date.now() - 7 * 86_400_000);
      const usageRows = req.dbUserId
        ? await db
            .select()
            .from(usageLogs)
            .where(and(eq(usageLogs.userId, req.dbUserId), gte(usageLogs.createdAt, weekAgo)))
            .orderBy(desc(usageLogs.createdAt))
            .limit(400)
        : [];

      const byProvider = new Map<
        string,
        { total: number; errors: number; latencySum: number; lastError?: string }
      >();
      for (const u of usageRows) {
        const cur = byProvider.get(u.provider) || { total: 0, errors: 0, latencySum: 0 };
        cur.total += 1;
        cur.latencySum += u.latencyMs;
        if (u.status !== "ok") {
          cur.errors += 1;
          if (!cur.lastError && u.errorMessage) cur.lastError = u.errorMessage;
        }
        byProvider.set(u.provider, cur);
      }

      const providers = catalog.providers.map((p) => {
        const stats = byProvider.get(p.id);
        return {
          ...p,
          recentRequests: stats?.total || 0,
          recentErrors: stats?.errors || 0,
          avgLatencyMs: stats && stats.total > 0 ? Math.round(stats.latencySum / stats.total) : null,
          lastError: stats?.lastError || (!p.allowedByPolicy ? p.policyReason : null) || null,
        };
      });

      res.json({
        routingMode: catalog.policy.routingMode,
        selectionMode: catalog.policy.selectionMode,
        activeProviderId: catalog.policy.activeProviderId,
        activeModelId: catalog.policy.activeModelId,
        ollamaOnline: catalog.ollamaStatus.online,
        providers,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.get("/api/usage/analytics", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const monthAgo = new Date(Date.now() - 30 * 86_400_000);
      const rows = await db
        .select()
        .from(usageLogs)
        .where(and(eq(usageLogs.userId, userId), gte(usageLogs.createdAt, monthAgo)))
        .orderBy(desc(usageLogs.createdAt))
        .limit(1000);

      const providerStats: Record<
        string,
        { requests: number; tokens: number; errors: number; avgLatencyMs: number; _latSum: number; estimatedCostUsd: number | null }
      > = {};
      let totalRequests = 0;
      let totalTokens = 0;
      let totalErrors = 0;
      let totalLatency = 0;

      for (const r of rows) {
        totalRequests += 1;
        const toks = r.promptTokens + r.completionTokens;
        totalTokens += toks;
        totalLatency += r.latencyMs;
        if (r.status !== "ok") totalErrors += 1;

        const cur = providerStats[r.provider] || {
          requests: 0,
          tokens: 0,
          errors: 0,
          avgLatencyMs: 0,
          _latSum: 0,
          estimatedCostUsd: r.provider === "ollama" ? 0 : null,
        };
        cur.requests += 1;
        cur.tokens += toks;
        cur._latSum += r.latencyMs;
        if (r.status !== "ok") cur.errors += 1;
        cur.avgLatencyMs = Math.round(cur._latSum / cur.requests);
        providerStats[r.provider] = cur;
      }

      const byProviderClean = Object.fromEntries(
        Object.entries(providerStats).map(([k, v]) => [
          k,
          {
            requests: v.requests,
            tokens: v.tokens,
            errors: v.errors,
            avgLatencyMs: v.avgLatencyMs,
            estimatedCostUsd: v.estimatedCostUsd,
          },
        ])
      );

      res.json({
        totalRequests,
        totalTokens,
        errorRatePct: totalRequests > 0 ? Number(((totalErrors / totalRequests) * 100).toFixed(1)) : 0,
        avgLatencyMs: totalRequests > 0 ? Math.round(totalLatency / totalRequests) : 0,
        byProvider: byProviderClean,
        recentErrors: rows
          .filter((r) => r.status !== "ok")
          .slice(0, 15)
          .map((r) => ({
            id: r.id,
            provider: r.provider,
            model: r.model,
            endpoint: r.endpoint,
            errorMessage: r.errorMessage || r.status,
            createdAt: r.createdAt.toISOString(),
          })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // Background Jobs & Automation History
  app.get("/api/jobs", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(backgroundJobs)
        .where(eq(backgroundJobs.userId, req.dbUserId!))
        .orderBy(desc(backgroundJobs.createdAt))
        .limit(80);
      res.json({
        jobs: rows.map((j) => ({
          id: j.clientId,
          kind: j.kind,
          title: j.title,
          status: j.status,
          progress: j.progress,
          durationMs: j.durationMs,
          detail: j.detail || undefined,
          resultSummary: j.resultSummary || undefined,
          errorMessage: j.errorMessage || undefined,
          retryable: Boolean(j.retryPayloadJson),
          requiresConfirmation: j.requiresConfirmation,
          createdAt: j.createdAt.toISOString(),
          updatedAt: j.updatedAt.toISOString(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/jobs", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const body = req.body || {};
      const clientId = String(body.id || `job-${Date.now()}`);
      await db.insert(backgroundJobs).values({
        userId,
        clientId,
        kind: String(body.kind || "automation"),
        title: String(body.title || "Background Job").slice(0, 140),
        status: String(body.status || "pending"),
        progress: Number(body.progress || 0),
        durationMs: Number(body.durationMs || 0),
        detail: body.detail ? String(body.detail).slice(0, 500) : null,
        resultSummary: body.resultSummary ? String(body.resultSummary).slice(0, 1000) : null,
        errorMessage: body.errorMessage ? String(body.errorMessage).slice(0, 500) : null,
        retryPayloadJson:
          body.retryPayload && typeof body.retryPayload === "object"
            ? (body.retryPayload as Record<string, unknown>)
            : null,
        requiresConfirmation: Boolean(body.requiresConfirmation),
      });
      res.json({ ok: true, id: clientId });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.patch("/api/jobs/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const clientId = String(req.params.clientId || "");
      const body = req.body || {};
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof body.status === "string") patch.status = body.status;
      if (typeof body.progress === "number") patch.progress = Math.max(0, Math.min(100, body.progress));
      if (typeof body.durationMs === "number") patch.durationMs = Math.max(0, body.durationMs);
      if (body.resultSummary !== undefined) patch.resultSummary = String(body.resultSummary);
      if (body.errorMessage !== undefined) patch.errorMessage = body.errorMessage ? String(body.errorMessage) : null;
      await db
        .update(backgroundJobs)
        .set(patch)
        .where(and(eq(backgroundJobs.userId, userId), eq(backgroundJobs.clientId, clientId)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.delete("/api/jobs/:clientId", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await db
        .delete(backgroundJobs)
        .where(and(eq(backgroundJobs.userId, req.dbUserId!), eq(backgroundJobs.clientId, String(req.params.clientId))));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // User-scoped Security Audit Events
  app.get("/api/security/audit", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.userId, req.dbUserId!))
        .orderBy(desc(auditLogs.createdAt))
        .limit(60);
      res.json({
        events: rows.map((r) => ({
          id: r.id,
          action: r.action,
          detail: r.detail,
          ip: r.ip,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // =========================================================
  // 4. EASY BACKUP & SAFE UPDATE STATUS (PHASE 10)
  // =========================================================

  app.get("/api/system/update-status", optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const pkgPath = path.resolve(process.cwd(), "package.json");
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8")) as { name?: string; version?: string };
      let gitBranch = "unknown";
      let gitCommit = "local";
      let gitClean = true;
      try {
        const { stdout: branchOut } = await execFileAsync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { timeout: 2500 });
        gitBranch = branchOut.trim() || "main";
        const { stdout: commitOut } = await execFileAsync("git", ["rev-parse", "--short", "HEAD"], { timeout: 2500 });
        gitCommit = commitOut.trim() || "local";
        const { stdout: statusOut } = await execFileAsync("git", ["status", "--porcelain"], { timeout: 2500 });
        gitClean = statusOut.trim().length === 0;
      } catch {
        // Git optional in non-git bundles
      }

      const backupDir = path.resolve(process.cwd(), "data", "backups");
      const backups = fs.existsSync(backupDir)
        ? fs.readdirSync(backupDir).filter((f) => f.endsWith(".json") || f.endsWith(".tar.gz")).slice(-5)
        : [];

      res.json({
        appVersion: pkg.version || "1.0.0",
        gitBranch,
        gitCommit,
        gitClean,
        isLocalDesktop: isLoopbackReq(req),
        backups,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/system/backup", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUserId!;
      const backupDir = path.resolve(process.cwd(), "data", "backups");
      fs.mkdirSync(backupDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const backupFile = path.join(backupDir, `mayra-user-${userId}-${stamp}.json`);
      const [sessRows, docRows] = await Promise.all([
        db.select().from(chatSessions).where(eq(chatSessions.userId, userId)),
        db.select().from(knowledgeDocuments).where(eq(knowledgeDocuments.userId, userId)),
      ]);
      fs.writeFileSync(
        backupFile,
        JSON.stringify(
          {
            backedUpAt: new Date().toISOString(),
            userId,
            conversationsCount: sessRows.length,
            documentsCount: docRows.length,
            conversations: sessRows,
          },
          null,
          2
        ),
        { mode: 0o600 }
      );
      await recordAudit(userId, "system_backup_created", `Backup saved: ${path.basename(backupFile)}`);
      res.json({ ok: true, filename: path.basename(backupFile), conversationsCount: sessRows.length });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  app.post("/api/system/update", optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!isLoopbackReq(req) && req.dbUser?.role !== "admin") {
        res.status(403).json({ error: "Updates can only be triggered from localhost or by an administrator." });
        return;
      }
      const backupDir = path.resolve(process.cwd(), "data", "backups");
      fs.mkdirSync(backupDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const envFile = path.resolve(process.cwd(), ".env");
      if (fs.existsSync(envFile)) {
        fs.copyFileSync(envFile, path.join(backupDir, `env-backup-${stamp}.bak`));
      }

      // Check git availability before running update
      let pullOutput = "";
      try {
        const { stdout } = await execFileAsync("git", ["pull", "--ff-only"], { timeout: 25_000 });
        pullOutput = stdout.trim();
      } catch (gitErr) {
        res.status(409).json({
          ok: false,
          rolledBack: true,
          error: "Fast-forward git pull unavailable or local edits present. User data and .env backup preserved.",
          detail: sanitizeErrorMessage(gitErr),
        });
        return;
      }

      res.json({
        ok: true,
        message: "Backup created and repository updated safely. Restart MAYRA server if binaries changed.",
        pullOutput: pullOutput || "Already up to date.",
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });
}
