import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { explainerTune } from "@/lib/explainer-tune";
import {
  canonicalTrack,
  FALLBACK_TRACK,
  musicCatalog,
  musicForRender,
  pickTrack,
  resolveMusicRequest,
  tracksForTier,
} from "@/lib/music";
import { allocateCredits, requiredTier } from "@/lib/tiers";
import { bedCopiesNeeded, fittedBedFilter, musicDuck, musicSpansVideo, narrationMusicFilter } from "@/worker/music";

test("six CC0 beds replace the old three, with previews on disk", () => {
  assert.equal(musicCatalog.length, 6);
  assert.deepEqual(tracksForTier("pack1"), ["tech-arpent", "tech-chronos"]);
  assert.equal(tracksForTier("pack3").length, 4);
  assert.equal(tracksForTier("pack6").length, 6);
  for (const track of musicCatalog) {
    assert.equal(track.licenseType, "CC0 1.0");
    assert.match(track.licenseUrl, /^https:\/\/archive\.org\/download\/freepd\//);
    assert.equal(track.fileKey, `music/${track.mood}/${track.id}.mp3`);
    assert.equal(existsSync(fileURLToPath(new URL(`../public${track.previewPath}`, import.meta.url))), true);
  }
  assert.equal(existsSync(fileURLToPath(new URL("../public/audio/music/CREDITS.md", import.meta.url))), true);
});

test("old music ids map onto the new beds and random stays inside the tier", () => {
  assert.equal(canonicalTrack("tech"), "tech-arpent");
  assert.equal(canonicalTrack("tech-upbeat"), "tech-arpent");
  assert.equal(canonicalTrack("warm-story"), "warm-city-sunshine");
  assert.equal(canonicalTrack("calm-corporate"), "corporate-inspiration");
  assert.equal(musicForRender("corporate", "job"), "corporate-inspiration");
  assert.equal(musicForRender(null, "job"), FALLBACK_TRACK);
  assert.equal(pickTrack("pack1", "same-seed"), pickTrack("pack1", "same-seed"));
  assert.ok(tracksForTier("pack1").includes(pickTrack("pack1", "job-a")));
  assert.equal(tracksForTier("pack6").includes(pickTrack("pack6", "job-b")), true);
  const locked = resolveMusicRequest({ requested: "corporate-tech-talk", tier: "pack1", seed: "a" });
  assert.equal(locked.ok, false);
  const random = resolveMusicRequest({ requested: "random", tier: "pack3", seed: "stable" });
  assert.equal(random.ok, true);
  if (random.ok && random.musicId !== "none") assert.ok(tracksForTier("pack3").includes(random.musicId));
  const again = resolveMusicRequest({ requested: "", tier: "pack3", seed: "stable" });
  assert.deepEqual(again, random);
});

test("music ducks under narration with sidechaincompress", () => {
  const filter = narrationMusicFilter();
  assert.ok(filter.includes("sidechaincompress"));
  assert.ok(filter.includes("duration=longest"));
  assert.ok(narrationMusicFilter(64.2).includes("apad=whole_dur=64.200"));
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
  assert.equal(requiredTier("professional", "tech-arpent"), "pack1");
  assert.equal(requiredTier("professional", "tech"), "pack1");
  assert.equal(requiredTier("professional", "warm-advertime", "zh-CN"), "pack3");
  assert.equal(requiredTier("professional", "corporate-inspiration", "en"), "pack6");
  assert.equal(requiredTier("professional", "tech-chronos", "zh-TW"), "pack6");
  assert.equal(requiredTier("professional", "tech-arpent", "ja"), "pack3");
  assert.equal(requiredTier("professional", "tech-arpent", "th"), "pack6");
  assert.equal(requiredTier("friendly", "tech-arpent", "en"), "pack3");
  assert.equal(requiredTier("professional", "none"), "pack1");
  const mixed = allocateCredits({ pack1: 1, pack3: 1, pack6: 0 }, ["pack1", "pack3"]);
  assert.deepEqual(mixed.spent, ["pack1", "pack3"]);
  const music = allocateCredits({ pack1: 2, pack3: 2, pack6: 1 }, ["pack6", "pack6"]);
  assert.equal(music.ok, false);
});
