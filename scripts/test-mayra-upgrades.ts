import assert from "node:assert/strict";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_WELCOME_SENTENCES,
  formatSpokenNotificationMessage,
  isWithinQuietHours,
  mergeVoicePersonalitySettings,
  parseImportedWelcomeSentencesJson,
  pickNextWelcomeSentence,
  renderWelcomeSentence,
} from "../src/data/welcomeSentences";
import {
  collectDueNotificationItems,
  detectSleepOrClosedGap,
  evaluateSpokenAlertPolicy,
} from "../src/lib/smartNotificationScheduler";
import { DESKTOP_TOOL_NAMES } from "../src/lib/desktopTools";
import { getAgentToolTier } from "../src/lib/desktopBridge";
import { VoicePhase } from "../src/types/mayra";

function runTests() {
  console.log("=== MAYRA Upgrade Unit & Logic Tests ===");

  // 1. Welcome Sentences: 55 defaults (50 core + 5 Japanese), uniqueness, languages
  assert.equal(DEFAULT_WELCOME_SENTENCES.length, 55, "Must have exactly 55 default welcome sentences");
  const ids = new Set(DEFAULT_WELCOME_SENTENCES.map((s) => s.id));
  const texts = new Set(DEFAULT_WELCOME_SENTENCES.map((s) => s.text.trim()));
  assert.equal(ids.size, 55, "All 55 welcome IDs must be unique");
  assert.equal(texts.size, 55, "All 55 welcome texts must be unique");

  const langs = new Set(DEFAULT_WELCOME_SENTENCES.map((s) => s.language));
  assert.ok(langs.has("Hinglish") && langs.has("English") && langs.has("Hindi") && langs.has("Japanese"));
  console.log("[PASS] 55 unique default welcome sentences across Hinglish/English/Hindi/Japanese");

  // 2. Non-repeating last-5 random selection over 100 runs
  let recent: string[] = [];
  for (let i = 0; i < 100; i++) {
    const prevRecent = [...recent];
    const { picked, nextRecentIds } = pickNextWelcomeSentence(DEFAULT_WELCOME_SENTENCES, recent);
    assert.ok(picked, "Should pick a welcome sentence");
    assert.ok(!prevRecent.includes(picked.id), `Picked ${picked.id} must not be in last 5 (${prevRecent.join(",")})`);
    recent = nextRecentIds;
    assert.ok(recent.length <= 5);
  }
  console.log("[PASS] 100-run non-repeating last-5 welcome picker verified");

  // 3. Disabled lines excluded & small pool fallback works
  const tinyPool = DEFAULT_WELCOME_SENTENCES.slice(0, 3).map((s, idx) => ({
    ...s,
    enabled: idx !== 1,
  }));
  const res1 = pickNextWelcomeSentence(tinyPool, [tinyPool[0].id]);
  assert.equal(res1.picked?.id, tinyPool[2].id, "Disabled line excluded and last-1 avoided in tiny pool");
  console.log("[PASS] Disabled sentence exclusion & small pool fallback verified");

  // 4. Template substitution + JSON export/import round-trip
  assert.equal(renderWelcomeSentence("Welcome back, {name}!", "Aditya"), "Welcome back, Aditya!");
  const jsonPayload = JSON.stringify([
    { id: "c-1", text: "Namaste {name}, system online!", language: "Hinglish", enabled: true, isCustom: true },
    { text: "Ready to code!", language: "English", enabled: false },
  ]);
  const imported = parseImportedWelcomeSentencesJson(jsonPayload);
  assert.equal(imported.length, 2);
  assert.equal(imported[1].enabled, false);
  const merged = mergeVoicePersonalitySettings({
    startupVoiceEnabled: false,
    sentences: imported,
    recentSpokenIds: ["c-1"],
  });
  assert.equal(merged.startupVoiceEnabled, false);
  assert.equal(merged.sentences.length, 2);
  console.log("[PASS] Template rendering & JSON import/export merge verified");

  // 5. Quiet hours (overnight + daytime)
  const nightTime = new Date(2026, 0, 15, 23, 30, 0);
  const morningTime = new Date(2026, 0, 15, 8, 15, 0);
  assert.equal(isWithinQuietHours(nightTime, "23:00", "07:00"), true);
  assert.equal(isWithinQuietHours(morningTime, "23:00", "07:00"), false);
  assert.equal(isWithinQuietHours(morningTime, "08:00", "12:00"), true);
  console.log("[PASS] Quiet hours overnight & daytime logic verified");

  // 6. Smart Notification Collection & Queueing During Active Voice Call
  const now = new Date(2026, 5, 10, 9, 0, 0); // 09:00 local
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const fired = new Set<string>();
  const collected = collectDueNotificationItems({
    now,
    userName: "Aditya",
    prefs: {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      customAlerts: [
        {
          id: "ca-1",
          title: "Hydrate",
          message: "Drink water",
          timeHHMM: "09:00",
          repeat: "once",
          enabled: true,
          sound: true,
          desktopPush: true,
          priority: "normal",
        },
        {
          id: "ca-2",
          title: "Server Backup",
          message: "Verify snapshot",
          timeHHMM: "09:00",
          repeat: "daily",
          enabled: true,
          sound: true,
          desktopPush: true,
          priority: "urgent",
        },
      ],
    },
    routines: [
      {
        id: "rt-1",
        title: "Morning Review",
        timeHHMM: "09:00",
        recurring: "daily",
        priority: "medium",
        reminderEnabled: true,
        completionDates: [],
        streak: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    agendaEvents: [
      { id: "ag-1", title: "Kali Security Audit", date: todayStr, timeHHMM: "09:00", category: "Work" },
    ],
    localTasks: [
      { id: "lt-1", title: "Fix helper script", dueDate: todayStr, priority: "normal", completed: false },
    ],
    projects: [],
    alreadyFiredKeys: fired,
    intervalLastTs: {},
  });

  assert.equal(collected.dueItems.length, 5, "Should collect routine + agenda + localTask + 2 custom alerts");
  assert.deepEqual(collected.onceAlertsToDisable, ["ca-1"]);

  // Duplicate suppression
  for (const item of collected.dueItems) fired.add(item.dedupeKey);
  const secondRun = collectDueNotificationItems({
    now,
    userName: "Aditya",
    prefs: DEFAULT_NOTIFICATION_SETTINGS,
    routines: [
      {
        id: "rt-1",
        title: "Morning Review",
        timeHHMM: "09:00",
        recurring: "daily",
        priority: "medium",
        reminderEnabled: true,
        completionDates: [],
        streak: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    agendaEvents: [
      { id: "ag-1", title: "Kali Security Audit", date: todayStr, timeHHMM: "09:00", category: "Work" },
    ],
    localTasks: [
      { id: "lt-1", title: "Fix helper script", dueDate: todayStr, priority: "normal", completed: false },
    ],
    projects: [],
    alreadyFiredKeys: fired,
    intervalLastTs: {},
  });
  assert.equal(secondRun.dueItems.length, 0, "Duplicate suppression must prevent re-firing same minute");

  // Voice call queueing policy: normal queued, urgent speaks
  const normalItem = collected.dueItems.find((i) => i.priority === "normal")!;
  const urgentItem = collected.dueItems.find((i) => i.priority === "urgent")!;
  assert.equal(
    evaluateSpokenAlertPolicy({
      prefs: DEFAULT_NOTIFICATION_SETTINGS,
      item: normalItem,
      now,
      inVoiceCall: true,
      isSpeaking: false,
      isSpeakerMuted: false,
    }),
    "queue_until_call_ends"
  );
  assert.equal(
    evaluateSpokenAlertPolicy({
      prefs: DEFAULT_NOTIFICATION_SETTINGS,
      item: urgentItem,
      now,
      inVoiceCall: true,
      isSpeaking: false,
      isSpeakerMuted: false,
    }),
    "speak_now"
  );

  // Sleep/closed gap detection
  const gapRes = detectSleepOrClosedGap(Date.now() - 10 * 60000, Date.now());
  assert.equal(gapRes.wasAsleepOrClosed, true);
  assert.ok(gapRes.gapMinutes >= 9);
  assert.ok(formatSpokenNotificationMessage({ kind: "task", title: "Build Check", dueLabel: "09:00", userName: "Aditya" }).includes("Build Check"));
  console.log("[PASS] Smart notifications, queue-during-call, duplicate suppression & gap detection verified");

  // 7. Desktop Tools & Risk Tiers + VoicePhase type check
  assert.ok(DESKTOP_TOOL_NAMES.has("desktop_search_apps"));
  assert.ok(DESKTOP_TOOL_NAMES.has("desktop_check_app"));
  assert.ok(DESKTOP_TOOL_NAMES.has("desktop_automation_routines"));
  assert.equal(getAgentToolTier("desktop_search_apps"), 0);
  assert.equal(getAgentToolTier("desktop_check_app"), 0);
  assert.equal(getAgentToolTier("desktop_browser_task", { action: "inspect_dom" }), 0);
  assert.equal(getAgentToolTier("desktop_browser_task", { action: "submit_form" }), 2);
  assert.equal(getAgentToolTier("desktop_browser_task", { action: "multi_step" }), 2);
  const phases: VoicePhase[] = ["idle", "listening", "thinking", "speaking", "interrupted"];
  assert.equal(phases.length, 5);
  console.log("[PASS] Desktop tool registry, risk tiers & voice phase states verified");
  console.log("ALL TS UPGRADE TESTS PASSED.");
}

runTests();
