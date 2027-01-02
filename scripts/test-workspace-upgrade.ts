import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  redactSecretsInText,
  resolveContainedFilePath,
  validateMemoryInput,
  validateReminderInput,
  validateTimezone,
  validateUploadMetadata,
  validateWorkspacePayload,
} from "../server/workspaceValidation.ts";
import {
  detectDuplicateMemories,
  jaccardSimilarity,
  rankMemoriesByRelevance,
} from "../server/memoryService.ts";
import {
  CYBERSECURITY_CURRICULUM,
  getJapaneseCurriculumCounts,
  gradeCyberQuiz,
  JAPANESE_MINNA_LESSONS,
} from "../server/mentorService.ts";
import { computeNextOccurrence } from "../server/remindersService.ts";
import { normalizeMemoryKey } from "../src/db/users.ts";
import {
  clearOfflineSyncQueue,
  enqueueWorkspaceSync,
  pushWorkspaceSnapshot,
  readOfflineSyncQueue,
  resolveSyncedArray,
} from "../src/lib/workspaceSyncClient.ts";

let passed = 0;
function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed += 1;
      console.log(`  PASS  ${name}`);
    });
}

async function main() {
  console.log("=== MAYRA Workspace Upgrade Verification ===\n");

  // 1. Validation & Secret Redaction
  await test("validateWorkspacePayload rejects non-object & strips __serverProviderVaultEnc", () => {
    assert.equal(validateWorkspacePayload(null).ok, false);
    assert.equal(validateWorkspacePayload([]).ok, false);
    const res = validateWorkspacePayload({
      baseVersion: 3,
      memories: [],
      settings: { language: "English", __serverProviderVaultEnc: "SECRET_CIPHERTEXT" },
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.baseVersion, 3);
      assert.deepEqual(res.payload.memories, []);
      assert.equal((res.payload.settings as Record<string, unknown>).__serverProviderVaultEnc, undefined);
    }
  });

  await test("validateWorkspacePayload rejects invalid array/object field types", () => {
    assert.equal(validateWorkspacePayload({ workflows: "not-an-array" }).ok, false);
    assert.equal(validateWorkspacePayload({ myLife: [1, 2, 3] }).ok, false);
    assert.equal(validateWorkspacePayload({ baseVersion: -1 }).ok, false);
  });

  await test("validateMemoryInput validates & redacts secrets", () => {
    assert.equal(validateMemoryInput({ text: "" }, false).ok, false);
    const res = validateMemoryInput({
      key: "note",
      text: "My key is AIzaSyD1234567890abcdefghijklmnopq and password=supersecret",
      category: "security",
    });
    assert.equal(res.ok, true);
    if (res.ok && res.data.text) {
      assert.ok(!res.data.text.includes("AIzaSyD1234567890"));
      assert.ok(!res.data.text.includes("supersecret"));
      assert.ok(res.data.text.includes("[REDACTED"));
    }
  });

  await test("redactSecretsInText leaves safe study text intact", () => {
    const clean = "Finished Minna no Nihongo Lesson 3 and Linux ss -tulpn lab.";
    assert.equal(redactSecretsInText(clean), clean);
  });

  // 2. Upload Validation & Path Traversal Confinement
  await test("validateUploadMetadata blocks dangerous extensions and oversized files", () => {
    assert.equal(validateUploadMetadata("malware.exe", "application/octet-stream", 1024).ok, false);
    assert.equal(validateUploadMetadata("xss.svg", "image/svg+xml", 1024).ok, false);
    assert.equal(validateUploadMetadata("big.pdf", "application/pdf", 13 * 1024 * 1024).ok, false);
    const okPdf = validateUploadMetadata("../../notes/kali.pdf", "application/pdf", 50_000);
    assert.equal(okPdf.ok, true);
    if (okPdf.ok) {
      assert.equal(okPdf.safeName, "kali.pdf");
      assert.equal(okPdf.ext, ".pdf");
    }
  });

  await test("resolveContainedFilePath prevents traversal & absolute escapes", () => {
    const base = path.join(os.tmpdir(), "mayra-test-base");
    assert.equal(resolveContainedFilePath(base, "../etc/passwd"), null);
    assert.equal(resolveContainedFilePath(base, "/etc/passwd"), null);
    assert.equal(resolveContainedFilePath(base, "sub\0evil.txt"), null);
    const safe = resolveContainedFilePath(base, "abc-123.pdf");
    assert.ok(safe && safe.startsWith(path.resolve(base) + path.sep));
  });

  // 3. Persistent Memory Deduplication & Relevance Ranking
  await test("normalizeMemoryKey & detectDuplicateMemories catch key & text duplicates", () => {
    assert.equal(normalizeMemoryKey("Study Plan!"), normalizeMemoryKey("study_plan"));
    const now = new Date().toISOString();
    const groups = detectDuplicateMemories([
      { id: "m1", key: "Study Plan", text: "Practice Hiragana every morning", category: "goal", updatedAt: now },
      { id: "m2", key: "study_plan", text: "Practice Hiragana and Katakana every morning", category: "goal", updatedAt: now },
      { id: "m3", key: "fav editor", text: "Prefer VS Code with Vim bindings", category: "preference", updatedAt: now },
      { id: "m4", key: "editor pref", text: "Prefer VS Code with Vim bindings daily", category: "preference", updatedAt: now },
    ]);
    assert.equal(groups.length, 2);
    assert.ok(jaccardSimilarity("linux firewall audit", "linux firewall audit rules") >= 0.72);
  });

  await test("rankMemoriesByRelevance excludes archived/ephemeral/deleted & prioritizes pinned matches", () => {
    const now = new Date().toISOString();
    const ranked = rankMemoriesByRelevance(
      [
        {
          id: "1", key: "ssh", normalizedKey: "ssh", text: "Always use 0600 on private SSH keys",
          category: "security", source: "manual", tags: ["linux"], pinned: true, archived: false,
          confidence: 95, ephemeral: false, deletedAt: null, lastRetrievedAt: null, createdAt: now, updatedAt: now,
        },
        {
          id: "2", key: "ssh_old", normalizedKey: "ssh_old", text: "Archived ssh note",
          category: "security", source: "manual", tags: [], pinned: false, archived: true,
          confidence: 80, ephemeral: false, deletedAt: null, lastRetrievedAt: null, createdAt: now, updatedAt: now,
        },
        {
          id: "3", key: "temp_ctx", normalizedKey: "temp_ctx", text: "Temporary ssh chat snippet",
          category: "chat", source: "ephemeral", tags: [], pinned: false, archived: false,
          confidence: 50, ephemeral: true, deletedAt: null, lastRetrievedAt: null, createdAt: now, updatedAt: now,
        },
      ],
      "ssh private key permissions",
      5
    );
    assert.equal(ranked.length, 1);
    assert.equal(ranked[0].id, "1");
  });

  // 4. Smart Mentor (Cybersecurity defensive + Authentic Japanese N5)
  await test("Cybersecurity curriculum grading & defensive policy", () => {
    assert.ok(CYBERSECURITY_CURRICULUM.length >= 4);
    const graded = gradeCyberQuiz("cyber-01-linux-hardening", [2, 1]);
    assert.equal(graded.ok, true);
    if (graded.ok) {
      assert.equal(graded.score, 2);
      assert.equal(graded.total, 2);
    }
    assert.equal(gradeCyberQuiz("missing-lesson", []).ok, false);
  });

  await test("Japanese N5 curriculum preserves authentic 46 Hiragana, 46 Katakana, 103 Kanji", () => {
    const counts = getJapaneseCurriculumCounts();
    assert.equal(counts.hiraganaCount, 46);
    assert.equal(counts.katakanaCount, 46);
    assert.equal(counts.kanjiCount, 103);
    assert.ok(JAPANESE_MINNA_LESSONS.length >= 8);
  });

  // 5. Reminders Engine (Validation, Timezones & Recurrence)
  await test("validateReminderInput & validateTimezone enforce valid inputs", () => {
    assert.equal(validateReminderInput({ title: "", dueAt: new Date().toISOString() }).ok, false);
    assert.equal(validateReminderInput({ title: "Lab", dueAt: "not-a-date" }).ok, false);
    assert.equal(validateReminderInput({ title: "Lab", dueAt: new Date().toISOString(), recurrence: "yearly" }).ok, false);
    assert.equal(validateTimezone("Asia/Kolkata"), "Asia/Kolkata");
    assert.equal(validateTimezone("Invalid/Zone_XYZ"), "UTC");
  });

  await test("computeNextOccurrence handles daily, weekdays, weekly, monthly, none", () => {
    assert.equal(computeNextOccurrence("2027-01-04T09:00:00.000Z", "none"), null);
    assert.equal(computeNextOccurrence("2027-01-04T09:00:00.000Z", "daily"), "2027-01-05T09:00:00.000Z");
    // Friday Jan 8, 2027 -> next weekday is Monday Jan 11, 2027
    assert.equal(computeNextOccurrence("2027-01-08T09:00:00.000Z", "weekdays", "UTC"), "2027-01-11T09:00:00.000Z");
    assert.equal(computeNextOccurrence("2027-01-04T09:00:00.000Z", "weekly"), "2027-01-11T09:00:00.000Z");
    assert.equal(computeNextOccurrence("2027-01-04T09:00:00.000Z", "monthly"), "2027-02-04T09:00:00.000Z");
  });

  // 6. Sync Client: Empty Arrays, Deletions, 409 Conflict & Offline Queue
  await test("resolveSyncedArray preserves intentional empty arrays", () => {
    assert.deepEqual(resolveSyncedArray([], [{ id: "stale" }], true), []);
    assert.deepEqual(resolveSyncedArray(undefined, [{ id: "local" }], true), [{ id: "local" }]);
  });

  await test("pushWorkspaceSnapshot handles synced, 409 conflict, and offline queue", async () => {
    // Provide lightweight in-memory localStorage mock for Node test runner
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() { return store.size; },
    };

    const syncedRes = await pushWorkspaceSnapshot({
      payload: { memories: [], workflows: [] },
      baseVersion: 2,
      fetchImpl: (async () =>
        new Response(JSON.stringify({ ok: true, version: 3, updatedAt: "2027-01-02T00:00:00.000Z" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })) as typeof fetch,
    });
    assert.equal(syncedRes.status, "synced");
    if (syncedRes.status === "synced") assert.equal(syncedRes.version, 3);

    const conflictRes = await pushWorkspaceSnapshot({
      payload: { memories: [{ id: "m1" }] },
      baseVersion: 2,
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            conflict: true,
            currentVersion: 5,
            updatedAt: "2027-01-02T00:05:00.000Z",
            serverWorkspace: { memories: [] },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )) as typeof fetch,
    });
    assert.equal(conflictRes.status, "conflict");
    if (conflictRes.status === "conflict") {
      assert.equal(conflictRes.currentVersion, 5);
      assert.deepEqual(conflictRes.serverWorkspace.memories, []);
    }

    clearOfflineSyncQueue();
    const offlineRes = await pushWorkspaceSnapshot({
      payload: { shortcuts: [] },
      baseVersion: 5,
      fetchImpl: (async () => {
        throw new Error("Network down");
      }) as typeof fetch,
    });
    assert.equal(offlineRes.status, "offline");
    assert.equal(readOfflineSyncQueue().length, 1);
    assert.deepEqual(readOfflineSyncQueue()[0].payload.shortcuts, []);
    enqueueWorkspaceSync({ memories: [] });
    assert.equal(readOfflineSyncQueue().length, 1); // coalesced cleanly
  });

  // 7. Static Real-Data & Android Config Sanity Checks
  await test("App.tsx defaults contain zero fake completed hours or pomodoros", () => {
    const appSrc = fs.readFileSync(path.resolve("src/App.tsx"), "utf8");
    assert.ok(!appSrc.includes("focusMinutesToday: 50"));
    assert.ok(!appSrc.includes("completedPomodoros: 2"));
    assert.ok(!appSrc.includes("hoursLogged: 14"));
    assert.ok(!appSrc.includes("hoursLogged: 22"));
    assert.ok(!appSrc.includes("Array.isArray(data.memories) && data.memories.length > 0"));
    assert.ok(!appSrc.includes("Array.isArray(data.workflows) && data.workflows.length > 0"));
    assert.ok(!appSrc.includes("Array.isArray(data.shortcuts) && data.shortcuts.length > 0"));
    assert.ok(!appSrc.includes("Array.isArray(data.sessions) && data.sessions.length > 0"));
  });

  await test("mobileRuntime.ts has no hardcoded dev preview URL", () => {
    const mobileSrc = fs.readFileSync(path.resolve("src/lib/mobileRuntime.ts"), "utf8");
    assert.ok(!mobileSrc.includes("ais-dev-rkxwe64htapgkofvt5qpte"));
    assert.ok(mobileSrc.includes("VITE_API_BASE_URL"));
    assert.ok(mobileSrc.includes("/api/auth/refresh"));
  });

  console.log(`\nALL ${passed} WORKSPACE UPGRADE CHECKS PASSED.`);
}

main().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
