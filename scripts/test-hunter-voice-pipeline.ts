import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  VoicePlaybackManager,
  resolveLockedVoiceConfig,
  evaluateTtsFallbackPolicy,
  splitSpeechChunks,
  selectPinnedBrowserVoice,
  type PlaybackStoppable,
} from "../src/lib/voicePlaybackManager";
import {
  setHunterEffectsEnabled,
  isHunterEffectsEnabled,
  setHunterFxPausedForSpeech,
  isHunterFxPausedForSpeech,
  stopAllHunterEffects,
  getHunterSchedulerState,
  setHunterVolumeLimit,
} from "../src/lib/hauntedAudio";
import { VOICE_CATALOG_15, VALID_VOICE_MODEL_IDS } from "../src/lib/voiceCatalog";

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function main() {
  // 1. Voice ID consistency (Hunter locked to bhoot_hunter / Fenrir with natural rate/pitch)
  await test("resolveLockedVoiceConfig pins Hunter Mode to bhoot_hunter/Fenrir with natural delivery", () => {
    const cfgExtreme = resolveLockedVoiceConfig({
      sessionId: "sess-1",
      turnId: 1,
      voiceModel: "hindi_girl",
      language: "Hindi",
      hauntedMode: true,
      speed: 0.4, // extreme slow should clamp up
      pitch: 0.42, // legacy metallic pitch should clamp up
      volume: 1.5,
      allowBrowserFallback: false,
      validVoiceIds: VALID_VOICE_MODEL_IDS,
    });
    assert.equal(cfgExtreme.voiceModel, "bhoot_hunter");
    assert.equal(cfgExtreme.providerVoiceId, "Fenrir");
    assert.equal(cfgExtreme.hauntedMode, true);
    assert.ok(cfgExtreme.rate >= 0.82 && cfgExtreme.rate <= 0.98, `rate=${cfgExtreme.rate}`);
    assert.ok(cfgExtreme.pitch >= 0.78 && cfgExtreme.pitch <= 0.95, `pitch=${cfgExtreme.pitch}`);
    assert.equal(cfgExtreme.volume, 1);
    assert.equal(cfgExtreme.allowBrowserFallback, false);
    assert.equal(cfgExtreme.bcp47, "hi-IN");

    // Normal mode must preserve requested voice unchanged
    const normalCfg = resolveLockedVoiceConfig({
      sessionId: "sess-1",
      turnId: 2,
      voiceModel: "hindi_girl",
      language: "Hindi",
      hauntedMode: false,
      speed: 1.05,
      pitch: 1.02,
      volume: 0.9,
      allowBrowserFallback: true,
      validVoiceIds: VALID_VOICE_MODEL_IDS,
    });
    assert.equal(normalCfg.voiceModel, "hindi_girl");
    assert.equal(normalCfg.hauntedMode, false);
    assert.equal(normalCfg.allowBrowserFallback, true);
    assert.equal(normalCfg.rate, 1.05);
    assert.equal(normalCfg.pitch, 1.02);
  });

  // 2. Voice catalog defaults match natural Hunter tuning
  await test("voiceCatalog bhoot_hunter uses natural deep cinematic defaults", () => {
    const hunter = VOICE_CATALOG_15.find((v) => v.id === "bhoot_hunter");
    assert.ok(hunter, "bhoot_hunter must exist in VOICE_CATALOG_15");
    assert.equal(hunter.geminiVoice, "Fenrir");
    assert.ok((hunter.defaultPitch ?? 0) >= 0.8 && (hunter.defaultPitch ?? 0) <= 0.95);
    assert.ok((hunter.defaultRate ?? 0) >= 0.85 && (hunter.defaultRate ?? 0) <= 0.98);
  });

  // 3. TTS fallback policy blocks silent robotic fallback in Hunter Mode by default
  await test("evaluateTtsFallbackPolicy blocks silent robotic fallback when disabled", () => {
    const blocked = evaluateTtsFallbackPolicy({
      hauntedMode: true,
      userAllowBrowserFallback: false,
      reason: "Server TTS timed out",
    });
    assert.equal(blocked.allowFallback, false);
    assert.equal(blocked.mode, "disabled");
    assert.match(blocked.userMessage, /robotic fallback is OFF/i);
    assert.match(blocked.userMessage, /Server TTS timed out/i);

    const allowed = evaluateTtsFallbackPolicy({
      hauntedMode: true,
      userAllowBrowserFallback: true,
      reason: "Offline",
    });
    assert.equal(allowed.allowFallback, true);
    assert.equal(allowed.mode, "allow_browser");
  });

  // 4. Browser voice selection penalizes espeak/mbrola and strictly honors pinned voiceURI
  await test("selectPinnedBrowserVoice penalizes espeak/mbrola and locks pinned URI across chunks", () => {
    const voices = [
      { name: "eSpeak Hindi", lang: "hi-IN", voiceURI: "espeak-hi" },
      { name: "MBROLA Male", lang: "hi-IN", voiceURI: "mbrola-hi" },
      { name: "Microsoft Madhur Online (Natural) - Hindi", lang: "hi-IN", voiceURI: "madhur-natural" },
      { name: "Daniel", lang: "en-GB", voiceURI: "daniel-en" },
    ];
    const cfg = resolveLockedVoiceConfig({
      sessionId: "sess-pin",
      turnId: 1,
      voiceModel: "bhoot_hunter",
      language: "Hindi",
      hauntedMode: true,
      allowBrowserFallback: true,
      validVoiceIds: VALID_VOICE_MODEL_IDS,
    });
    const first = selectPinnedBrowserVoice(voices, cfg, null);
    assert.equal(first?.voiceURI, "madhur-natural");

    // Once pinned, even if caller passes a reordered list, same voiceURI must be returned
    const reordered = [voices[0], voices[3], voices[2]];
    const second = selectPinnedBrowserVoice(reordered, cfg, first?.voiceURI);
    assert.equal(second?.voiceURI, "madhur-natural");
  });

  // 5. Multiple TTS chunks execute sequentially with locked voice ID
  await test("runSerializedChunks plays chunks sequentially with identical voiceModel and providerVoiceId", async () => {
    const mgr = new VoicePlaybackManager();
    const locked = mgr.beginTurn({
      sessionId: "s-chunks",
      voiceModel: "bhoot_hunter",
      providerVoiceId: "Fenrir",
      language: "Hindi",
      bcp47: "hi-IN",
      hauntedMode: true,
      rate: 0.9,
      pitch: 0.84,
      volume: 1,
      allowBrowserFallback: false,
    });

    const text =
      "Raat abhi shuru hui hai aur hawa mein thandi khamoshi hai. Har saaya apni kahani chhupaye hue hai. Dhyaan se suno, tumhari aawaz mujhe sunai de rahi hai. Main bilkul shaant aur tayaar hoon.";
    const chunks = splitSpeechChunks(text, 70);
    assert.ok(chunks.length >= 3, `Expected >= 3 chunks, got ${chunks.length}`);

    let inFlight = 0;
    let maxConcurrent = 0;
    const order: number[] = [];

    const res = await mgr.runSerializedChunks(locked, chunks, async (_chunk, idx, cfg) => {
      inFlight += 1;
      maxConcurrent = Math.max(maxConcurrent, inFlight);
      order.push(idx);
      assert.equal(cfg.voiceModel, "bhoot_hunter");
      assert.equal(cfg.providerVoiceId, "Fenrir");
      await new Promise((r) => setTimeout(r, 10));
      inFlight -= 1;
      return { ok: true, engine: "server_audio" };
    });

    assert.equal(res.completed, true);
    assert.equal(res.cancelled, false);
    assert.equal(res.chunksPlayed, chunks.length);
    assert.equal(maxConcurrent, 1, "Chunks must never overlap");
    assert.deepEqual(
      order,
      chunks.map((_, i) => i)
    );

    const trace = mgr.getRecentChunkTrace(locked.turnId);
    assert.equal(trace.length, chunks.length);
    for (const entry of trace) {
      assert.equal(entry.voiceModel, "bhoot_hunter");
      assert.equal(entry.providerVoiceId, "Fenrir");
      assert.equal(entry.engine, "server_audio");
    }
    mgr.dispose();
  });

  // 6. Queue cancellation & interruption on new turn and stopAll()
  await test("starting a new turn or stopAll() cancels queued chunks, aborts fetch, and stops active engine", async () => {
    let externalCancels = 0;
    const mgr = new VoicePlaybackManager({
      onCancelExternalSpeech: () => {
        externalCancels += 1;
      },
    });
    const turn1 = mgr.beginTurn({
      sessionId: "s-int",
      voiceModel: "bhoot_hunter",
      providerVoiceId: "Fenrir",
      language: "Hindi",
      bcp47: "hi-IN",
      hauntedMode: true,
      rate: 0.9,
      pitch: 0.84,
      volume: 1,
      allowBrowserFallback: false,
    });

    const ac = new AbortController();
    assert.equal(mgr.registerAbortController(turn1.turnId, ac), true);

    let engine1Stopped = 0;
    const eng1: PlaybackStoppable = {
      kind: "server_audio",
      stop: () => {
        engine1Stopped += 1;
      },
    };
    assert.equal(mgr.setActiveEngine(turn1.turnId, eng1), true);

    const playedTurn1: number[] = [];
    const run1Promise = mgr.runSerializedChunks(turn1, ["Chunk A", "Chunk B", "Chunk C"], async (_t, idx) => {
      playedTurn1.push(idx);
      await new Promise((r) => setTimeout(r, 35));
      return { ok: true, engine: "server_audio" };
    });

    await new Promise((r) => setTimeout(r, 10));
    // Interrupt mid-chunk with Turn 2
    const turn2 = mgr.beginTurn({
      sessionId: "s-int",
      voiceModel: "bhoot_hunter",
      providerVoiceId: "Fenrir",
      language: "Hindi",
      bcp47: "hi-IN",
      hauntedMode: true,
      rate: 0.9,
      pitch: 0.84,
      volume: 1,
      allowBrowserFallback: false,
    });

    const run1Result = await run1Promise;
    assert.equal(run1Result.cancelled, true);
    assert.equal(run1Result.completed, false);
    assert.deepEqual(playedTurn1, [0], "Queued chunks B and C must never start after interruption");
    assert.equal(ac.signal.aborted, true, "Active AbortController must be aborted");
    assert.equal(engine1Stopped, 1, "Previous engine must be stopped exactly once");
    assert.ok(externalCancels >= 1, "External speech cancellation callback must fire");
    assert.equal(mgr.isTurnActive(turn1.turnId), false);
    assert.equal(mgr.isTurnActive(turn2.turnId), true);

    // Calling stopAll() must cancel turn2 as well
    mgr.stopAll();
    assert.equal(mgr.isTurnActive(turn2.turnId), false);
    assert.equal(mgr.getActiveEngineKind(), "none");
    mgr.dispose();
  });

  // 7. Mutual exclusion between two TTS engines
  await test("setActiveEngine enforces mutual exclusion (stops previous engine before activating next)", () => {
    const mgr = new VoicePlaybackManager();
    const turn = mgr.beginTurn({
      sessionId: "s-mutex",
      voiceModel: "bhoot_hunter",
      providerVoiceId: "Fenrir",
      language: "Hindi",
      bcp47: "hi-IN",
      hauntedMode: true,
      rate: 0.9,
      pitch: 0.84,
      volume: 1,
      allowBrowserFallback: true,
    });

    const events: string[] = [];
    const e1: PlaybackStoppable = { kind: "server_audio", stop: () => events.push("stop:server_audio") };
    const e2: PlaybackStoppable = { kind: "browser_speech", stop: () => events.push("stop:browser_speech") };

    assert.equal(mgr.setActiveEngine(turn.turnId, e1), true);
    assert.equal(mgr.getActiveEngineKind(), "server_audio");

    assert.equal(mgr.setActiveEngine(turn.turnId, e2), true);
    assert.equal(mgr.getActiveEngineKind(), "browser_speech");
    assert.deepEqual(events, ["stop:server_audio"]);

    mgr.stopAll();
    assert.deepEqual(events, ["stop:server_audio", "stop:browser_speech"]);
    assert.equal(mgr.getActiveEngineKind(), "none");

    // Stale turn registration must immediately stop and reject engine
    let staleStopped = false;
    const stale: PlaybackStoppable = { kind: "direct_audio", stop: () => { staleStopped = true; } };
    assert.equal(mgr.setActiveEngine(turn.turnId, stale), false);
    assert.equal(staleStopped, true);
    mgr.dispose();
  });

  // 8. Hunter Mode audio FX pause & cleanup
  await test("Hunter Mode FX state pauses during speech and clears cleanly on exit", () => {
    setHunterVolumeLimit(0.5);
    setHunterEffectsEnabled(true);
    assert.equal(isHunterEffectsEnabled(), true);

    setHunterFxPausedForSpeech(true);
    assert.equal(isHunterFxPausedForSpeech(), true);
    assert.equal(getHunterSchedulerState().pausedForSpeech, true);

    setHunterEffectsEnabled(false);
    assert.equal(isHunterEffectsEnabled(), false);

    stopAllHunterEffects();
    const state = getHunterSchedulerState();
    assert.equal(state.active, false);
    assert.equal(state.hasTimer, false);
    assert.equal(state.pausedForSpeech, false);
    assert.equal(state.activeContextCount, 0);

    // Restore default
    setHunterEffectsEnabled(true);
  });

  // 9. Static regression guards: no competing speechSynthesis inside hauntedAudio.ts & no legacy clutter UI
  await test("hauntedAudio.ts never invokes window.speechSynthesis.speak", () => {
    const src = fs.readFileSync(path.resolve("src/lib/hauntedAudio.ts"), "utf8");
    assert.equal(
      /speechSynthesis\.speak\s*\(/.test(src),
      false,
      "hauntedAudio.ts must not spawn competing SpeechSynthesis utterances"
    );
  });

  await test("HauntedAtmosphere.tsx and index.css exclude removed horror clutter", () => {
    const atmSrc = fs.readFileSync(path.resolve("src/components/HauntedAtmosphere.tsx"), "utf8");
    assert.equal(/HunterEntity3D/.test(atmSrc), false, "Oversized central silhouette must stay removed");
    assert.equal(/SCARE_IMAGES/.test(atmSrc), false, "Sudden jumpscare image popup must stay removed");
    assert.equal(/hunter-blood-drip/.test(atmSrc), false);
    assert.equal(/hunter-shadow-eyes/.test(atmSrc), false);
    assert.equal(/hunter-glitch-bar/.test(atmSrc), false);
    assert.equal(/hunter-blood-rim/.test(atmSrc), false);

    const cssSrc = fs.readFileSync(path.resolve("src/index.css"), "utf8");
    assert.equal(/hunter-blood-rim/.test(cssSrc), false);
    assert.equal(/hunter-blood-drip/.test(cssSrc), false);
    assert.equal(/hunter-shadow-eyes/.test(cssSrc), false);
    assert.equal(/hunter-glitch-bar/.test(cssSrc), false);
  });

  await test("App.tsx enforces Hunter fallback policy and removes metallic pitch 0.42", () => {
    const appSrc = fs.readFileSync(path.resolve("src/App.tsx"), "utf8");
    assert.equal(/pitch:\s*0\.42/.test(appSrc), false, "Legacy metallic 0.42 pitch must be gone");
    assert.equal(/evaluateTtsFallbackPolicy/.test(appSrc), true, "App must gate browser fallback via policy");
    assert.equal(/allowHunterBrowserFallback/.test(appSrc), true, "App must expose explicit fallback setting");
    assert.equal(/playHauntedActivationSting\(0\.88\)/.test(appSrc), false, "Harsh 0.88 activation sting must be softened");
  });

  console.log(`\n${passed} Hunter Mode voice & cleanup tests passed.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
