import assert from "node:assert/strict";
import { test } from "node:test";
import { writeWithRepairs } from "@/lib/script/repair-pass";

const drift = 'Line 3 attaches "无需信用卡" to "次审计", which the source does not. Split them into separate sentences.';

test("a grounding miss is sent back to the writer and the next draft is kept", async () => {
  const seen: string[][] = [];
  const result = await writeWithRepairs(
    async (problems) => {
      seen.push(problems);
      if (problems.length === 0) return ["让 AI 推荐你的品牌。", "零点击时代，搜索在回答里结束。", "这次审计是免费的，而且无需信用卡。"];
      return ["让 AI 推荐你的品牌。", "零点击时代，搜索在回答里结束。", "你可以先做免费审计。", "无需信用卡。"];
    },
    (lines) => (lines.some((line) => line.includes("次审计") && line.includes("无需信用卡")) ? [drift] : []),
    2,
  );
  assert.equal(result.problems.length, 0);
  assert.deepEqual(seen[1], [drift]);
  assert.equal(result.lines.some((line) => line.includes("次审计")), false);
});

test("two failed rewrites keep the validator issues", async () => {
  const result = await writeWithRepairs(
    async () => ["这次审计是免费的，而且无需信用卡。"],
    () => [drift],
    2,
  );
  assert.deepEqual(result.problems, [drift]);
});
