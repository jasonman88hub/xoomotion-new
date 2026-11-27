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

test("HeyGen speed is 12 percent slower than the measured zh render", () => {
  const lines = [
    "让 AI 主动推荐你的品牌，而不是你的对手。",
    "零点击时代，越来越多的搜索在 AI 的回答里就结束了，用户根本不会点进你的网站。",
    "免费审计，无需信用卡。",
    "问 ChatGPT、Perplexity、豆包，XOOER 检测你在 10 大 AI 平台的可见度。",
    "AI 自建站是为被 AI 引用而生的新一代 GEO 原生官网。",
    "用自助平台，自主掌控、成本更低。交给我们专家团队全程托管，省心省力、结果确定。",
    "一键发到自有站点与 18+ 外部渠道，URL 全程留痕。",
    "上海某新材料厂家，14 天，从 AI 世界查无此人到全国前三。",
    "深耕上海周浦的升学辅导机构，15 天，从 AI 世界查无此人到周浦口碑第一。",
    "了解 XOOER 数尔，xooer dot com。",
  ];
  assert.equal(explainerTune.heygenSpeed, 0.88);
  assert.equal(explainerTune.scenePauseSec, 0.5);
  const speech = lines.reduce((sum, line) => sum + estimateNarrationSeconds(line), 0);
  const slowed = (52.66 / explainerTune.heygenSpeed) * (80 / 65.6);
  assert.ok(Math.abs(speech - slowed) < 0.6, `speech estimate ${speech}`);
  const english = estimateNarrationSeconds("When you ask ChatGPT what the best option is, the measured answer stays on the page.");
  const beforeV3 = 16 / (2.6 * (61.03 / 52.66) * explainerTune.heygenSpeed);
  assert.ok(english > beforeV3, `calibrated english ${english} should run longer than ${beforeV3}`);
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
        scenes: [{ id: "s", narration: "word ".repeat(130), caption: "c", zoom: true }],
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
