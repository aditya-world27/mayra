import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildAgentSummary,
  MAX_AGENT_STEPS,
  MAX_REPEATED_TOOL_ERRORS,
  normalizeToolError,
  recordToolError,
} from "../server/agentReliability.ts";
import {
  DUPLICATE_CALL_WINDOW_MS,
  isDuplicateDesktopCall,
} from "../src/lib/desktopBridge.ts";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("MAX_AGENT_STEPS is 25 and MAX_REPEATED_TOOL_ERRORS is 3", () => {
  assert.equal(MAX_AGENT_STEPS, 25);
  assert.equal(MAX_REPEATED_TOOL_ERRORS, 3);
  assert.equal(DUPLICATE_CALL_WINDOW_MS, 2200);
});

test("server.ts and src/App.tsx no longer cap tool loops at 6 / depth 5", () => {
  const serverSrc = fs.readFileSync(path.resolve("server.ts"), "utf8");
  const appSrc = fs.readFileSync(path.resolve("src/App.tsx"), "utf8");
  assert.ok(!serverSrc.includes("turnCount < 6"), "server.ts still has turnCount < 6");
  assert.ok(!serverSrc.includes("rounds < 6"), "server.ts still has rounds < 6");
  assert.ok(
    serverSrc.includes("turnCount < MAX_AGENT_STEPS"),
    "server.ts should use MAX_AGENT_STEPS"
  );
  assert.ok(
    serverSrc.includes("rounds < MAX_AGENT_STEPS"),
    "server.ts Groq loop should use MAX_AGENT_STEPS"
  );
  assert.ok(!appSrc.includes("depth < 5"), "src/App.tsx still has depth < 5");
  assert.ok(appSrc.includes("depth < 25"), "src/App.tsx should use depth < 25");
  assert.ok(
    appSrc.includes("toolCallId: call.id"),
    "src/App.tsx should forward call.id as toolCallId"
  );
});

test("recordToolError stops on 3 identical errors and not before", () => {
  const counts: Record<string, number> = {};
  const errResp = { ok: false, error: "Window 0x1a2b not found" };
  const r1 = recordToolError(counts, "desktop_focus_window", errResp);
  assert.equal(r1.count, 1);
  assert.equal(r1.shouldAbort, false);

  const r2 = recordToolError(counts, "desktop_focus_window", {
    ok: false,
    error: "Window 0xdead not found",
  });
  assert.equal(r2.count, 2);
  assert.equal(r2.shouldAbort, false);

  // Different error must NOT trigger abort
  const diff = recordToolError(counts, "desktop_click", {
    ok: false,
    error: "Permission denied",
  });
  assert.equal(diff.count, 1);
  assert.equal(diff.shouldAbort, false);

  // 3rd identical normalized error triggers early stop
  const r3 = recordToolError(counts, "desktop_focus_window", {
    ok: false,
    error: "Window 0x9999 not found",
  });
  assert.equal(r3.count, 3);
  assert.equal(r3.shouldAbort, true);
});

test("unverified typing status is never counted as an error", () => {
  const counts: Record<string, number> = {};
  assert.equal(
    normalizeToolError("desktop_type_text", {
      ok: true,
      status: "unverified",
      unverified: true,
      verified_text: false,
    }),
    null
  );
  assert.equal(
    normalizeToolError("desktop_type_text", {
      ok: false,
      status: "unverified",
      unverified: true,
    }),
    null
  );
  const res = recordToolError(counts, "desktop_type_text", {
    ok: true,
    status: "unverified",
    unverified: true,
  });
  assert.equal(res.shouldAbort, false);
  assert.equal(res.count, 0);
});

test("buildAgentSummary always returns a non-empty text summary", () => {
  const sEmpty = buildAgentSummary({});
  assert.ok(sEmpty.length > 0);

  const sMax = buildAgentSummary({
    stopReason: "max_steps",
    actions: [{ title: "Opened App: Terminal" }],
    trace: [{ step: 1, tool: "desktop_open_app", status: "verified" }],
  });
  assert.match(sMax, /25-step limit/);
  assert.match(sMax, /Opened App: Terminal/);

  const sRepeat = buildAgentSummary({
    stopReason: "repeated_error",
    repeatedErrorDetail: "Window not found",
    trace: [
      { step: 1, tool: "desktop_focus_window", status: "error" },
      { step: 2, tool: "desktop_focus_window", status: "error" },
      { step: 3, tool: "desktop_focus_window", status: "error" },
    ],
  });
  assert.match(sRepeat, /repeated 3 times/);
  assert.match(sRepeat, /Window not found/);
});

test("isDuplicateDesktopCall only blocks exact same toolCallId so Enter twice works", () => {
  const enterPayload = { key: "Return" };

  // No toolCallId: pressing Enter twice back-to-back must BOTH be allowed
  assert.equal(isDuplicateDesktopCall("/press_key", enterPayload), false);
  assert.equal(isDuplicateDesktopCall("/press_key", enterPayload), false);

  // Distinct toolCallIds with identical Enter payload: BOTH must be allowed
  const idA = `tc-enter-a-${Date.now()}`;
  const idB = `tc-enter-b-${Date.now()}`;
  assert.equal(isDuplicateDesktopCall("/press_key", enterPayload, idA), false);
  assert.equal(isDuplicateDesktopCall("/press_key", enterPayload, idB), false);

  // Same toolCallId within 2.2s: MUST be blocked
  assert.equal(isDuplicateDesktopCall("/press_key", enterPayload, idA), true);

  // Same toolCallId embedded in body: first allowed, second blocked
  const bodyId = `tc-body-${Date.now()}`;
  assert.equal(isDuplicateDesktopCall("/press_key", { key: "Return", _tool_call_id: bodyId }), false);
  assert.equal(isDuplicateDesktopCall("/press_key", { key: "Return", _tool_call_id: bodyId }), true);
});

console.log(`\nPhase 1 TypeScript reliability tests passed: ${passed}/${passed}`);
