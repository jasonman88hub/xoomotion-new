import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { pairForRender, voiceForTier, voicesForTier } from "@/lib/pair";
import { languagesForTier } from "@/lib/tiers";
import { styleFramePng } from "@/lib/style-preview";

test("confirm pairing accepts random music and a pack voice, and can turn captions off", () => {
  const pack3 = pairForRender({ music: "random", voice: "young-woman", captions: true, tier: "pack3", seed: "job-1" });
  assert.equal(pack3.ok, true);
  if (pack3.ok) {
    assert.equal(pack3.burnCaptions, true);
    assert.equal(pack3.voice, "young-woman");
    assert.notEqual(pack3.musicId, "none");
  }
  const quiet = pairForRender({ music: "none", voice: "female", captions: false, tier: "pack1", seed: "job-1" });
  assert.equal(quiet.ok, true);
  if (quiet.ok) {
    assert.equal(quiet.musicId, "none");
    assert.equal(quiet.burnCaptions, false);
  }
});

test("a lower pack cannot pick a locked voice or a locked track", () => {
  assert.deepEqual(voicesForTier("pack1"), ["female", "male"]);
  assert.deepEqual(voicesForTier("pack3"), ["young-woman", "young-man", "deep-male", "mature-female"]);
  assert.equal(voicesForTier("pack6").includes("female"), false);
  assert.deepEqual(languagesForTier("pack1"), ["en", "zh-CN"]);
  assert.deepEqual(languagesForTier("pack3"), ["en", "zh-CN", "ja", "ko", "es"]);
  assert.equal(languagesForTier("pack6").length, 12);
  assert.equal(voiceForTier("female", "pack6"), "young-woman");
  assert.equal(voiceForTier("male", "pack3"), "young-man");
  assert.equal(voiceForTier("female", "pack1"), "female");
  const voice = pairForRender({ music: "random", voice: "deep-male", captions: true, tier: "pack1", seed: "job-1" });
  assert.deepEqual(voice, { ok: false, reason: "voice" });
  const music = pairForRender({
    music: "corporate-inspiration",
    voice: "female",
    captions: true,
    tier: "pack1",
    seed: "job-1",
  });
  assert.deepEqual(music, { ok: false, reason: "music" });
});

test("turning captions off leaves the frame without the burned-in bar", async () => {
  const source = await sharp({
    create: { width: 320, height: 180, channels: 3, background: { r: 220, g: 40, b: 40 } },
  })
    .png()
    .toBuffer();
  const burned = await styleFramePng("professional", source, "Hello", 320, 180, 0, true);
  const clean = await styleFramePng("professional", source, "Hello", 320, 180, 0, false);
  const burnedPixel = await sharp(burned).extract({ left: 160, top: 170, width: 1, height: 1 }).raw().toBuffer();
  const cleanPixel = await sharp(clean).extract({ left: 160, top: 170, width: 1, height: 1 }).raw().toBuffer();
  assert.ok(burnedPixel[2] > burnedPixel[0], "the caption bar is blue");
  assert.ok(cleanPixel[0] > cleanPixel[2], "a caption-off frame keeps the picture");
});
