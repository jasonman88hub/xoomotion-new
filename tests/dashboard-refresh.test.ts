import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES } from "@/lib/locales";

test("source tabs switch in place and keep locale URLs for the first load", () => {
  const studio = readFileSync(new URL("../components/studio/create-studio.tsx", import.meta.url), "utf8");
  assert.match(studio, /role="tablist"/);
  assert.match(studio, /type="button"/);
  assert.match(studio, /history\.replaceState/);
  assert.doesNotMatch(studio, /dashboard\/new\?tab=/);
  const page = readFileSync(new URL("../app/[locale]/dashboard/new/page.tsx", import.meta.url), "utf8");
  assert.match(page, /query\.tab/);
  assert.match(page, /estimateTemplate=\{studio\.estimate\}/);
});

test("job pages poll status instead of forcing a full document refresh", () => {
  const page = readFileSync(new URL("../app/[locale]/dashboard/jobs/[id]/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /httpEquiv="refresh"/);
  assert.match(page, /JobStatusWatch/);
  const watch = readFileSync(new URL("../components/studio/job-status-watch.tsx", import.meta.url), "utf8");
  assert.match(watch, /\/api\/jobs\/\$\{jobId\}\/status/);
  assert.match(watch, /router\.refresh\(\)/);
  assert.doesNotMatch(watch, /location\.reload/);
  const route = readFileSync(new URL("../app/api/jobs/[id]/status/route.ts", import.meta.url), "utf8");
  assert.match(route, /userId: user\.id/);
});

test("rendering copy no longer tells people the page reloads", () => {
  assert.equal(
    getDictionary("en").job.rendering,
    "Making the video. Progress updates here until both files are ready.",
  );
  assert.match(getDictionary("zh-CN").job.rendering, /进度会在这里更新/);
  assert.doesNotMatch(getDictionary("zh-CN").job.rendering, /刷新/);
  assert.doesNotMatch(getDictionary("zh-TW").job.rendering, /重新整理/);
  for (const locale of LOCALES) {
    assert.equal(getDictionary(locale).job.rendering.trim().length > 0, true, locale);
  }
});
