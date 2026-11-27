import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import { explainerTune, narrationTailSeconds } from "@/lib/explainer-tune";
import { coherenceProblems, sanitizeNarration } from "@/lib/script/coherence";
import { heygenSpeechBody } from "@/worker/tts";
import { logoEndCardPng } from "@/worker/frames";

const v3English = [
  "Be the Brand AI Recommends — Not Your Competitor.",
  "So, in the zero-click era, more and more searches end inside the AI's answer, and users never click through to your website.",
  "Next, the audit is free, with no credit card.",
  "Next, when you ask ChatGPT, Perplexity, and Doubao what the best option is, XOOER measures your visibility across 10 major AI platforms.",
  "More importantly, the AI Site Builder is for GEO-native websites, a new generation of websites built to get cited.",
  "Then, you can have full control at lower cost with the self-serve platform, or worry-free with predictable results, fully managed by our expert team.。",
  "Then, one click to your own site and 18+ channels, every URL tracked.。",
  "For example, a Shanghai advanced-materials maker of PPS specialty films for new-energy, aerospace and hydrogen, from invisible to national top 3 in 14 days.",
  "So, see XOOER at xooer dot com.",
];

const natural = [
  "AI recommends your competitor while your brand stays out of the answer.",
  "In the zero-click era, the search ends inside that answer, and the visitor never reaches your site.",
  "XOOER starts with a free audit, and you do not need a credit card.",
  "Ask ChatGPT, Perplexity, or Doubao, and XOOER measures your visibility across 10 major AI platforms.",
  "The AI Site Builder makes a GEO-native website that those answers can cite.",
  "For example, a Shanghai materials maker reached the national top 3 in 14 days.",
  "Learn more about XOOER at xooer dot com.",
];

test("the v3 English script fails for connector stuffing, and a spoken paragraph does not", () => {
  const stuffed = coherenceProblems(v3English, "en");
  assert.ok(stuffed.some((problem) => /connector/.test(problem)));
  assert.ok(stuffed.some((problem) => /repeats the connector/.test(problem)));
  assert.ok(stuffed.some((problem) => /Chinese full stop/.test(problem)));
  assert.ok(stuffed.some((problem) => /close/.test(problem)));
  assert.deepEqual(coherenceProblems(natural, "en"), []);
  assert.equal(sanitizeNarration("Then, one click to your own site.。", "en"), "Then, one click to your own site.");
});

test("HeyGen is asked to speak at the slower natural speed", () => {
  const body = heygenSpeechBody({ text: "Hello.", language: "en", voiceId: "voice", model: "heygen-voice-1" });
  assert.equal(body.speed, explainerTune.heygenSpeed);
  assert.ok(body.speed >= 0.85 && body.speed <= 0.9);
  assert.equal(narrationTailSeconds(true), 0);
  assert.equal(narrationTailSeconds(false), explainerTune.scenePauseSec + explainerTune.transitionSec);
});

test("the closing card centers the XOOMOTION logo", async () => {
  const logo = await readFile(new URL("../public/brand/xoomotion-logo-horizontal-dark.svg", import.meta.url));
  const card = await logoEndCardPng({ width: 1920, height: 1080 }, logo);
  assert.equal(card.subarray(0, 4).toString("hex"), "89504e47");
  const meta = await sharp(card).metadata();
  assert.equal(meta.width, 1920);
  assert.equal(meta.height, 1080);
  const { data, info } = await sharp(card).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const index = (y * info.width + x) * 3;
      const field = data[index] === 7 && data[index + 1] === 17 && data[index + 2] === 31;
      if (field) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  assert.ok(maxX > minX, "the lockup is drawn");
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  assert.ok(Math.abs(centerX - info.width / 2) < 16);
  assert.ok(Math.abs(centerY - info.height / 2) < 16);
});
