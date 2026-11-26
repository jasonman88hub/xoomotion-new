import type { HTTPRequest } from "puppeteer-core";
import { outlineFromExtracted, isBrowserChallenge } from "@/lib/script/outline";
import type { PageOutline } from "@/lib/script/types";
import { assertPublicHttpUrl, browserRequestAllowed } from "@/lib/url-guard";
import { launchBrowser } from "@/worker/browser";

const browserUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export async function readPageWithChromium(url: string): Promise<{ outline: PageOutline; screenshot: Buffer }> {
  await assertPublicHttpUrl(url);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setUserAgent({ userAgent: browserUserAgent });
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      void allowOrAbort(request);
    });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page
      .waitForFunction(
        () => {
          const text = document.body?.innerText ?? "";
          const challenged = /Just a moment|Checking your browser|cf-browser-verification|challenge-platform/i.test(text);
          return !challenged && text.trim().length > 40;
        },
        { timeout: 12000 },
      )
      .catch(() => undefined);
    const finalUrl = page.url();
    await assertPublicHttpUrl(finalUrl);
    const extracted = await page.evaluate(() => {
      const description =
        document.querySelector('meta[name="description"]')?.getAttribute("content") ??
        document.querySelector('meta[property="og:description"]')?.getAttribute("content") ??
        "";
      const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
        .map((node) => (node.textContent ?? "").replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 8);
      const text = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 4000);
      return { title: document.title ?? "", description, headings, text };
    });
    if (isBrowserChallenge(`${extracted.title}\n${extracted.text}`)) {
      throw new Error(`Could not read ${url} (browser check)`);
    }
    const screenshot = Buffer.from(await page.screenshot({ type: "png" }));
    await page.close();
    const outline = outlineFromExtracted({ ...extracted, url: finalUrl });
    if (outline.headings.length === 0 && outline.title === finalUrl) {
      throw new Error(`Could not read ${url}`);
    }
    return { outline, screenshot };
  } finally {
    await browser.close();
  }
}

async function allowOrAbort(request: HTTPRequest) {
  try {
    const allowed = await browserRequestAllowed(request.url());
    if (allowed) await request.continue();
    else await request.abort();
  } catch {
    await request.abort().catch(() => undefined);
  }
}
