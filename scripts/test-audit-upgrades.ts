/**
 * Automated verification suite for MAYRA AI Audit & A–J Advanced Upgrades.
 */

import assert from "node:assert/strict";
import {
  estimateCompletionCostUsd,
  getProviderCostSummary,
  recordProviderCost,
  resetProviderCostLedger,
} from "../server/providerCostTracker.ts";
import {
  diffFileSnapshots,
  searchLocalKnowledge,
} from "../src/lib/localKnowledgeSearch.ts";
import {
  generateTaskReport,
  getRecoveryStrategyHint,
  previewWorkflowPermissions,
} from "../src/lib/computerUseEngine.ts";
import { generatePredictiveRecommendations } from "../src/lib/predictiveEngine.ts";
import { getFeatureRegistry, getFeatureRegistrySummary } from "../src/lib/featureRegistry.ts";

console.log("=== MAYRA AI Audit & A–J Upgrades Verification Suite ===");

// 1. Provider Cost Tracker (Feature H)
resetProviderCostLedger();
assert.equal(
  estimateCompletionCostUsd({
    providerId: "gemini",
    modelId: "gemini-3.5-flash-lite",
    pricingTier: "free",
    promptTokens: 10000,
    completionTokens: 2000,
  }),
  0
);
assert.equal(
  estimateCompletionCostUsd({
    providerId: "ollama",
    modelId: "llama3.2:3b",
    pricingTier: "local",
    promptTokens: 10000,
    completionTokens: 2000,
  }),
  0
);
const grokCost = estimateCompletionCostUsd({
  providerId: "grok",
  modelId: "grok-3",
  pricingTier: "paid",
  promptTokens: 1000,
  completionTokens: 1000,
});
assert.ok(grokCost > 0, "Expected positive USD estimate for paid grok-3");

recordProviderCost({
  providerId: "gemini",
  modelId: "gemini-3.5-flash-lite",
  pricingTier: "free",
  promptTokens: 400,
  completionTokens: 200,
  fallbackFrom: "grok",
});
recordProviderCost({
  providerId: "grok",
  modelId: "grok-3",
  pricingTier: "paid",
  promptTokens: 1000,
  completionTokens: 1000,
});
const summary = getProviderCostSummary(10);
assert.equal(summary.totalCalls, 2);
assert.equal(summary.freeCalls, 1);
assert.equal(summary.paidCalls, 1);
assert.equal(summary.fallbackCount, 1);
assert.ok(summary.allTimeCostUsd > 0);
assert.ok(!JSON.stringify(summary).includes("AIza"), "No keys should ever exist in cost ledger");
resetProviderCostLedger();
assert.equal(getProviderCostSummary(5).totalCalls, 0);
console.log("[PASS] 1. Provider Cost Tracker (free=$0, paid USD, fallback count, reset)");

// 2. Local Knowledge Search — Offline TF-IDF (Feature D)
const docs = [
  { id: "d1", title: "Kali Security Notes", source: "Notes Vault", content: "Always check open ports using ss -tulpn and inspect firewall rules safely." },
  { id: "d2", title: "Japan Trip Budget", source: "Knowledge Doc", content: "Tokyo ramen costs around 1000 yen. Flight budget saved in spreadsheet." },
  { id: "d3", title: "MAYRA Voice Guide", source: "Memory", content: "Select Swara for Hindi voice and Nanami for Japanese voice playback." },
];
const hits = searchLocalKnowledge(docs, "Tokyo ramen budget", 3);
assert.ok(hits.length >= 1);
assert.equal(hits[0].docId, "d2");
assert.equal(hits[0].source, "Knowledge Doc");
console.log("[PASS] 2. Local Knowledge Search (offline TF-IDF ranking & source citations)");

// 3. Smart File Change Monitor Snapshot Differ (Feature E)
const changes = diffFileSnapshots(
  [
    { relPath: "a.txt", size: 100, mtimeMs: 1000 },
    { relPath: "b.pdf", size: 2000, mtimeMs: 2000 },
  ],
  [
    { relPath: "a.txt", size: 150, mtimeMs: 5000 },
    { relPath: "c.png", size: 400, mtimeMs: 3000 },
  ]
);
assert.equal(changes.length, 3);
assert.ok(changes.some((c) => c.kind === "added" && c.relPath === "c.png"));
assert.ok(changes.some((c) => c.kind === "modified" && c.relPath === "a.txt"));
assert.ok(changes.some((c) => c.kind === "deleted" && c.relPath === "b.pdf"));
console.log("[PASS] 3. Smart File Change Monitor (added/modified/deleted diff)");

// 4. AI Task Recovery Hints (Feature F)
const typeHint = getRecoveryStrategyHint({ type: "type", text: "hello", reason: "type" }, "timeout");
assert.ok(typeHint.toLowerCase().includes("clipboard"));
const scrollHint = getRecoveryStrategyHint({ type: "scroll", scrollY: -5, reason: "scroll" }, "no change");
assert.ok(scrollHint.toLowerCase().includes("scroll"));
console.log("[PASS] 4. AI Task Recovery strategy hints");

// 5. Workflow Permission Preview (Feature I)
const preview = previewWorkflowPermissions([
  { type: "open_app", app: "firefox", reason: "Open browser" },
  { type: "open_url", url: "https://www.flipkart.com", reason: "Open Flipkart" },
  { type: "click", label: "Delete file", reason: "delete old item", risky: true },
]);
assert.equal(preview.totalSteps, 3);
assert.equal(preview.requiresHelper, true);
assert.ok(preview.apps.includes("firefox"));
assert.ok(preview.urls.includes("https://www.flipkart.com"));
assert.equal(preview.riskySteps.length, 1);
console.log("[PASS] 5. Workflow Permission Preview (apps, URLs, risky confirmation flag)");

// 6. Smart Task Report (Feature J)
const report = generateTaskReport({
  id: "cu_test_1",
  goal: "Search running shoes on Flipkart",
  startedAt: "2026-12-30T10:00:00.000Z",
  finishedAt: "2026-12-30T10:00:12.000Z",
  status: "completed",
  mode: "helper",
  steps: [
    { step: 1, timestamp: "2026-12-30T10:00:02.000Z", phase: "verified", action: { type: "open_url", reason: "Open site" }, resultText: "Opened", visualChangePct: 45, verified: true },
    { step: 2, timestamp: "2026-12-30T10:00:06.000Z", phase: "blocked", action: { type: "click", label: "Buy", reason: "Buy now" }, resultText: "User denied", visualChangePct: null, verified: false },
    { step: 3, timestamp: "2026-12-30T10:00:09.000Z", phase: "rolled_back", action: { type: "open_app", reason: "Undo test" }, resultText: "Reverted", visualChangePct: null, verified: false },
  ],
});
assert.equal(report.durationSec, 12);
assert.equal(report.completedCount, 1);
assert.equal(report.verifiedCount, 1);
assert.equal(report.blockedCount, 1);
assert.equal(report.rolledBackCount, 1);
assert.ok(report.markdown.includes("MAYRA Smart Task Report"));
console.log("[PASS] 6. Smart Task Report (counts, duration, Markdown export)");

// 7. System Health Recommendations (Feature G)
const recs = generatePredictiveRecommendations({
  incidents: [],
  helperConnected: true,
  geminiConfigured: true,
  groqConfigured: false,
  projects: [],
  memories: [],
  myLife: { routines: [] } as any,
  sessions: [],
  diskUsedPct: 92,
  diskFreeGb: 4.1,
  memUsedPct: 91,
  cpuLoadPct: 94,
  paidCostUsdToday: 1.5,
});
assert.ok(recs.some((r) => r.id === "rec-disk-pressure"));
assert.ok(recs.some((r) => r.id === "rec-ram-pressure"));
assert.ok(recs.some((r) => r.id === "rec-cpu-pressure"));
assert.ok(recs.some((r) => r.id === "rec-cost-alert"));
console.log("[PASS] 7. System Health Recommendations (disk, RAM, CPU, cost alerts)");

// 8. Feature Registry Integrity
const entries = getFeatureRegistry({ helperConnected: true, geminiConfigured: true });
const ids = new Set<string>();
for (const e of entries) {
  assert.ok(!ids.has(e.id), `Duplicate registry id: ${e.id}`);
  ids.add(e.id);
}
const regSummary = getFeatureRegistrySummary(entries);
assert.ok(regSummary.total >= 100, `Expected >= 100 entries, got ${regSummary.total}`);
assert.ok(ids.has("adv_a_rollback") && ids.has("adv_h_cost_tracker") && ids.has("adv_j_task_report"));
console.log(`[PASS] 8. Feature Registry Integrity (${regSummary.total} unique features, ${regSummary.verified} verified, ${regSummary.helperRequired} helper_required, ${regSummary.untested} untested)`);

console.log("\nALL 8 AUDIT & A–J UPGRADE VERIFICATION TESTS PASSED.");
