import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_MUSIC, musicCatalog } from "@/lib/music";
import { allocateCredits, requiredTier } from "@/lib/tiers";
import { musicDuck, narrationMusicFilter } from "@/worker/music";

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
