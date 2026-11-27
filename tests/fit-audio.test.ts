import assert from "node:assert/strict";
import { test } from "node:test";
import { projectedCutSeconds } from "@/lib/duration";
import { dropToFit, lineRole, measuredCutSeconds, rolesForLines, type FitLine } from "@/lib/script/fit-audio";

const v3 = [
  "Be the Brand AI Recommends — Not Your Competitor.",
  "So, in the zero-click era, more and more searches end inside the AI's answer, and users never click through to your website.",
  "Next, the audit is free, with no credit card.",
  "Next, when you ask ChatGPT, Perplexity, and Doubao what the best option is, XOOER measures your visibility across 10 major AI platforms.",
  "More importantly, the AI Site Builder is for GEO-native websites, a new generation of websites built to get cited.",
  "Then, you can have full control at lower cost with the self-serve platform, or worry-free with predictable results, fully managed by our expert team.",
  "Then, one click to your own site and 18+ channels, every URL tracked.",
  "For example, a Shanghai advanced-materials maker of PPS specialty films for new-energy, aerospace and hydrogen, from invisible to national top 3 in 14 days.",
  "So, see XOOER at xooer dot com.",
];

test("real audio that estimates at 65.6s and measures 80s drops low-priority lines, not the hook or the close", () => {
  const equal = v3.map((narration, index) => ({ narration, seconds: 1, ...lineRole(narration, index) }));
  const overhead = measuredCutSeconds(equal) - v3.length;
  const each = (80 - overhead) / v3.length;
  const measured: FitLine[] = equal.map((line) => ({ ...line, seconds: each }));
  assert.ok(Math.abs(measuredCutSeconds(measured) - 80) < 0.05);
  const dropped = new Set(dropToFit(measured, 70));
  const kept = measured.filter((_, index) => !dropped.has(index));
  assert.ok(measuredCutSeconds(kept) <= 70);
  assert.equal(kept[0]?.narration, v3[0]);
  assert.equal(kept.at(-1)?.narration, v3.at(-1));
  assert.equal(dropped.has(0), false);
  assert.equal(dropped.has(v3.length - 1), false);
  assert.ok(dropped.size > 0);
  assert.ok(projectedCutSeconds(kept.reduce((sum, line) => sum + line.seconds, 0), kept.length) <= 70);
});

test("a long Chinese cut keeps the product explanation and drops the second case study", () => {
  const lines = [
    "让 AI 主动推荐你的品牌，而不是你的对手。",
    "在零点击时代，越来越多用户在 AI 的回答里就结束了搜索。",
    "XOOER 检测你在 10 大 AI 平台的可见度，并帮你成为它们引用的答案。",
    "新一代 GEO 原生官网，为被 AI 引用而生。",
    "这样，10 大 AI 引擎更容易读懂你、引用你、推荐你。",
    "搜索正在消失，答案正在接管。",
    "如果 AI 没提到你，你就在决策的第一步就被排除。",
    "你可以选择自助平台，自主掌控、成本更低。",
    "或者交给我们的专家团队全程托管。",
    "一键发到自有站点与 18+ 外部渠道。",
    "上海某新材料厂家，深耕电子新能源。",
    "融入 XOOER GEO 后，14 天实现全国行业稳居前三。",
    "另一家上海教育机构，专注小升初。",
    "15 天内拿下本地 AI 搜索推荐首位。",
    "了解 XOOER 数尔，请访问 xooer dot com。",
  ];
  const roles = rolesForLines(lines);
  const equal = lines.map((narration, index) => ({ narration, seconds: 1, ...(roles[index] ?? { locked: false, priority: 3 }) }));
  const overhead = measuredCutSeconds(equal) - lines.length;
  const each = (120 - overhead) / lines.length;
  const measured: FitLine[] = equal.map((line) => ({ ...line, seconds: each }));
  const dropped = new Set(dropToFit(measured, 70));
  const kept = lines.filter((_, index) => !dropped.has(index));
  assert.equal(kept[0], lines[0]);
  assert.equal(kept.at(-1), lines.at(-1));
  assert.ok(kept.some((line) => line.includes("10 大 AI 平台")));
  assert.equal(kept.some((line) => line.includes("15 天")), false);
  assert.equal(kept.some((line) => line.includes("另一家")), false);
  assert.ok(measuredCutSeconds(measured.filter((_, index) => !dropped.has(index))) <= 70);
});
