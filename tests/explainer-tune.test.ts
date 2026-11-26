import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { isBlockPage } from "@/lib/block-page";
import { durationBand, estimateNarrationSeconds, scriptFitsLimit, tierForDuration } from "@/lib/duration";
import { explainerTune } from "@/lib/explainer-tune";
import { maxVideoSeconds } from "@/lib/pricing";
import { musicCatalog } from "@/lib/music";
import { speakForTts } from "@/lib/pronunciation";
import { englishExplainer } from "@/lib/script/explainer";
import { browserActionDelayMs } from "@/worker/browse-page";
import { musicDuck } from "@/worker/music";

test("XOO brands are spoken as zoo and captions are not this function", () => {
  assert.equal(speakForTts("XOOBAY ships worldwide."), "Zoo Bay ships worldwide.");
  assert.equal(speakForTts("Visit xoobay.com today."), "Visit Zoo Bay dot com today.");
  assert.equal(speakForTts("www.xootour.com"), "Zoo Tour dot com");
  assert.equal(speakForTts("XOOMOTION and XOOCITY and XOOER"), "Zoo Motion and Zoo City and Zoo-er");
  assert.equal(speakForTts("xooshop"), "Zoo Shop");
  assert.equal(speakForTts("notXOOBAY"), "notXOOBAY");
  assert.equal(
    speakForTts("XOOLAB", [{ brand: "XOOLAB", spoken: "Zoo Lab" }]),
    "Zoo Lab",
  );
});

test("a Cloudflare block page is recognized and a normal page is not", () => {
  assert.equal(isBlockPage("Sorry, you have been blocked. You are unable to access xoobay.com"), true);
  assert.equal(isBlockPage("Shop factory-direct products globally."), false);
});

test("browser actions wait about two seconds with small jitter", () => {
  assert.equal(browserActionDelayMs(2000, () => 0.5), 2000);
  assert.ok(browserActionDelayMs(2000, () => 0) < 2000);
  assert.ok(browserActionDelayMs(2000, () => 1) > 2000);
  assert.equal(explainerTune.browserActionDelayMs, 2000);
});

test("an English explainer is a hook, a problem, benefits, and a spoken domain", () => {
  const script = englishExplainer({
    sourceType: "url",
    language: "en",
    style: "professional",
    outline: {
      url: "https://www.xoobay.com/",
      title: "XOOBAY | Global wholesale",
      description: "Factory prices with worldwide shipping.",
      headings: ["XOOBAY", "Find products", "Open a shop", "Ship worldwide"],
    },
  });
  assert.match(script.scenes.map((scene) => scene.narration).join(" "), /XOOBAY/);
  assert.ok(estimateNarrationSeconds(script.scenes[0]?.narration ?? "") <= 5);
  assert.equal(script.scenes.some((scene) => scene.narration.includes("The usual way")), false);
  assert.ok(script.scenes.length >= 3);
  assert.match(script.scenes.at(-1)?.narration ?? "", /xoobay\.com/);
  assert.equal(new Set(script.scenes.map((scene) => scene.narration.toLowerCase())).size, script.scenes.length);
  for (const scene of script.scenes) {
    assert.ok((scene.caption ?? "").split(/\s+/).filter(Boolean).length <= 8);
    assert.equal(scene.caption?.includes("Zoo"), false);
  }
  assert.match(speakForTts(script.scenes.map((scene) => scene.narration).join(" ")), /Zoo Bay/);
  for (const scene of script.scenes.slice(0, -1)) {
    assert.equal((scene.narration.match(/[.!?]/g) ?? []).length, 1);
  }
  const friendly = englishExplainer({
    sourceType: "url",
    language: "en",
    style: "friendly",
    outline: {
      url: "https://www.xootour.com/",
      title: "XOOTOUR",
      description: "Plan a trip.",
      headings: ["XOOTOUR", "Trending cities", "AI itineraries"],
    },
  });
  assert.match(friendly.scenes[0]?.narration ?? "", /^XOOTOUR\.$/);
  assert.equal(musicDuck.underSpeechDb, -18);
  assert.equal(explainerTune.loudnessLufs, -14);
  assert.equal(maxVideoSeconds("pack1"), 60);
  assert.equal(maxVideoSeconds("pack3"), 60);
  assert.equal(maxVideoSeconds("pack6"), 90);
  const long = {
    provider: "template",
    versions: [
      {
        title: "Long",
        language: "en" as const,
        scenes: [{ id: "s", narration: "word ".repeat(180), caption: "c", zoom: true }],
        endCard: { headline: "h", url: "https://example.com", contact: "a@example.com", logoText: "X" },
      },
    ],
  };
  assert.equal(scriptFitsLimit(long, 60).ok, false);
  assert.equal(scriptFitsLimit(long, 90).ok, true);
  assert.equal(durationBand(60).targetMin, 60);
  assert.equal(durationBand(60).targetMax, 70);
  assert.equal(durationBand(60).allowedMax, 70);
  assert.equal(durationBand(90).targetMin, 90);
  assert.equal(durationBand(90).targetMax, 120);
  assert.equal(durationBand(90).allowedMax, 120);
  const headroom = {
    provider: "template",
    versions: [
      {
        title: "Headroom",
        language: "en" as const,
        scenes: [{ id: "s", narration: "word ".repeat(156), caption: "c", zoom: true }],
        endCard: { headline: "h", url: "https://example.com", contact: "a@example.com", logoText: "X" },
      },
    ],
  };
  assert.equal(scriptFitsLimit(headroom, 60).ok, true);
  assert.equal(tierForDuration(63, "pack1"), "pack1");
  assert.equal(tierForDuration(70, "pack1"), "pack1");
  assert.equal(tierForDuration(71, "pack1"), "pack6");
  assert.equal(tierForDuration(40, "pack1"), "pack1");
  assert.equal(tierForDuration(100, "pack6"), "pack6");
  assert.equal(tierForDuration(121, "pack6"), null);
  assert.equal(explainerTune.truePeakDb, -1);
  for (const track of musicCatalog) {
    assert.equal(existsSync(fileURLToPath(new URL(`../public${track.previewPath}`, import.meta.url))), true);
    assert.match(track.licenseType, /CC0/);
    assert.match(track.licenseUrl, /^https:\/\/archive\.org\/download\/freepd\//);
  }
});
