import type { Browser, HTTPRequest, Page } from "puppeteer-core";
import { isBlockedCapture } from "@/lib/block-page";
import { readEnv } from "@/lib/env";
import { explainerTune } from "@/lib/explainer-tune";
import { outlineFromExtracted } from "@/lib/script/outline";
import type { PageOutline } from "@/lib/script/types";
import { assertPublicHttpUrl, browserRequestAllowed } from "@/lib/url-guard";
import { installEvaluateNameShim, launchBrowser } from "@/worker/browser";
import { isNavigationTimeout } from "@/worker/pace";

const browserUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const scrollStops = [0, 0.33, 0.66, 1];

export function browserActionDelayMs(
  base = configuredBrowserActionDelayMs(),
  random: () => number = Math.random,
) {
  const span = Math.round(base * explainerTune.browserJitterRatio);
  const jitter = Math.round((random() * 2 - 1) * span);
  return Math.max(0, base + jitter);
}

export function configuredBrowserActionDelayMs() {
  const raw = Number(readEnv("BROWSER_ACTION_DELAY_MS"));
  if (Number.isFinite(raw) && raw >= 0) return raw;
  return explainerTune.browserActionDelayMs;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One Chromium session reads the page and captures the frames the video will use.
 * The render step does not open the site again.
 */
export async function readPageWithChromium(
  url: string,
  pause: (ms: number) => Promise<void> = sleep,
): Promise<{ outline: PageOutline; screenshots: Buffer[] }> {
  await assertPublicHttpUrl(url);
  const browser = await launchBrowser();
  try {
    let pass = await readWithNavigationRetry((timeoutMs) => readPass(browser, url, pause, timeoutMs), pause);
    if (pass.blocked) {
      await pause(browserActionDelayMs() * explainerTune.browserRetryDelays);
      pass = await readPass(browser, url, pause, 30_000);
    }
    if (pass.blocked || isBlockedCapture(pass.text)) {
      throw new Error(`Could not read ${url} (blocked)`);
    }
    const outline = outlineFromExtracted({ ...pass.extracted, url: pass.finalUrl });
    if (outline.headings.length === 0 && outline.title === pass.finalUrl) {
      throw new Error(`Could not read ${url}`);
    }
    return { outline, screenshots: pass.screenshots };
  } finally {
    await browser.close();
  }
}

export async function readWithNavigationRetry<T>(
  read: (timeoutMs: number) => Promise<T>,
  pause: (ms: number) => Promise<void>,
) {
  try {
    return await read(30_000);
  } catch (error) {
    if (!isNavigationTimeout(error)) throw error;
    await pause(browserActionDelayMs() * explainerTune.browserRetryDelays);
    return await read(45_000);
  }
}

async function readPass(
  browser: Browser,
  url: string,
  pause: (ms: number) => Promise<void>,
  timeoutMs: number,
) {
  const page = await openWorkerPage(browser);
  try {
    return await walkPage(page, url, pause, timeoutMs);
  } finally {
    await page.close();
  }
}

export async function openWorkerPage(browser: Browser) {
  const page = await browser.newPage();
  await preparePage(page);
  return page;
}

async function preparePage(page: Page) {
  await installEvaluateNameShim(page);
  await page.setUserAgent({ userAgent: browserUserAgent });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.setExtraHTTPHeaders({
    "accept-language": "en-US,en;q=0.9",
    accept: "text/html,application/xhtml+xml",
  });
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    void allowOrAbort(request);
  });
}

async function walkPage(page: Page, url: string, pause: (ms: number) => Promise<void>, timeoutMs: number) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: timeoutMs });
  await page
    .waitForFunction(
      () => {
        const text = document.body?.innerText ?? "";
        return !/Just a moment|Checking your browser|cf-browser-verification|challenge-platform/i.test(text);
      },
      { timeout: 20000 },
    )
    .catch(() => undefined);
  await pause(browserActionDelayMs());
  const finalUrl = page.url();
  await assertPublicHttpUrl(finalUrl);
  const extracted = await extractLoadedPage(page);
  const text = `${extracted.title}\n${extracted.text}`;
  if (isBlockedCapture(text)) {
    return { blocked: true, text, extracted, finalUrl, screenshots: [] as Buffer[] };
  }
  const screenshots: Buffer[] = [];
  for (const stop of scrollStops) {
    await page.evaluate((fraction) => {
      const height = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: Math.round(height * fraction), behavior: "smooth" });
    }, stop);
    await pause(browserActionDelayMs());
    const slice = await page.evaluate(() => document.body?.innerText ?? "");
    if (isBlockedCapture(slice)) {
      return { blocked: true, text: slice, extracted, finalUrl, screenshots };
    }
    screenshots.push(Buffer.from(await page.screenshot({ type: "png" })));
  }
  return { blocked: false, text, extracted, finalUrl, screenshots };
}

export async function extractLoadedPage(page: Page) {
  return page.evaluate(() => {
    const description =
      document.querySelector('meta[name="description"]')?.getAttribute("content") ??
      document.querySelector('meta[property="og:description"]')?.getAttribute("content") ??
      "";
    const clean = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
    const seen = new Set<string>();
    const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
      .map((node) => clean(node.textContent))
      .filter((line) => {
        const key = line.toLowerCase();
        if (!line || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 24);
    const nav = Array.from(document.querySelectorAll("nav a, header a"))
      .map((node) => clean(node.textContent))
      .filter((line) => line.length > 1)
      .slice(0, 16);
    const sections = Array.from(document.querySelectorAll("h1, h2, h3"))
      .map((node) => {
        const next = node.nextElementSibling;
        const extra = next && /^(P|UL|OL)$/.test(next.tagName) ? clean(next.textContent) : "";
        return [clean(node.textContent), extra].filter(Boolean).join(". ");
      })
      .filter((line) => line.length > 1)
      .slice(0, 24);
    const footer = Array.from(document.querySelectorAll("footer p, footer li, footer a"))
      .map((node) => clean(node.textContent))
      .filter((line) => line.length > 1)
      .slice(0, 12);
    const text = clean(document.body?.innerText).slice(0, 8000);
    return { title: document.title ?? "", description, headings, text, nav, sections, footer };
  });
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
