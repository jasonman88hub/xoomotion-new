import assert from "node:assert/strict";
import { test } from "node:test";
import { keepGroundedFacts, refuseFailedScript, scriptProblems } from "@/lib/script/pipeline";

const glued = [
  "XOOER（数尔）是跨境 GEO 平台：衡量并提升品牌在 ChatGPT、Gemini、Perplexity.",
  "免费审计 免费 · 无需信用卡 · 覆盖 10 个 AI 模型 AI 自建站 · GEO 原生官网.",
  "让 10 大 AI 引擎更容易读懂你、引用你、推荐你.",
  "See XOOER for 衡量并提升品牌在 chatgpt at xooer.com.",
];

test("a glued raw-page script is refused", () => {
  const problems = scriptProblems(glued, "XOOER 是跨境 GEO 平台。免费审计，无需信用卡。", "XOOER 是跨境 GEO 平台。", 60);
  assert.ok(problems.length > 0);
  assert.throws(() => refuseFailedScript(glued, "XOOER 是跨境 GEO 平台。免费审计，无需信用卡。", "", 60));
});

test("a fact quote must be in the source, and two day counts cannot share a fact", () => {
  const source = "Get a free audit. No credit card required. In 14 days a brand reached the top 3. 15 天成为周浦口碑第一。";
  const kept = keepGroundedFacts(
    [
      { id: "a", spoken: "The audit is free.", quote: "Get a free audit.", subject: "audit", qualifiers: ["free"] },
      { id: "b", spoken: "Brands moved in 14 or 30 days.", quote: "In 14 days a brand reached the top 3.", subject: "brand", qualifiers: ["14", "30"] },
      { id: "c", spoken: "Invented award.", quote: "This sentence is not on the page.", subject: "brand", qualifiers: [] },
    ],
    source,
  );
  assert.equal(kept.length, 1);
  assert.equal(kept[0]?.id, "a");
});
