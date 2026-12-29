import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { Server } from "node:http";
import { eq } from "drizzle-orm";
import { db } from "../src/db/index.ts";
import {
  auditLogs,
  authSessions,
  backgroundJobs,
  chatSessions,
  conversationFolders,
  conversationMessages,
  knowledgeCollections,
  knowledgeDocuments,
  users,
} from "../src/db/schema.ts";
import { generateSecureToken, hashToken, SESSION_COOKIE_NAME } from "../server/security.ts";
import { registerWorkspaceRoutes } from "../server/workspaceRoutes.ts";

interface ApiResp {
  status: number;
  json: Record<string, any>;
  text: string;
}

async function api(
  baseUrl: string,
  method: string,
  route: string,
  cookie?: string,
  body?: unknown
): Promise<ApiResp> {
  const headers: Record<string, string> = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, any> = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = { _raw: text };
  }
  return { status: res.status, json, text };
}

async function createTempUser(label: string) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const [user] = await db
    .insert(users)
    .values({
      uid: `test-phase4-${label}-${suffix}`,
      email: `test-phase4-${label}-${suffix}@mayra.local`,
      displayName: `Phase4 ${label}`,
      role: "user",
      emailVerified: true,
    })
    .returning();

  const rawToken = generateSecureToken(24);
  const tokenHash = hashToken(rawToken);
  await db.insert(authSessions).values({
    userId: user.id,
    tokenHash,
    expiresAt: new Date(Date.now() + 3600_000),
    userAgent: "mayra-phase4-test",
    ip: "127.0.0.1",
  });
  return { user, cookie: `${SESSION_COOKIE_NAME}=${rawToken}` };
}

async function cleanupUser(userId: number) {
  await db.delete(conversationMessages).where(eq(conversationMessages.userId, userId));
  await db.delete(chatSessions).where(eq(chatSessions.userId, userId));
  await db.delete(conversationFolders).where(eq(conversationFolders.userId, userId));
  await db.delete(knowledgeDocuments).where(eq(knowledgeDocuments.userId, userId));
  await db.delete(knowledgeCollections).where(eq(knowledgeCollections.userId, userId));
  await db.delete(backgroundJobs).where(eq(backgroundJobs.userId, userId));
  await db.delete(auditLogs).where(eq(auditLogs.userId, userId));
  await db.delete(authSessions).where(eq(authSessions.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
}

async function run() {
  console.log("=== MAYRA AI Phase 4–10 Backend Integration Suite ===");
  const app = express();
  app.use(express.json({ limit: "15mb" }));
  registerWorkspaceRoutes(app);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === "object", "Failed to bind test HTTP server");
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  let userAId: number | null = null;
  let userBId: number | null = null;
  let backupFileToDelete: string | null = null;

  try {
    const a = await createTempUser("a");
    const b = await createTempUser("b");
    userAId = a.user.id;
    userBId = b.user.id;

    // 1. Auth enforcement
    {
      const r1 = await api(baseUrl, "GET", "/api/conversations");
      assert.equal(r1.status, 401, "Unauthenticated /api/conversations must return 401");
      const r2 = await api(baseUrl, "GET", "/api/jobs");
      assert.equal(r2.status, 401, "Unauthenticated /api/jobs must return 401");
      console.log("[PASS] 1. Auth enforcement (401 on protected routes)");
    }

    // 2. Conversation Folders CRUD + isolation
    let folderId = "";
    {
      const createRes = await api(baseUrl, "POST", "/api/conversation-folders", a.cookie, {
        name: "Kali Audits",
        icon: "Shield",
        color: "#22c55e",
      });
      assert.equal(createRes.status, 200, `Folder create failed: ${createRes.text}`);
      folderId = createRes.json.folder?.id;
      assert.ok(folderId, "Folder ID must be returned");

      const listA = await api(baseUrl, "GET", "/api/conversation-folders", a.cookie);
      assert.equal(listA.status, 200);
      assert.ok(listA.json.folders.some((f: any) => f.id === folderId));

      const listB = await api(baseUrl, "GET", "/api/conversation-folders", b.cookie);
      assert.equal(listB.status, 200);
      assert.equal(
        listB.json.folders.some((f: any) => f.id === folderId),
        false,
        "User B must NOT see User A's folder"
      );

      const patchRes = await api(baseUrl, "PATCH", `/api/conversation-folders/${folderId}`, a.cookie, {
        name: "Security Audits",
      });
      assert.equal(patchRes.status, 200);
      console.log("[PASS] 2. Conversation Folders CRUD & user isolation");
    }

    // 3. Conversations lifecycle: create, patch, branch, soft-delete, restore, feedback, export, isolation
    {
      const convCreate = await api(baseUrl, "POST", "/api/conversations", a.cookie, {
        id: `conv-p4-${Date.now()}`,
        title: "Phase 4 Architecture Review",
        folderId,
        pinned: true,
        messages: [
          { id: "m1", role: "user", content: "Summarize Kali security best practices.", timestamp: "10:00" },
          { id: "m2", role: "assistant", content: "Use least privilege, firewalls, and regular updates.", timestamp: "10:01" },
          { id: "m3", role: "user", content: "Now add SSH hardening tips.", timestamp: "10:02" },
        ],
      });
      assert.equal(convCreate.status, 200, `Conversation create failed: ${convCreate.text}`);
      const convId = convCreate.json.id;
      assert.ok(convId, "Conversation ID must be returned");

      // Isolation: User B cannot see or export User A's conversation
      const listB = await api(baseUrl, "GET", "/api/conversations", b.cookie);
      assert.equal(listB.status, 200);
      assert.equal(listB.json.conversations.some((c: any) => c.id === convId), false);
      const exportB = await api(baseUrl, "GET", `/api/conversations/${convId}/export?format=json`, b.cookie);
      assert.equal(exportB.status, 404, "User B must get 404 exporting User A's conversation");

      // Search
      const searchA = await api(baseUrl, "GET", "/api/conversations?q=SSH", a.cookie);
      assert.equal(searchA.status, 200);
      assert.ok(searchA.json.conversations.some((c: any) => c.id === convId), "Search must match message content");

      // Branch from m2
      const brRes = await api(baseUrl, "POST", `/api/conversations/${convId}/branch`, a.cookie, {
        messageId: "m2",
        branchLabel: "Firewall Path",
      });
      assert.equal(brRes.status, 200, `Branch failed: ${brRes.text}`);
      assert.equal(brRes.json.conversation?.messages?.length, 2, "Branched chat should stop at m2");
      assert.equal(brRes.json.conversation?.parentConversationId, convId);
      const branchId = brRes.json.conversation?.id;

      // Feedback + analytics
      const fbRes = await api(baseUrl, "POST", `/api/conversations/${convId}/messages/m2/feedback`, a.cookie, {
        rating: "helpful",
        comment: "Very clear!",
      });
      assert.equal(fbRes.status, 200, `Feedback failed: ${fbRes.text}`);
      const fbStats = await api(baseUrl, "GET", "/api/conversations/feedback/analytics", a.cookie);
      assert.equal(fbStats.status, 200);
      assert.ok(fbStats.json.total >= 1 && fbStats.json.helpful >= 1, "Feedback analytics must reflect rating");

      // Export markdown
      const mdExp = await api(baseUrl, "GET", `/api/conversations/${convId}/export?format=markdown`, a.cookie);
      assert.equal(mdExp.status, 200);
      assert.ok(mdExp.text.includes("Phase 4 Architecture Review"), "Markdown export must include title");

      // Soft delete -> trash -> restore -> permanent delete
      const delSoft = await api(baseUrl, "DELETE", `/api/conversations/${branchId}`, a.cookie);
      assert.equal(delSoft.status, 200);
      const trashList = await api(baseUrl, "GET", "/api/conversations?filter=trash", a.cookie);
      assert.equal(trashList.status, 200);
      assert.ok(trashList.json.conversations.some((c: any) => c.id === branchId));

      const restoreRes = await api(baseUrl, "POST", `/api/conversations/${branchId}/restore`, a.cookie);
      assert.equal(restoreRes.status, 200);
      const activeList = await api(baseUrl, "GET", "/api/conversations", a.cookie);
      assert.ok(activeList.json.conversations.some((c: any) => c.id === branchId));

      // Trash and empty
      await api(baseUrl, "DELETE", `/api/conversations/${branchId}`, a.cookie);
      const emptyTrash = await api(baseUrl, "DELETE", "/api/conversations/trash/empty", a.cookie);
      assert.equal(emptyTrash.status, 200);
      const afterEmpty = await api(baseUrl, "GET", "/api/conversations?filter=trash", a.cookie);
      assert.equal(afterEmpty.json.conversations.some((c: any) => c.id === branchId), false);

      console.log("[PASS] 3. Conversations (CRUD, search, branch, feedback, export, trash/restore, isolation)");
    }

    // 4. Knowledge collections, upload (txt/csv), summarize, Q&A, isolation
    {
      const colRes = await api(baseUrl, "POST", "/api/knowledge/collections", a.cookie, {
        name: "Runbooks",
        description: "Test collection",
        color: "#38bdf8",
      });
      assert.equal(colRes.status, 200, `Collection create failed: ${colRes.text}`);
      const colId = colRes.json.collection?.id;

      const txtB64 = Buffer.from(
        "MAYRA Deployment Runbook. First verify PostgreSQL is reachable. Second run npm run build. Third start server on port 3000. You must keep .env backups private.",
        "utf8"
      ).toString("base64");
      const upTxt = await api(baseUrl, "POST", "/api/knowledge/upload", a.cookie, {
        name: "runbook.txt",
        mimeType: "text/plain",
        base64Data: txtB64,
        collectionId: colId,
      });
      assert.equal(upTxt.status, 200, `TXT upload failed: ${upTxt.text}`);
      const txtDocId = upTxt.json.document?.id;

      const csvB64 = Buffer.from("service,port,status\nmayra-web,3000,online\ndesktop-helper,8765,optional\n", "utf8").toString("base64");
      const upCsv = await api(baseUrl, "POST", "/api/knowledge/upload", a.cookie, {
        name: "services.csv",
        mimeType: "text/csv",
        base64Data: csvB64,
        collectionId: colId,
      });
      assert.equal(upCsv.status, 200, `CSV upload failed: ${upCsv.text}`);
      assert.ok(upCsv.json.document?.previewText?.includes("mayra-web"), "CSV text must be extracted");

      // User B isolation
      const docsB = await api(baseUrl, "GET", "/api/knowledge/documents", b.cookie);
      assert.equal(docsB.json.documents.some((d: any) => d.id === txtDocId), false);

      // Summarize (deterministic fallback works even without live API keys)
      const sumRes = await api(baseUrl, "POST", `/api/knowledge/documents/${txtDocId}/summarize`, a.cookie, {});
      assert.equal(sumRes.status, 200, `Summarize failed: ${sumRes.text}`);
      assert.ok(sumRes.json.summaryShort?.length > 10, "Summary must be populated");

      // Grounded Q&A
      const askRes = await api(baseUrl, "POST", "/api/knowledge/ask", a.cookie, {
        question: "What port does mayra-web run on?",
        collectionId: colId,
      });
      assert.equal(askRes.status, 200, `Ask failed: ${askRes.text}`);
      assert.ok(Array.isArray(askRes.json.citations) && askRes.json.citations.length > 0, "Citations required");
      assert.ok(askRes.json.answer.length > 0, "Q&A answer must not be empty");

      // Delete doc
      const delDoc = await api(baseUrl, "DELETE", `/api/knowledge/documents/${txtDocId}`, a.cookie);
      assert.equal(delDoc.status, 200);
      console.log("[PASS] 4. Knowledge Collections, TXT/CSV Upload, Summarize, Q&A Citations & Isolation");
    }

    // 5. Provider Health & Usage Analytics
    {
      const healthRes = await api(baseUrl, "GET", "/api/providers/health", a.cookie);
      assert.equal(healthRes.status, 200, `Health failed: ${healthRes.text}`);
      assert.ok(Array.isArray(healthRes.json.providers) && healthRes.json.providers.length >= 4);
      assert.equal(healthRes.text.includes("SQL_PASSWORD"), false, "Health must never leak secrets");

      const analyticsRes = await api(baseUrl, "GET", "/api/usage/analytics", a.cookie);
      assert.equal(analyticsRes.status, 200, `Analytics failed: ${analyticsRes.text}`);
      assert.equal(typeof analyticsRes.json.totalRequests, "number");
      assert.equal(typeof analyticsRes.json.errorRatePct, "number");
      console.log("[PASS] 5. Provider Health & Usage Analytics");
    }

    // 6. Background Jobs CRUD (preserves requiresConfirmation flag)
    {
      const jobId = `job-p4-${Date.now()}`;
      const createJob = await api(baseUrl, "POST", "/api/jobs", a.cookie, {
        id: jobId,
        kind: "automation",
        title: "Verify backups",
        status: "pending",
        requiresConfirmation: true,
      });
      assert.equal(createJob.status, 200, `Job create failed: ${createJob.text}`);

      const patchJob = await api(baseUrl, "PATCH", `/api/jobs/${jobId}`, a.cookie, {
        status: "completed",
        progress: 100,
        resultSummary: "Verified OK",
      });
      assert.equal(patchJob.status, 200);

      const listA = await api(baseUrl, "GET", "/api/jobs", a.cookie);
      const found = listA.json.jobs.find((j: any) => j.id === jobId);
      assert.ok(found && found.status === "completed" && found.requiresConfirmation === true);

      const listB = await api(baseUrl, "GET", "/api/jobs", b.cookie);
      assert.equal(listB.json.jobs.some((j: any) => j.id === jobId), false, "User B must NOT see User A's jobs");

      await api(baseUrl, "DELETE", `/api/jobs/${jobId}`, a.cookie);
      console.log("[PASS] 6. Background Jobs CRUD & confirmation safety flag");
    }

    // 7. System Update Status, Backup (no secrets), and Security Audit
    {
      const statusRes = await api(baseUrl, "GET", "/api/system/update-status", a.cookie);
      assert.equal(statusRes.status, 200);
      assert.ok(statusRes.json.appVersion, "appVersion required");

      const backupRes = await api(baseUrl, "POST", "/api/system/backup", a.cookie);
      assert.equal(backupRes.status, 200, `Backup failed: ${backupRes.text}`);
      const fname = backupRes.json.filename;
      assert.ok(fname && fname.endsWith(".json"));
      backupFileToDelete = path.resolve(process.cwd(), "data", "backups", fname);
      assert.ok(fs.existsSync(backupFileToDelete), "Backup file must exist on disk");
      const rawBackup = fs.readFileSync(backupFileToDelete, "utf8");
      assert.equal(rawBackup.includes("passwordHash"), false, "Backup must never contain passwordHash");
      assert.equal(rawBackup.includes("geminiKeyEnc"), false, "Backup must never contain encrypted API keys");

      const auditRes = await api(baseUrl, "GET", "/api/security/audit", a.cookie);
      assert.equal(auditRes.status, 200);
      assert.ok(
        auditRes.json.events.some((e: any) => e.action === "system_backup_created"),
        "Backup action must be logged in user security audit"
      );
      console.log("[PASS] 7. System Update Status, Secret-Free Backup & Security Audit");
    }

    console.log("\nALL 7 PHASE 4–10 BACKEND INTEGRATION SUITES PASSED.");
  } finally {
    if (backupFileToDelete && fs.existsSync(backupFileToDelete)) {
      fs.unlinkSync(backupFileToDelete);
    }
    if (userAId !== null) await cleanupUser(userAId).catch(() => {});
    if (userBId !== null) await cleanupUser(userBId).catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("PHASE 4–10 INTEGRATION TEST FAILED:", err);
    process.exit(1);
  });
