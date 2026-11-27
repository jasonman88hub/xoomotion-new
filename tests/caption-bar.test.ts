import assert from "node:assert/strict";
import { test } from "node:test";
import { captionCues } from "@/lib/script/caption-sync";
import { pauseToLand, playbackSeconds } from "@/lib/script/fit-timing";

const clipped = "XOOER（数尔）是跨境 GEO 平台：衡量并提升品牌在 ChatGPT、Gemini、Perplexity 以及豆包、DeepSeek 等中外 AI 中被推荐的情况。";

test("a long mixed caption is split so no line can overflow the bar", () => {
  const cues = captionCues(clipped, 12, "zh-CN");
  assert.ok(cues.length > 1);
  for (const cue of cues) {
    assert.ok(cue.text.split("\n").length <= 2);
    for (const line of cue.text.split("\n")) {
      assert.equal(line.startsWith("tGPT"), false, line);
      assert.equal(line.endsWith("Cha"), false, line);
      assert.equal(line.endsWith("Perp"), false, line);
      assert.equal(line.startsWith("lexity"), false, line);
    }
  }
  const joined = cues.map((cue) => cue.text.replace(/\n/g, "")).join("");
  assert.match(joined, /ChatGPT/);
  assert.match(joined, /Perplexity/);
  assert.match(joined, /DeepSeek/);
});

test("a 70 second English cut tightens pauses into the 66-68 second band", () => {
  const speech = 60.2;
  const scenes = 9;
  const full = playbackSeconds(speech, scenes, 0.5, 0.4);
  assert.ok(full > 68 && full <= 70.2);
  const pause = pauseToLand({
    speechSeconds: speech,
    sceneCount: scenes,
    transitionSec: 0.4,
    floorSeconds: 60,
    aimSeconds: 67,
    pauseSec: 0.5,
  });
  assert.ok(pause < 0.5);
  const landed = playbackSeconds(speech, scenes, pause, 0.4);
  assert.ok(landed >= 66 && landed <= 68, String(landed));
  const short = playbackSeconds(50, 8, 0.5, 0.4);
  assert.ok(short < 67);
  assert.equal(
    pauseToLand({
      speechSeconds: 50,
      sceneCount: 8,
      transitionSec: 0.4,
      floorSeconds: 60,
      aimSeconds: 67,
      pauseSec: 0.5,
    }),
    0.5,
  );
});
