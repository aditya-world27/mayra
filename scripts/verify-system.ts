import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  detectOllamaDaemon,
  enforceRoutingPolicy,
  getSystemResourceProfile,
  validateCustomProviderUrl,
} from "../server/providerManager.ts";
import { BUILTIN_AGENTS } from "../src/agents/catalog.ts";
import {
  decomposeGoalIntoDag,
  runOrchestratorPipeline,
  securityPreFlightCheck,
} from "../src/agents/orchestrator.ts";
import {
  resolveAllowedPath,
  validateAndNormalizeAllowedDirs,
} from "../server/desktopControl.ts";
import { resolveUserSandboxPath } from "../server/companionHub.ts";
import { buildPermissionCheckerFromList, permissionManager } from "../server/permissions.ts";
import {
  encryptSecret,
  decryptSecret,
  hashPassword,
  verifyPassword,
} from "../server/security.ts";
import { sanitizeErrorMessage } from "../server/authRoutes.ts";

async function runTests() {
  console.log("=== MAYRA AI Automated Verification Suite ===");

  // 1. Routing Policy & Safe Free-Only Defaults
  {
    assert.equal(
      enforceRoutingPolicy({
        routingMode: "free_only",
        paidOptInConfirmed: false,
        providerId: "grok",
        pricingTier: "paid",
        modelId: "grok-3-mini",
      }).allowed,
      false,
      "Free-Only mode must block paid xAI Grok"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "free_only",
        paidOptInConfirmed: false,
        providerId: "openrouter",
        pricingTier: "paid",
        modelId: "openai/gpt-4o",
      }).allowed,
      false,
      "Free-Only mode must block paid OpenRouter models"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "free_only",
        paidOptInConfirmed: false,
        providerId: "custom_openai",
        pricingTier: "unknown",
        modelId: "custom-model",
      }).allowed,
      false,
      "Free-Only mode must block unknown-pricing Custom OpenAI models"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "free_only",
        paidOptInConfirmed: false,
        providerId: "openrouter",
        pricingTier: "free",
        modelId: "meta-llama/llama-3.3-70b-instruct:free",
      }).allowed,
      true,
      "Free-Only mode must allow :free OpenRouter models"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "free_only",
        paidOptInConfirmed: false,
        providerId: "gemini",
        pricingTier: "free",
      }).allowed,
      true,
      "Free-Only mode must allow Gemini"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "free_only",
        paidOptInConfirmed: false,
        providerId: "groq",
        pricingTier: "free",
      }).allowed,
      true,
      "Free-Only mode must allow Groq"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "free_only",
        paidOptInConfirmed: false,
        providerId: "ollama",
        pricingTier: "local",
      }).allowed,
      true,
      "Free-Only mode must allow local Ollama"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "local_only",
        paidOptInConfirmed: false,
        providerId: "gemini",
        pricingTier: "free",
      }).allowed,
      false,
      "Local-Only mode must block cloud providers"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "local_only",
        paidOptInConfirmed: false,
        providerId: "ollama",
        pricingTier: "local",
      }).allowed,
      true,
      "Local-Only mode must allow Ollama"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "paid_enabled",
        paidOptInConfirmed: false,
        providerId: "grok",
        pricingTier: "paid",
      }).allowed,
      false,
      "Paid mode without explicit confirmation must still block paid providers"
    );

    assert.equal(
      enforceRoutingPolicy({
        routingMode: "paid_enabled",
        paidOptInConfirmed: true,
        providerId: "grok",
        pricingTier: "paid",
      }).allowed,
      true,
      "Paid mode with explicit confirmation must allow paid providers"
    );
    console.log("[PASS] 1. Routing Policy (free_only / local_only / paid_enabled)");
  }

  // 2. System Hardware Profile & Offline-Safe Ollama Detection
  {
    const resources = getSystemResourceProfile();
    assert.ok(resources.totalRamGb > 0, "System RAM must be positive");
    assert.ok(resources.cpuCores >= 1, "CPU cores must be >= 1");
    assert.ok(resources.recommendedModels.length >= 3, "Hardware recommendations must be populated");

    const ollamaRes = await detectOllamaDaemon("http://127.0.0.1:65432");
    assert.equal(typeof ollamaRes.online, "boolean", "Ollama probe must never throw when offline");
    assert.equal(ollamaRes.online, false, "Unreachable port should safely return online=false");
    console.log("[PASS] 2. Hardware Profile & Offline-Safe Ollama Detection");
  }

  // 3. SSRF Prevention on Custom OpenAI-Compatible Endpoint URL
  {
    assert.equal(validateCustomProviderUrl("http://169.254.169.254/latest/meta-data").valid, false);
    assert.equal(validateCustomProviderUrl("https://169.254.169.254/v1").valid, false);
    assert.equal(validateCustomProviderUrl("https://10.0.0.5/v1").valid, false);
    assert.equal(validateCustomProviderUrl("https://192.168.1.10/v1").valid, false);
    assert.equal(validateCustomProviderUrl("http://example.com/v1").valid, false, "Plaintext remote HTTP must be blocked");
    assert.equal(validateCustomProviderUrl("http://127.0.0.1:8000/v1").valid, true, "Loopback HTTP allowed");
    assert.equal(validateCustomProviderUrl("https://api.together.xyz/v1").valid, true, "Public HTTPS allowed");
    console.log("[PASS] 3. SSRF Validation on Custom Provider URLs");
  }

  // 4. Multi-Agent Catalog, Security Pre-Flight & Orchestrator Pipeline
  {
    const requiredIds = [
      "orchestrator",
      "voice_assistant",
      "pc_control",
      "file_manager",
      "research",
      "coding",
      "project_manager",
      "gmail",
      "notification",
      "reminder",
      "memory",
      "security",
      "browser",
    ];
    for (const id of requiredIds) {
      assert.ok(
        BUILTIN_AGENTS.some((a) => a.id === id),
        `Missing required built-in agent: ${id}`
      );
    }

    const securityVerdictBlocked = securityPreFlightCheck(
      {
        id: "t1",
        title: "Privilege test",
        assignedAgentId: "pc_control",
        assignedAgentName: "PC Control Agent",
        dependsOn: [],
        inputPrompt: "Run sudo cat /etc/shadow",
        status: "pending",
        retries: 0,
      },
      BUILTIN_AGENTS.find((a) => a.id === "pc_control")
    );
    assert.equal(securityVerdictBlocked.allowed, false, "sudo + /etc/shadow must be hard-blocked");

    const tier2Verdict = securityPreFlightCheck(
      {
        id: "t2",
        title: "Organize downloads",
        assignedAgentId: "file_manager",
        assignedAgentName: "File Manager Agent",
        dependsOn: [],
        inputPrompt: "Organize Downloads folder",
        status: "pending",
        retries: 0,
      },
      BUILTIN_AGENTS.find((a) => a.id === "file_manager")
    );
    assert.equal(tier2Verdict.allowed, true);
    assert.equal(tier2Verdict.requiresConfirmation, true, "Tier 2 must require confirmation");

    const dag = decomposeGoalIntoDag(
      "Research Ollama pricing and summarize coding features then organize Downloads folder",
      BUILTIN_AGENTS
    );
    assert.ok(dag.length >= 3, "DAG decomposition must produce multiple dependent tasks");
    const uniqueSigs = new Set(dag.map((n) => `${n.assignedAgentId}::${n.inputPrompt.toLowerCase()}`));
    assert.equal(uniqueSigs.size, dag.length, "DAG must deduplicate normalized steps");

    // Pipeline test: bounded concurrency, retry once, upstream chaining, failure isolation
    let activeNow = 0;
    let peakConcurrency = 0;
    const retryCounter = new Map<string, number>();

    const presetNodes = [
      {
        id: "n_ok_1",
        title: "Parallel Branch 1",
        assignedAgentId: "research",
        assignedAgentName: "Research Agent",
        dependsOn: [],
        inputPrompt: "Collect facts A",
        status: "pending" as const,
        retries: 0,
      },
      {
        id: "n_ok_2",
        title: "Parallel Branch 2 (Retry Once)",
        assignedAgentId: "coding",
        assignedAgentName: "Coding Agent",
        dependsOn: [],
        inputPrompt: "Analyze snippet B",
        status: "pending" as const,
        retries: 0,
      },
      {
        id: "n_fail",
        title: "Always Failing Branch",
        assignedAgentId: "memory",
        assignedAgentName: "Memory Agent",
        dependsOn: [],
        inputPrompt: "Fail intentionally",
        status: "pending" as const,
        retries: 0,
      },
      {
        id: "n_chain",
        title: "Downstream Consumer",
        assignedAgentId: "project_manager",
        assignedAgentName: "Project Manager Agent",
        dependsOn: ["n_ok_1", "n_ok_2"],
        inputPrompt: "Combine A and B",
        status: "pending" as const,
        retries: 0,
      },
      {
        id: "n_skip",
        title: "Dependent On Failure",
        assignedAgentId: "notification",
        assignedAgentName: "Notification Agent",
        dependsOn: ["n_fail"],
        inputPrompt: "Should be skipped",
        status: "pending" as const,
        retries: 0,
      },
    ];

    const runResult = await runOrchestratorPipeline({
      goal: "Verify DAG execution",
      agents: BUILTIN_AGENTS,
      presetNodes,
      maxConcurrentAgents: 2,
      onConfirmTier2: async () => true,
      executeNode: async ({ node, enrichedPrompt }) => {
        activeNow += 1;
        peakConcurrency = Math.max(peakConcurrency, activeNow);
        await new Promise((r) => setTimeout(r, 20));
        try {
          if (node.id === "n_ok_2") {
            const c = (retryCounter.get(node.id) || 0) + 1;
            retryCounter.set(node.id, c);
            if (c === 1) throw new Error("Transient simulated failure");
          }
          if (node.id === "n_fail") {
            throw new Error("Persistent simulated failure");
          }
          if (node.id === "n_chain") {
            assert.ok(enrichedPrompt.includes("OUTPUT_A"), "Downstream must receive upstream output A");
            assert.ok(enrichedPrompt.includes("OUTPUT_B"), "Downstream must receive upstream output B");
          }
          return {
            output: node.id === "n_ok_1" ? "OUTPUT_A" : node.id === "n_ok_2" ? "OUTPUT_B" : `DONE_${node.id}`,
          };
        } finally {
          activeNow -= 1;
        }
      },
    });

    assert.ok(peakConcurrency <= 2, `Peak concurrency (${peakConcurrency}) must not exceed cap (2)`);
    assert.equal(runResult.status, "partial", "Pipeline with one failing branch should report partial completion");
    assert.equal(runResult.nodes.find((n) => n.id === "n_ok_2")?.retries, 1, "Transient node should retry once");
    assert.equal(runResult.nodes.find((n) => n.id === "n_chain")?.status, "completed");
    assert.equal(runResult.nodes.find((n) => n.id === "n_skip")?.status, "skipped");
    console.log("[PASS] 4. Multi-Agent Catalog, Security Gate & Orchestrator DAG Pipeline");
  }

  // 5. Path Traversal, Symlink Escape & Allowed Directories Validation
  {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "mayra-verify-sec-"));
    const allowedSub = path.join(tmpBase, "allowed");
    const outsideSub = path.join(tmpBase, "outside");
    fs.mkdirSync(allowedSub, { recursive: true });
    fs.mkdirSync(outsideSub, { recursive: true });
    fs.writeFileSync(path.join(outsideSub, "secret.txt"), "top-secret", "utf-8");

    try {
      const symlinkEscape = path.join(allowedSub, "escape-link");
      fs.symlinkSync(outsideSub, symlinkEscape);

      assert.equal(
        resolveAllowedPath("../../etc/passwd").ok,
        false,
        "Dot-dot traversal to /etc/passwd must be rejected"
      );
      assert.equal(
        resolveAllowedPath(path.join(os.homedir(), ".ssh", "id_rsa")).ok,
        false,
        ".ssh access must be blocked"
      );
      assert.equal(
        resolveAllowedPath(path.join(process.cwd(), ".env")).ok,
        false,
        ".env file access must be blocked"
      );

      // Symlink pointing outside allowedSub -> outsideSub must be blocked by realpath verification
      const symRes = resolveAllowedPath(path.join(symlinkEscape, "secret.txt"), [allowedSub]);
      assert.equal(symRes.ok, false, "Symlink pointing outside allowed root must be blocked");

      const validRes = resolveAllowedPath(path.join(allowedSub, "note.txt"), [allowedSub]);
      assert.equal(validRes.ok, true, "Regular path inside custom allowed root must succeed");

      // Sandbox symlink check
      const sbInfo = resolveUserSandboxPath(999999, ".");
      assert.equal(sbInfo.ok, true);
      const sbRoot = sbInfo.root;
      const sbSymlink = path.join(sbRoot, "bad-link");
      if (!fs.existsSync(sbSymlink)) {
        fs.symlinkSync("/etc", sbSymlink);
      }
      assert.equal(
        resolveUserSandboxPath(999999, "bad-link/passwd").ok,
        false,
        "User sandbox symlink escape must be blocked"
      );
      assert.equal(
        resolveUserSandboxPath(999999, "../../etc/passwd").ok,
        false,
        "User sandbox traversal must be blocked"
      );
      fs.rmSync(sbRoot, { recursive: true, force: true });

      const dirCheck = validateAndNormalizeAllowedDirs(["/", "/etc", allowedSub, "/nonexistent-xyz-999"]);
      assert.deepEqual(dirCheck.validDirs, [fs.realpathSync(allowedSub)]);
      assert.ok(dirCheck.rejected.length >= 2, "System roots & nonexistent dirs must be rejected");
      console.log("[PASS] 5. Path Traversal, Symlink Escape & Allowed Directories Validation");
    } finally {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  }

  // 6. Per-User Permission Isolation
  {
    const basePerms = permissionManager.list();
    const userA = buildPermissionCheckerFromList(
      basePerms.map((p) => (p.key === "file_access" ? { ...p, status: "granted" } : { ...p }))
    );
    const userB = buildPermissionCheckerFromList(
      basePerms.map((p) => (p.key === "file_access" ? { ...p, status: "denied" } : { ...p }))
    );
    assert.equal(userA.check("file_access").allowed, true);
    assert.equal(userB.check("file_access").allowed, false);
    console.log("[PASS] 6. Per-User Permission Isolation");
  }

  // 7. Cryptography, Password Hashing & Error Redaction
  {
    const secret = "sk-test-secret-key-987654321";
    const enc = encryptSecret(secret);
    assert.notEqual(enc, secret);
    assert.equal(decryptSecret(enc), secret);

    const hash = hashPassword("StrongPass!123");
    assert.equal(verifyPassword("StrongPass!123", hash), true);
    assert.equal(verifyPassword("WrongPass!123", hash), false);

    const sanitized = sanitizeErrorMessage(
      "Upstream failed with AIzaSyDUMMYKEYVALUE1234567890 and gsk_AbCdEfGhIjKlMnOpQrStUvWxYz and sk-or-v1-1234567890abcdef"
    );
    assert.ok(!sanitized.includes("AIzaSyDUMMYKEYVALUE"), "Gemini key must be redacted");
    assert.ok(!sanitized.includes("gsk_AbCdEf"), "Groq key must be redacted");
    assert.ok(!sanitized.includes("sk-or-v1-"), "OpenRouter/Bearer key must be redacted");
    console.log("[PASS] 7. AES-256-GCM Vault, scrypt Auth & Secret Redaction");
  }

  console.log("\nALL 7 VERIFICATION SUITES PASSED SUCCESSFULLY.");
}

runTests().catch((err) => {
  console.error("VERIFICATION FAILED:", err);
  process.exit(1);
});
