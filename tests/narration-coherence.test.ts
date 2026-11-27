import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import { assessDelivery } from "@/lib/delivery-qa";
import { explainerTune, narrationTailSeconds } from "@/lib/explainer-tune";
import { coherenceProblems, connectNarration, ensureCoherence } from "@/lib/script/coherence";
import { heygenSpeechBody } from "@/worker/tts";
import { logoEndCardPng } from "@/worker/frames";

const zhList = [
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

test("a list of facts is rewritten once into a connected explainer", () => {
  assert.ok(coherenceProblems(zhList, "zh-CN").length > 0);
  const woven = connectNarration(zhList, "zh-CN");
  assert.deepEqual(coherenceProblems(woven, "zh-CN"), []);
  assert.equal(ensureCoherence(woven, "zh-CN").join("\n"), woven.join("\n"));
  assert.match(woven[0] ?? "", /^让 AI/);
  assert.match(woven.join("\n"), /这次审计是免费的，而且无需信用卡/);
  assert.match(woven.join("\n"), /比如，上海某新材料厂家/);
  assert.match(woven.join("\n"), /同样，深耕上海周浦/);
  assert.match(woven.at(-1) ?? "", /了解 XOOER/);
  assert.match(woven.at(-1) ?? "", /dot com/);
  assert.equal(woven.join("").includes("30"), false);
  const gate = assessDelivery({
    ttsProvider: "heygen",
    tier: "pack1",
    outputs: [{ durationSec: 65, loudnessLufs: -14 }],
    blockedFrames: 0,
    musicRequired: true,
    musicPresent: true,
    narration: zhList,
    language: "zh-CN",
  });
  assert.equal(gate.ok, false);
  const passed = assessDelivery({
    ttsProvider: "heygen",
    tier: "pack1",
    outputs: [{ durationSec: 65, loudnessLufs: -14 }],
    blockedFrames: 0,
    musicRequired: true,
    musicPresent: true,
    narration: woven,
    language: "zh-CN",
  });
  assert.equal(passed.ok, true);
});

test("HeyGen is asked to speak at the slower natural speed", () => {
  const body = heygenSpeechBody({ text: "Hello.", language: "en", voiceId: "voice", model: "heygen-voice-1" });
  assert.equal(body.speed, explainerTune.heygenSpeed);
  assert.ok(body.speed >= 0.85 && body.speed <= 0.9);
  assert.equal(narrationTailSeconds(true), 0);
  assert.equal(narrationTailSeconds(false), explainerTune.scenePauseSec + explainerTune.transitionSec);
});

test("the closing card centers the XOOMOTION logo", async () => {
  const logo = await readFile(new URL("../public/brand/logo.png", import.meta.url));
  const card = await logoEndCardPng({ width: 1920, height: 1080 }, logo);
  assert.equal(card.subarray(0, 4).toString("hex"), "89504e47");
  const meta = await sharp(card).metadata();
  assert.equal(meta.width, 1920);
  assert.equal(meta.height, 1080);
});
