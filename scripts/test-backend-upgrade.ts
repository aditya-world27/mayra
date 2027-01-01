import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import {
  classifyActionPermissionLevel,
  detectOsCapabilities,
  invalidateOsCapabilitiesCache,
  permissionManager,
} from "../server/permissions.ts";
import {
  controlPowerOrSession,
  executeAuthorizedTerminalCommand,
  getCachedSystemTelemetry,
  getDesktopHelperServiceStatus,
  getNetworkDiagnostics,
  invalidateInstalledAppsCache,
  listDisplays,
  listProcesses,
  searchInstalledApplications,
  terminateProcess,
} from "../server/desktopControl.ts";
import { TaskPlanner } from "../server/taskPlanner.ts";
import { classifyToolPermissionLevel } from "../src/lib/permissionPrefs.ts";

async function main() {
  const results: string[] = [];

  // 1. 3-Level Permission Policy & Invariants
  const l1 = classifyActionPermissionLevel("system_telemetry");
  assert.equal(l1.level, 1);
  assert.equal(l1.neverBypass, false);

  const l2 = classifyActionPermissionLevel("file_write");
  assert.equal(l2.level, 2);
  assert.equal(l2.neverBypass, false);

  const l3Sudo = classifyActionPermissionLevel("terminal_exec", { command: "sudo apt update" });
  assert.equal(l3Sudo.level, 3);
  assert.equal(l3Sudo.neverBypass, true);

  const l3Delete = classifyActionPermissionLevel("permanent_delete");
  assert.equal(l3Delete.level, 3);
  assert.equal(l3Delete.neverBypass, true);

  const l3Shutdown = classifyActionPermissionLevel("shutdown");
  assert.equal(l3Shutdown.level, 3);

  // Client classification alignment
  assert.equal(classifyToolPermissionLevel("desktop_open_app"), 1);
  assert.equal(classifyToolPermissionLevel("desktop_delete_path"), 3);
  assert.equal(classifyToolPermissionLevel("system_shutdown"), 3);

  // Backup existing policy state so test leaves workspace clean
  const prevPolicy = permissionManager.getPolicySnapshot();

  try {
    // Refuse persistent Always Allow for Level 3
    const grantL3 = permissionManager.grantPolicyRule("shutdown", "try bypass");
    assert.equal(grantL3.ok, false, "Level 3 shutdown must never be persistently auto-allowed");
    const grantSudo = permissionManager.grantPolicyRule("sudo_exec", "try bypass");
    assert.equal(grantSudo.ok, false, "Level 3 sudo must never be persistently auto-allowed");

    // Grant & revoke Level 2 rule persistently
    const grantL2 = permissionManager.grantPolicyRule("file_write", "allow workspace writes");
    assert.equal(grantL2.ok, true);
    const authAllowed = permissionManager.authorizeAction("file_write", { source: "test" });
    assert.equal(authAllowed.allowed, true);
    assert.equal(authAllowed.level, 2);

    const revL2 = permissionManager.revokePolicyRule("file_write");
    assert.equal(revL2.ok, true);
    assert.equal(revL2.revoked, true);

    // Emergency stop blocks non-safety actions and allows read_status/resume
    permissionManager.setEmergencyStop(true, "Test emergency stop");
    const blocked = permissionManager.authorizeAction("open_app", { source: "test" });
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.emergencyStopped, true);
    const safeHealth = permissionManager.authorizeAction("health_check", { source: "test" });
    assert.equal(safeHealth.allowed, true);
    permissionManager.setEmergencyStop(false);

    // Audit log secret redaction
    permissionManager.recordPermissionAudit({
      action: "test_redaction",
      level: 1,
      decision: "allow",
      allowed: true,
      source: "test",
      detail: "Authorization: Bearer super_secret_token_12345 api_key=AIzaSyDummyKey123456789012345",
    });
    const recentAudit = permissionManager.listAuditLog(5);
    const redactionEntry = recentAudit.find((e) => e.action === "test_redaction");
    assert.ok(redactionEntry, "Audit log entry must persist");
    assert.ok(!redactionEntry!.detail.includes("super_secret_token_12345"), "Bearer token must be redacted");
    assert.ok(!redactionEntry!.detail.includes("AIzaSyDummyKey"), "API key must be redacted");

    // Power control Level 3 gate (never shuts down without explicit confirm)
    const powerDenied = await controlPowerOrSession({ action: "shutdown", confirmed: false });
    assert.equal(powerDenied.ok, false);
    assert.equal(powerDenied.status, "permission_denied");

    // Terminal Level 3 gate
    const termDenied = await executeAuthorizedTerminalCommand("sudo apt install curl", permissionManager, {
      confirmed: false,
    });
    assert.equal(termDenied.ok, false);
    assert.equal(termDenied.status, "permission_denied");

    // Process protection gate (PID 1 & self)
    const killPid1 = await terminateProcess({ pid: 1, confirmed: false });
    assert.equal(killPid1.ok, false);
    assert.equal(killPid1.status, "permission_denied");
    const killSelf = await terminateProcess({ pid: process.pid, confirmed: true });
    assert.equal(killSelf.ok, false);
    assert.equal(killSelf.status, "permission_denied");

    results.push("permissions_3level_audit_redaction=PASS");
  } finally {
    // Restore original emergency stop & L2 default cleanly
    permissionManager.setEmergencyStop(prevPolicy.emergencyStop.active, prevPolicy.emergencyStop.reason || undefined);
    permissionManager.setLevel2Default(prevPolicy.level2DefaultDecision);
  }

  // 2. Benchmark TTL Caching: detectOsCapabilities & searchInstalledApplications
  invalidateOsCapabilitiesCache();
  const t0 = performance.now();
  await detectOsCapabilities(true);
  const capColdMs = performance.now() - t0;

  const t1 = performance.now();
  await detectOsCapabilities(false);
  const capCachedMs = performance.now() - t1;
  assert.ok(capCachedMs <= capColdMs + 2, "Cached capability probe should be fast");
  results.push(`os_caps_cache cold=${capColdMs.toFixed(2)}ms cached=${capCachedMs.toFixed(2)}ms`);

  invalidateInstalledAppsCache();
  const a0 = performance.now();
  searchInstalledApplications("fire");
  const appsColdMs = performance.now() - a0;

  const a1 = performance.now();
  searchInstalledApplications("fire");
  const appsCachedMs = performance.now() - a1;
  results.push(`apps_scan_cache cold=${appsColdMs.toFixed(2)}ms cached=${appsCachedMs.toFixed(2)}ms`);

  // 3. System Telemetry, Processes, Network, Display
  const tel0 = performance.now();
  const telCold = await getCachedSystemTelemetry(true);
  const telColdMs = performance.now() - tel0;
  const tel1 = performance.now();
  const telCached = await getCachedSystemTelemetry(false);
  const telCachedMs = performance.now() - tel1;
  assert.equal(telCold.cached, false);
  assert.equal(telCached.cached, true);
  assert.ok(telCold.cpuCores >= 1);
  assert.ok(telCold.memory.totalBytes > 0);
  results.push(
    `telemetry cold=${telColdMs.toFixed(2)}ms cached=${telCachedMs.toFixed(2)}ms rss=${telCold.nodeRssMB}MB cores=${telCold.cpuCores}`
  );

  const procs = await listProcesses({ limit: 10 });
  assert.equal(procs.ok, true);
  results.push(`list_processes count=${String(procs.data?.count ?? 0)}`);

  const net0 = performance.now();
  const netCold = await getNetworkDiagnostics({ checkConnectivity: false, forceRefresh: true });
  const netColdMs = performance.now() - net0;
  const net1 = performance.now();
  const netCached = await getNetworkDiagnostics({ checkConnectivity: false, forceRefresh: false });
  const netCachedMs = performance.now() - net1;
  assert.equal(netCached.cached, true);
  assert.ok(netCold.interfaces.length >= 1);
  results.push(`network_diag cold=${netColdMs.toFixed(2)}ms cached=${netCachedMs.toFixed(2)}ms`);

  const disp = await listDisplays();
  assert.equal(disp.ok, true);
  results.push(`list_displays gui=${String(disp.data?.hasGuiDisplay)}`);

  // 4. Loopback-only Desktop Helper Security Guard
  const remoteProbe = await getDesktopHelperServiceStatus("http://evil.example.com:8765");
  assert.equal(remoteProbe.loopbackOnly, false);
  assert.equal(remoteProbe.reachable, false);

  const pySrc = fs.readFileSync(path.resolve(process.cwd(), "desktop-helper/mayra_desktop.py"), "utf-8");
  assert.ok(pySrc.includes('HOST = "127.0.0.1"'), "Python desktop helper must bind strictly to 127.0.0.1");
  assert.ok(pySrc.includes('"/system/telemetry"'), "Python helper must expose /system/telemetry");
  assert.ok(pySrc.includes('"/system/processes"'), "Python helper must expose /system/processes");
  results.push("helper_loopback_security=PASS");

  // 5. TaskPlanner Deterministic Fast-Path (0 LLM round-trips)
  const p0 = performance.now();
  const fastPlan = await TaskPlanner.buildPlan({
    message: "open chrome and check time in Tokyo",
  });
  const planMs = performance.now() - p0;
  assert.equal(fastPlan.plannerSource, "heuristic");
  assert.equal(
    TaskPlanner.shouldSkipLlmPlanning("open youtube and check system stats", TaskPlanner.decomposeHeuristically("open youtube and check system stats")),
    true
  );
  assert.equal(
    TaskPlanner.shouldSkipLlmPlanning(
      "first research the best Kali monitoring tools and compare their memory usage and summarize a detailed strategy for my i7-4770TE PC then plan setup steps",
      TaskPlanner.decomposeHeuristically("first research the best Kali monitoring tools and compare their memory usage and summarize a detailed strategy for my i7-4770TE PC then plan setup steps")
    ),
    false
  );
  results.push(`task_planner_fastpath=${planMs.toFixed(2)}ms source=${fastPlan.plannerSource}`);

  console.log("BACKEND_UPGRADE_VERIFICATION_PASS");
  for (const r of results) {
    console.log("  -", r);
  }
}

main().catch((err) => {
  console.error("BACKEND_UPGRADE_VERIFICATION_FAIL:", err);
  process.exit(1);
});
