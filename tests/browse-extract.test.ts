import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { launchBrowser, screenshotPage } from "@/worker/browser";
import { extractLoadedPage, openWorkerPage, readWithNavigationRetry } from "@/worker/browse-page";

const fixture = path.join(process.cwd(), "tests/fixtures/browse-page.html");

test("a navigation timeout is retried once, and other errors are not", async () => {
  const timeouts: number[] = [];
  const value = await readWithNavigationRetry(async (timeoutMs) => {
    timeouts.push(timeoutMs);
    if (timeouts.length === 1) throw new Error("Navigation timeout of 30000 ms exceeded");
    return "ok";
  }, async () => undefined);
  assert.equal(value, "ok");
  assert.deepEqual(timeouts, [30_000, 45_000]);
  await assert.rejects(
    () => readWithNavigationRetry(async () => {
      throw new Error("Could not read that page");
    }, async () => undefined),
    /Could not read that page/,
  );
});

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
    assert.equal(extracted.siteName, "XOOER");
    assert.equal(extracted.themeColor, "#0f766e");
    assert.equal(extracted.logos.some((logo) => logo.rel === "header" && logo.href.includes("xooer-logo.png")), true);
    assert.equal(extracted.logos.some((logo) => logo.rel.includes("apple-touch")), true);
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
