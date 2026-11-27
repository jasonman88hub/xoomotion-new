import assert from "node:assert/strict";
import { test } from "node:test";
import { scriptRuleFailure } from "@/lib/script/beats";
import { dropUnsourcedFileNames, extendNarration } from "@/lib/script/pipeline";
import { lintNarration } from "@/lib/script/narration-lint";
import { salvageNarration, shapeSceneLines } from "@/lib/script/scene-lines";
import type { VideoScript } from "@/lib/script/types";

const enRefusal =
  'Line 6 has a clause that does not map to the source ("For example"). Drop the spin. Line 4 is 42 English words. Keep it to one idea, about 25 words. Line 6 is 33 English words. Keep it to one idea, about 25 words. Line 7 is not spoken narration: headline.';

const zhRefusal =
  'Line 1 adds a unsupported timing claim not in the source ("关键时刻"). Drop it. Line 1 blends a result the source does not state as one claim ("14天推荐首位"). Drop it. Line 1 attaches "14天" to "的回答里就结束了", which the source does not. Split them into separate sentences. Line 1 is 344 Chinese characters. Keep it to one idea, about 40 characters.';

test("spoken glue is not spin, and a blended result still is", () => {
  const source = "A Shanghai advanced-materials maker, from invisible to national top 3 in 14 days. 14 天，从 AI 世界查无此人到全国前三。15 天，从 AI 世界查无此人到周浦口碑第一。";
  const glue = lintNarration(
    ["For example, a Shanghai maker reached the national top 3 in 14 days.", "所以，你可以先做免费审计。"],
    "",
    source,
  );
  assert.equal(glue.fidelity.some((note) => /For example|所以/.test(note)), false);
  const blended = lintNarration(["有品牌 15 天拿下本地口碑第一。"], "", source);
  assert.ok(blended.fidelity.some((note) => note.includes("本地口碑第一")));
  const timing = lintNarration(["现在正是关键时刻。"], "", source);
  assert.ok(timing.fidelity.some((note) => note.includes("关键时刻")));
  const named = lintNarration(
    ["A Shanghai maker reached Google and Baidu in 14 days."],
    "",
    "A Shanghai advanced-materials maker, from invisible to national top 3 in 14 days.",
  );
  assert.ok(named.fidelity.some((note) => note.includes("Google")));
  const cited = lintNarration(
    ["Ask ChatGPT what the best option is."],
    "",
    "When you ask ChatGPT, Perplexity, and Doubao, XOOER measures 10 major AI platforms.",
  );
  assert.equal(cited.fidelity.some((note) => note.includes("ChatGPT")), false);
});

test("the v4 refusals are split or dropped instead of failing the script", () => {
  const english = [
    "AI recommends your competitor while your own brand is left out of the answer.",
    "In the zero-click era, searches end inside that answer and users never reach the site.",
    "The audit is free and no credit card is required before you start.",
    "When you ask ChatGPT, Perplexity, and Doubao what the best option is, XOOER measures visibility across 10 major AI platforms, and the same check covers the rest of the list, and the report stays on the page, and every platform is named in the result.",
    "The site builder makes a website that those answers can cite.",
    "For example, a materials maker reached the national top 3 in 14 days, and the story is longer than one idea, and the second half only repeats the same result.",
    "National top 3",
  ];
  const shaped = shapeSceneLines(english, "en");
  for (const line of shaped) {
    assert.ok(line.split(/\s+/).filter(Boolean).length <= 25, line);
    assert.equal(line.endsWith("."), true);
  }
  assert.equal(shaped.includes("National top 3"), false);
  assert.equal(
    shapeSceneLines(["XOOER | Cross-Border GEO Platform for China & Global AI."], "en").length,
    0,
  );
  assert.deepEqual(
    shapeSceneLines(["That means your brand could be invisible when people ask ChatGPT."], "en"),
    ["Your brand could be invisible when people ask ChatGPT."],
  );
  const extended = extendNarration(
    {
      url: "https://www.xooer.com/",
      title: "XOOER",
      description: "A brand page.",
      headings: [],
      capture: [
        "In the zero-click era, more and more searches end inside the AI answer and users never click through.",
        "XOOER | Cross-Border GEO Platform for China & Global AI.",
      ],
    },
    "en",
    ["Your brand can be invisible when people ask ChatGPT for a recommendation."],
    60,
  );
  assert.equal(extended.some((line) => line.includes("|")), false);
  const full = [
    "让 AI 主动推荐你的品牌，而不是你的对手。",
    "现在，越来越多用户在 AI 的回答里就结束搜索，根本不会点进你的网站。",
    "XOOER 能检测你在 10 大 AI 平台的可见度，并帮你成为它们引用的答案。",
    "了解 XOOER 数尔，请访问 xooer dot com。",
  ];
  const forced = extendNarration(
    {
      url: "https://www.xooer.com/zh-CN",
      title: "XOOER",
      description: "XOOER | Cross-Border GEO Platform for China & Global AI.",
      headings: [],
      capture: [
        ...full,
        "上海某教育机构在 15 天内拿到了本地 AI 搜索推荐的首位。",
      ],
    },
    "zh-CN",
    full,
    60,
    true,
  );
  assert.ok(forced.length > full.length);
  assert.equal(forced.some((line) => line.includes("|")), false);
  assert.ok(forced.some((line) => line.includes("15")));
  const saved = salvageNarration(shaped, enRefusal.split(/(?=Line \d)/).filter((part) => part.startsWith("Line")));
  assert.ok(saved.length > 0);
  assert.equal(saved.some((line) => line === "National top 3"), false);

  const chinese = [
    "零点击时代，越来越多的搜索在 AI 的回答里就结束了，用户根本不会点进你的网站，现在正是关键时刻，有品牌 14 天就到了推荐首位，免费审计不需要信用卡，自建站是为被引用而生的官网，一键发到很多渠道。",
    "了解 XOOER，请访问 xooer dot com。",
  ];
  const zhLines = shapeSceneLines(chinese, "zh-CN");
  for (const line of zhLines) {
    const han = [...line].filter((char) => /\p{Script=Han}/u.test(char)).length;
    assert.ok(han <= 40, line);
  }
  const timed = zhLines.findIndex((line) => line.includes("关键时刻"));
  const zhSaved = salvageNarration(zhLines, [`Line ${timed + 1} adds a unsupported timing claim not in the source ("关键时刻"). Drop it.`]);
  assert.equal(zhSaved.some((line) => line.includes("关键时刻")), false);
  assert.ok(zhSaved.some((line) => /dot com/.test(line)));
  assert.equal(enRefusal.includes("For example"), true);
  assert.equal(zhRefusal.includes("344 Chinese characters"), true);
});

test("a file name on the page can be spoken, and an upload name cannot", () => {
  const script = {
    title: "XOOER",
    language: "zh-CN" as const,
    scenes: [{ id: "s", narration: "页面提到 llms.txt。", caption: "c", zoom: false }],
    endCard: { headline: "X", url: "https://www.xooer.com/", contact: "a@b.c", logoText: "X" },
  } satisfies VideoScript;
  assert.equal(scriptRuleFailure(script, { url: "https://www.xooer.com/", title: "X", description: "See llms.txt", headings: [] }), null);
  assert.equal(
    scriptRuleFailure(
      { ...script, scenes: [{ id: "s", narration: "Open seed-deck.pptx today.", caption: "c", zoom: false }] },
      { url: "https://www.xooer.com/", title: "X", description: "A brand page.", headings: [] },
    ),
    "The narration speaks a file name.",
  );
  assert.deepEqual(
    dropUnsourcedFileNames(
      ["页面提到 llms.txt。", "不要打开 seed-deck.pptx。", "免费审计，无需信用卡。"],
      "See llms.txt on the site.",
    ),
    ["页面提到 llms.txt。", "免费审计，无需信用卡。"],
  );
});
