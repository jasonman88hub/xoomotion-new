import assert from "node:assert/strict";
import { test } from "node:test";
import { projectedCutSeconds } from "@/lib/duration";
import { dropToFit, lineRole, measuredCutSeconds, type FitLine } from "@/lib/script/fit-audio";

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
