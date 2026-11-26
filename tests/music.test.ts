import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_MUSIC, musicCatalog } from "@/lib/music";
import { allocateCredits, requiredTier } from "@/lib/tiers";
import { bedCopiesNeeded, fittedBedFilter, musicDuck, musicSpansVideo, narrationMusicFilter } from "@/worker/music";
import { explainerTune } from "@/lib/explainer-tune";

test("tech upbeat is the default bed and every catalog track is licensed", () => {
  assert.equal(DEFAULT_MUSIC, "tech");
  assert.equal(musicCatalog.length, 3);
  for (const track of musicCatalog) {
    assert.ok(track.licenseUrl.startsWith("https://"));
    assert.ok(track.fileKey.startsWith("music/"));
    assert.equal(track.previewPath.includes("placeholders"), true);
  }
});

test("music ducks under narration with sidechaincompress", () => {
  const filter = narrationMusicFilter();
  assert.ok(filter.includes("sidechaincompress"));
  assert.ok(filter.includes(`attack=${musicDuck.attackMs}`));
  assert.ok(filter.includes(`release=${musicDuck.releaseMs}`));
  assert.ok(filter.includes(`${musicDuck.bedGainDb}dB`));
  assert.equal(musicDuck.underSpeechDb, -18);
  assert.equal(musicDuck.underSpeechDbFloor, -20);
});

test("music spans the whole video and a short bed loops with a crossfade", () => {
  assert.equal(musicSpansVideo(30, 30.09), true);
  assert.equal(musicSpansVideo(30, 30.2), false);
  assert.equal(bedCopiesNeeded(90, 30, 0.75), 1);
  assert.ok(bedCopiesNeeded(20, 90, 0.75) > 1);
  const trimmed = fittedBedFilter(120, 45);
  assert.equal(trimmed.includes("acrossfade"), false);
  assert.ok(trimmed.includes("atrim=0:45.000"));
  assert.ok(trimmed.includes(`afade=t=out:st=${(45 - explainerTune.musicFadeOutSec).toFixed(3)}`));
  const looped = fittedBedFilter(20, 90);
  assert.ok(looped.includes("[0:a][1:a]acrossfade"));
  assert.ok(looped.includes("atrim=0:90.000"));
  assert.ok(looped.endsWith("[bed]"));
  assert.equal(explainerTune.musicFadeOutSec >= 1.5 && explainerTune.musicFadeOutSec <= 2, true);
});

test("a custom style or custom bed spends a credit from a pack that includes it", () => {
  assert.equal(requiredTier("professional", "tech"), "pack1");
  assert.equal(requiredTier("professional", "tech", "en"), "pack1");
  assert.equal(requiredTier("professional", "tech", "zh-CN"), "pack1");
  assert.equal(requiredTier("professional", "tech", "zh-TW"), "pack6");
  assert.equal(requiredTier("professional", "tech", "ja"), "pack3");
  assert.equal(requiredTier("professional", "tech", "es"), "pack3");
  assert.equal(requiredTier("professional", "tech", "th"), "pack6");
  assert.equal(requiredTier("friendly", "tech", "en"), "pack3");
  assert.equal(requiredTier("professional", "warm", "zh-CN"), "pack3");
  assert.equal(requiredTier("professional", "none"), "pack3");
  const mixed = allocateCredits({ pack1: 1, pack3: 1, pack6: 0 }, ["pack1", "pack3"]);
  assert.deepEqual(mixed.spent, ["pack1", "pack3"]);
  const music = allocateCredits({ pack1: 2, pack3: 2, pack6: 1 }, ["pack6", "pack6"]);
  assert.equal(music.ok, false);
});
