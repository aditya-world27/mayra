// Verification suite for MAYRA AI Hunter Mode cinematic horror experience.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  HUNTER_AMBIENCE_TRACKS,
  HUNTER_ASSET_COLLECTIONS,
  HUNTER_ROTATION_MAX_MS,
  HUNTER_ROTATION_MIN_MS,
  HUNTER_SCENES,
  HUNTER_VOICE_CLIPS,
} from "../src/data/hunterAssets";
import {
  hunterCinematicEngine,
  pickNextSceneIndex,
  pickSynchronizedVoiceIndex,
  randomInRangeMs,
} from "../src/lib/hunterCinematicEngine";

const PUBLIC_ROOT = path.resolve(process.cwd(), "public");
const SRC_ROOT = path.resolve(process.cwd(), "src");

// 1. All scene assets exist untouched on disk and crop rectangles fit inside source bounds
assert.ok(HUNTER_SCENES.length >= 6, "Expected at least 6 mapped Hunter scenes");
for (const scene of HUNTER_SCENES) {
  if (scene.imageUrl) {
    const filePath = path.join(PUBLIC_ROOT, scene.imageUrl.replace(/^\//, ""));
    assert.ok(fs.existsSync(filePath), `Missing Hunter scene image: ${filePath}`);
  } else if (scene.bundledKey === "hunter_cinema_backdrop") {
    const legacy = path.join(SRC_ROOT, "assets/images/hunter_cinema_backdrop_1798726235421.jpg");
    assert.ok(fs.existsSync(legacy), `Missing legacy Hunter backdrop: ${legacy}`);
  } else {
    assert.fail(`Scene ${scene.id} has neither imageUrl nor bundledKey`);
  }
  if (scene.crop) {
    assert.ok(scene.crop.x >= 0 && scene.crop.y >= 0, `Negative crop offset for ${scene.id}`);
    assert.ok(
      scene.crop.x + scene.crop.w <= scene.crop.sourceWidth,
      `Crop x+w exceeds width for ${scene.id}`
    );
    assert.ok(
      scene.crop.y + scene.crop.h <= scene.crop.sourceHeight,
      `Crop y+h exceeds height for ${scene.id}`
    );
    // Guarantee dock bar at y >= 928 on 1920x1080 screenshots is completely excluded
    assert.ok(
      scene.crop.y + scene.crop.h <= 920,
      `Crop bottom for ${scene.id} overlaps floating dock (y=${scene.crop.y + scene.crop.h})`
    );
  }
}

// 2. All excluded screenshots are indeed not in HUNTER_SCENES
for (const ex of HUNTER_ASSET_COLLECTIONS.excludedScreenshots) {
  assert.ok(
    !HUNTER_SCENES.some((s) => s.imageUrl === ex.path),
    `Excluded UI screenshot leaked into rotation: ${ex.path}`
  );
  const filePath = path.join(PUBLIC_ROOT, ex.path.replace(/^\//, ""));
  assert.ok(fs.existsSync(filePath), `Original excluded file should be preserved: ${filePath}`);
}

// 3. All 11 uploaded MP3 files exist on disk, unique, and normalized
const allAudioUrls = [
  ...HUNTER_VOICE_CLIPS.map((c) => c.audioUrl),
  ...HUNTER_AMBIENCE_TRACKS.map((a) => a.audioUrl),
];
assert.equal(new Set(allAudioUrls).size, allAudioUrls.length, "Duplicate audio URLs detected");
assert.equal(allAudioUrls.length, 11, "Expected all 11 uploaded MP3 files mapped");
for (const clip of HUNTER_VOICE_CLIPS) {
  const filePath = path.join(PUBLIC_ROOT, clip.audioUrl.replace(/^\//, ""));
  assert.ok(fs.existsSync(filePath), `Missing Hunter voice MP3: ${filePath}`);
  assert.ok(clip.baseGain > 0 && clip.baseGain <= 1, `Invalid gain for ${clip.id}`);
}
for (const track of HUNTER_AMBIENCE_TRACKS) {
  const filePath = path.join(PUBLIC_ROOT, track.audioUrl.replace(/^\//, ""));
  assert.ok(fs.existsSync(filePath), `Missing Hunter ambience MP3: ${filePath}`);
  assert.ok(track.baseGain > 0 && track.baseGain <= 0.5, `Ambience gain too loud: ${track.id}`);
}

// 4. Rotation timing bounds strictly 8-12s
assert.equal(HUNTER_ROTATION_MIN_MS, 8000);
assert.equal(HUNTER_ROTATION_MAX_MS, 12000);
for (let i = 0; i < 200; i++) {
  const delay = randomInRangeMs(HUNTER_ROTATION_MIN_MS, HUNTER_ROTATION_MAX_MS);
  assert.ok(delay >= 8000 && delay <= 12000, `Rotation delay out of bounds: ${delay}`);
}

// 5. No consecutive scene repeats across 200 transitions
let curr = 0;
for (let i = 0; i < 200; i++) {
  const next = pickNextSceneIndex(curr, HUNTER_SCENES.length);
  assert.notEqual(next, curr, "Scene repeated consecutively!");
  assert.ok(next >= 0 && next < HUNTER_SCENES.length);
  curr = next;
}

// 6. Synchronized voice selection never repeats consecutively and strongly prefers mood matches
let prevVoice = -1;
let matchedCount = 0;
const watcherScene = HUNTER_SCENES[0];
for (let i = 0; i < 300; i++) {
  const nextV = pickSynchronizedVoiceIndex(watcherScene, prevVoice);
  assert.notEqual(nextV, prevVoice, "Voice repeated consecutively!");
  if (watcherScene.preferredVoiceCategories.includes(HUNTER_VOICE_CLIPS[nextV].category)) {
    matchedCount++;
  }
  prevVoice = nextV;
}
assert.ok(
  matchedCount >= 180,
  `Expected scene-synchronized voices to match majority of the time, got ${matchedCount}/300`
);

// 7. Strict teardown check (engine leaves zero running state or active handles)
hunterCinematicEngine.start({ volume: 0.4, muted: false, autoRotate: true });
assert.equal(hunterCinematicEngine.getSnapshot().running, true);
hunterCinematicEngine.stop();
const res = hunterCinematicEngine.getActiveResourceCount();
assert.equal(res.running, false);
assert.equal(res.hasSceneTimer, false);
assert.equal(res.hasVoiceTimer, false);
assert.equal(res.hasFadeTimer, false);
assert.equal(res.hasVoiceAudio, false);
assert.equal(res.hasAmbienceAudio, false);
assert.equal(res.listenerCount, 0);

console.log(
  `PASS: Hunter Mode verified (${HUNTER_SCENES.length} scenes, ${HUNTER_VOICE_CLIPS.length} voices, ${HUNTER_AMBIENCE_TRACKS.length} ambience tracks, matched=${matchedCount}/300, teardown=clean)`
);
