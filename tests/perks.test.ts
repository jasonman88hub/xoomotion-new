import assert from "node:assert/strict";
import test from "node:test";
import { logoBadgeBox, logoIssue, logoPlateSize, brandColorOrNull } from "@/lib/brand-kit";
import { aspectsForJob, normalizeAspect, xoomotionEndCard, freeRegenTier, brandKitTier } from "@/lib/perks";
import { buildSrt, formatSrtStamp } from "@/lib/srt";

test("packs choose aspects, regen, watermark, and brand", () => {
  assert.deepEqual(aspectsForJob("pack1", "9:16"), ["9:16"]);
  assert.deepEqual(aspectsForJob("pack1", "nope"), ["16:9"]);
  assert.deepEqual(aspectsForJob("pack3", "16:9"), ["16:9", "9:16"]);
  assert.deepEqual(aspectsForJob("pack6", null), ["16:9", "9:16"]);
  assert.equal(normalizeAspect("pack1", "9:16"), "9:16");
  assert.equal(normalizeAspect("pack6", "16:9"), "both");
  assert.equal(xoomotionEndCard("pack1"), true);
  assert.equal(xoomotionEndCard("pack3"), false);
  assert.equal(freeRegenTier("pack3"), true);
  assert.equal(freeRegenTier("pack1"), false);
  assert.equal(brandKitTier("pack6"), true);
  assert.equal(brandKitTier("pack3"), false);
});

test("a logo badge sits in the bottom-right with a margin", () => {
  const box = logoBadgeBox(1920, 1080);
  assert.equal(box.width, Math.round(1920 * 0.09));
  assert.ok(box.left > 1920 * 0.85);
  assert.ok(box.marginX >= Math.round(1920 * 0.03));
  assert.equal(logoIssue(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]), "a.png"), null);
  assert.equal(logoIssue(Buffer.alloc(3), "a.gif"), "type");
  assert.equal(logoIssue(Buffer.alloc(2 * 1024 * 1024 + 1), "a.png"), "size");
  assert.equal(brandColorOrNull("#2563EB"), "#2563eb");
  assert.equal(brandColorOrNull("blue"), null);
  const plate = logoPlateSize(box.width, box.width);
  assert.ok(plate.width > box.width);
  assert.ok(plate.opacity > 0.5 && plate.opacity < 1);
  assert.ok(plate.radius >= 4);
});

test("srt stamps and cues stay in order", () => {
  assert.equal(formatSrtStamp(1.5), "00:00:01,500");
  const text = buildSrt([
    { start: 2, end: 4.25, text: "Hello" },
    { start: 4.25, end: 4.25, text: "skip" },
  ]);
  assert.match(text, /^1\n00:00:02,000 --> 00:00:04,250\nHello/);
  assert.equal(text.includes("skip"), false);
});
