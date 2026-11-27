import assert from "node:assert/strict";
import { test } from "node:test";
import { extendNarration, faithfulProof, keepGroundedFacts, outsideQuote, refuseFailedScript, scriptProblems, speakabilityIssues } from "@/lib/script/pipeline";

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

test("a beat cannot add a claim word that its quote does not contain", () => {
  assert.ok(outsideQuote(
    "XOOER offers a free audit that requires no credit card, allowing brands to assess their AI visibility risk-free.",
    "Free audit. No credit card required.",
  ).includes("risk-free"));
  assert.ok(outsideQuote(
    "The AI site builder creates GEO-native websites tailored for optimal search engine performance.",
    "AI Site Builder for GEO-native websites.",
  ).some((word) => word === "tailored" || word === "optimal"));
  assert.ok(outsideQuote("Answers are cited by search engines.", "Answers are cited by AI engines.").includes("search"));
  assert.ok(outsideQuote("企业可快速搭建 GEO 原生官网。", "GEO 原生官网").includes("快速"));
  const local = outsideQuote("A page went from invisible to #1 locally in 15 days.", "15 天，从 AI 世界查无此人到周浦口碑第一");
  assert.ok(local.includes("locally") || local.includes("page"));
});

test("a pasted headline is not speakable, and the repair stays inside the quote", () => {
  assert.ok(speakabilityIssues("The zero-click era. More and more searches end inside the AI's answer.").includes("headline"));
  assert.ok(speakabilityIssues("Asking ChatGPT, Perplexity, and Doubao what the best option is, XOOER measures your visibility.").includes("dangling modifier"));
  assert.ok(speakabilityIssues("AI Site Builder · GEO-Native Websites A New Generation of Websites Built to Get Cited.").includes("middle dot"));
  assert.ok(speakabilityIssues("AI 自建站 · GEO 原生官网，为被 AI 引用而生。").includes("middle dot"));
  assert.ok(speakabilityIssues("自助平台 or 全程托管，成本更低。").includes("Latin or"));
  const spoken = [
    "In the zero-click era, more and more searches end inside the AI's answer, and users never click through to your website.",
    "When you ask ChatGPT, Perplexity, and Doubao what the best option is, XOOER measures your visibility across 10 major AI platforms.",
    "The AI Site Builder is for GEO-native websites, a new generation of websites built to get cited.",
    "You can have full control at lower cost with the self-serve platform, or worry-free with predictable results, fully managed by our expert team.",
  ];
  const quotes = [
    "The zero-click era More and more searches end inside the AI's answer — users never click through to your website.",
    "asking ChatGPT, Perplexity, and Doubao what's the best option — XOOER measures your visibility across 10 major AI platforms",
    "AI Site Builder · GEO-Native Websites A New Generation of Websites Built to Get Cited",
    "Self-serve or fully managed Full control at lower cost with the self-serve platform, or worry-free with predictable results — fully managed by our expert team",
  ];
  spoken.forEach((line, index) => {
    assert.deepEqual(speakabilityIssues(line), []);
    assert.deepEqual(outsideQuote(line, quotes[index] ?? ""), []);
  });
  const zh = "用自助平台，自主掌控、成本更低。交给我们专家团队全程托管，省心省力、结果确定。";
  assert.deepEqual(speakabilityIssues(zh), []);
  assert.deepEqual(outsideQuote(zh, "自助平台 or 全程托管 自主掌控、成本更低，用自助平台 or 省心省力、结果确定，交给我们专家团队全程托管。"), []);
});

test("proof lines keep 14 days, 周浦, and the page's industry wording", () => {
  const zh = "新材料行业 14 天，从 AI 世界查无此人到全国前三 上海某新材料厂家。K12 教育 15 天，从 AI 世界查无此人到周浦口碑第一 深耕上海周浦的升学辅导机构。";
  assert.match(faithfulProof(zh, "zh") ?? "", /14 天/);
  assert.match(faithfulProof(zh, "zh") ?? "", /全国前三/);
  const fifteen = "15 天，从 AI 世界查无此人到周浦口碑第一 深耕上海周浦十余载的升学辅导机构";
  assert.match(faithfulProof(fifteen, "zh") ?? "", /周浦口碑第一/);
  assert.match(faithfulProof(fifteen, "zh") ?? "", /升学辅导/);
  const en = "From invisible to national top 3 in 14 days. A Shanghai advanced-materials maker. A tutoring institution in Shanghai's Zhoupu district won the top local AI-search recommendation in 15 days.";
  assert.match(faithfulProof(en, "en") ?? "", /14 days/);
  assert.match(faithfulProof(en, "en") ?? "", /advanced-materials/);
  const local = "A tutoring institution with 10+ years in Shanghai's Zhoupu district. In 15 days it won the top local AI-search recommendation.";
  const spoken = faithfulProof(local, "en") ?? "";
  assert.match(spoken, /Zhoupu/);
  assert.match(spoken, /15 days/);
  assert.doesNotMatch(spoken, /a page/i);
});

test("a short narration grows from an unused sentence and does not restate a line", () => {
  const outline = {
    url: "https://www.example.com/",
    title: "Harbour",
    description: "",
    headings: [],
    capture: [
      "The audit is free, with no credit card.",
      "Hong Kong clerks file a separate dawn log before the noon bell rings today.",
    ],
  };
  const lines = ["The audit is free, with no credit card."];
  const longer = extendNarration(outline, "en", lines, 60);
  assert.equal(longer.filter((line) => /audit is free, with no credit card/i.test(line)).length, 1);
  assert.ok(longer.some((line) => /Hong Kong clerks file/.test(line)));
  assert.ok(longer.length > lines.length);
});
