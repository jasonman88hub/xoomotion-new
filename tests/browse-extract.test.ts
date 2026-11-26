import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { launchBrowser, screenshotPage } from "@/worker/browser";
import { extractLoadedPage, openWorkerPage } from "@/worker/browse-page";

const fixture = path.join(process.cwd(), "tests/fixtures/browse-page.html");

test("tsx keepNames extraction reads a local page in Chromium", { timeout: 60_000 }, async () => {
  assert.match(extractLoadedPage.toString(), /__name\(/);
  const html = await readFile(fixture, "utf8");
  const browser = await launchBrowser();
  try {
    const page = await openWorkerPage(browser);
    await page.goto(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`, {
      waitUntil: "domcontentloaded",
      timeout: 15_000,
    });
    const extracted = await extractLoadedPage(page);
    assert.equal(extracted.title, "XOOER local");
    assert.equal(extracted.description, "A cross-border GEO platform for AI recommendations.");
    assert.deepEqual(extracted.headings, ["XOOER", "Morning visibility"]);
    assert.ok(extracted.nav.includes("Product"));
    assert.ok(extracted.nav.includes("Free audit"));
    assert.ok(extracted.sections.some((line) => line.includes("Morning visibility") && line.includes("ten platforms")));
    assert.ok(extracted.footer.includes("Hong Kong"));
    assert.match(extracted.text, /ten platforms/);
    await page.close();

    const shot = await screenshotPage(browser, pathToFileURL(fixture).href, {
      width: 1280,
      height: 720,
      selector: "h2",
      focusText: "Morning",
    });
    assert.equal(shot.blocked, false);
    assert.ok(shot.png.length > 1000);
    assert.ok(shot.box && shot.box.width > 8 && shot.box.height > 8);
  } finally {
    await browser.close();
  }
});
