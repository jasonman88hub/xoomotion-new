import type { Browser, HTTPRequest, Page } from "puppeteer-core";
import { isBlockedCapture } from "@/lib/block-page";
import { readEnv } from "@/lib/env";
import { explainerTune } from "@/lib/explainer-tune";
import { MAX_VIDEO_SECONDS } from "@/lib/pricing";
import { outlineFromExtracted } from "@/lib/script/outline";
import type { PageOutline, VideoLanguage } from "@/lib/script/types";
import { assertPublicHttpUrl, browserRequestAllowed } from "@/lib/url-guard";
import { brandWord, coverDomain, hexColor, type CapturedBrand } from "@/lib/cover";
import { installEvaluateNameShim, launchBrowser } from "@/worker/browser";
import { fetchBestLogo } from "@/worker/page-logo";
import { isNavigationTimeout } from "@/worker/pace";
import { collectSitePages, type NavLink } from "@/worker/site-links";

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
 * One Chromium session reads the landing page, then up to three same-site nav
 * pages, and stops when the script generator can fill the tier. The render step
 * does not open the site again.
 */
export async function readPageWithChromium(
  url: string,
  pause: (ms: number) => Promise<void> = sleep,
  options?: { maxSeconds?: number; language?: VideoLanguage },
): Promise<{ outline: PageOutline; screenshots: Buffer[]; visited: string[]; brand: CapturedBrand | null }> {
  await assertPublicHttpUrl(url);
  const browser = await launchBrowser();
  const screenshots: Buffer[] = [];
  let brand: CapturedBrand | null = null;
  let landing = true;
  try {
    const site = await collectSitePages({
      startUrl: url,
      maxSeconds: options?.maxSeconds ?? MAX_VIDEO_SECONDS,
      language: options?.language ?? "en",
      pause: () => pause(browserActionDelayMs()),
      allow: (target) => assertPublicHttpUrl(target).then(() => undefined),
      read: async (target) => {
        const captureLogo = landing;
        landing = false;
        const pass = await readSitePage(browser, url, target, pause, screenshots, captureLogo);
        if (captureLogo && pass.brand) brand = pass.brand;
        return { blocked: pass.blocked, outline: pass.outline, links: pass.links };
      },
    });
    return { outline: site.outline, screenshots, visited: site.visited, brand };
  } finally {
    await browser.close();
  }
}

async function readSitePage(
  browser: Browser,
  startUrl: string,
  target: string,
  pause: (ms: number) => Promise<void>,
  screenshots: Buffer[],
  captureLogo: boolean,
) {
  let pass = await readWithNavigationRetry((timeoutMs) => readPass(browser, target, pause, timeoutMs, captureLogo), pause);
  if (pass.blocked && target === startUrl) {
    await pause(browserActionDelayMs() * explainerTune.browserRetryDelays);
    pass = await readPass(browser, target, pause, 30_000, captureLogo);
  }
  if (pass.blocked || isBlockedCapture(pass.text)) {
    return { blocked: true, outline: null, links: [] as NavLink[], brand: null };
  }
  const outline = outlineFromExtracted({ ...pass.extracted, url: pass.finalUrl });
  if (target === startUrl && outline.headings.length === 0 && outline.title === pass.finalUrl) {
    throw new Error(`Could not read ${target}`);
  }
  screenshots.push(...pass.screenshots);
  const brand = captureLogo
    ? {
        logo: pass.logo,
        color: hexColor(pass.extracted.themeColor),
        name: brandWord(pass.extracted.siteName || pass.extracted.title || ""),
        domain: coverDomain(pass.finalUrl),
      }
    : null;
  return { blocked: false, outline, links: pass.extracted.links, brand };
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
  captureLogo: boolean,
) {
  const page = await openWorkerPage(browser);
  try {
    return await walkPage(page, url, pause, timeoutMs, captureLogo);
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

async function walkPage(page: Page, url: string, pause: (ms: number) => Promise<void>, timeoutMs: number, captureLogo: boolean) {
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
    return { blocked: true, text, extracted, finalUrl, screenshots: [] as Buffer[], logo: null as Buffer | null };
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
      return { blocked: true, text: slice, extracted, finalUrl, screenshots, logo: null as Buffer | null };
    }
    screenshots.push(Buffer.from(await page.screenshot({ type: "png" })));
  }
  const logo = captureLogo ? await fetchBestLogo(page, extracted.logos) : null;
  return { blocked: false, text, extracted, finalUrl, screenshots, logo };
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
    const links = Array.from(document.querySelectorAll("nav a[href], header a[href]"))
      .map((node) => ({
        text: clean(node.textContent),
        href: node instanceof HTMLAnchorElement ? node.href : (node.getAttribute("href") ?? ""),
      }))
      .filter((link) => link.href.length > 1)
      .slice(0, 32);
    const absolute = (href: string | null | undefined) => {
      if (!href) return "";
      try {
        return new URL(href, document.baseURI).href;
      } catch {
        return "";
      }
    };
    const logos = Array.from(document.querySelectorAll("link[rel]"))
      .map((node) => ({
        rel: (node.getAttribute("rel") ?? "").toLowerCase(),
        href: node instanceof HTMLLinkElement ? node.href : absolute(node.getAttribute("href")),
        sizes: node.getAttribute("sizes") ?? "",
      }))
      .filter((item) => /icon|apple-touch/.test(item.rel) && item.href.length > 1);
    const og = document.querySelector('meta[property="og:image"]')?.getAttribute("content");
    if (og) logos.push({ rel: "og:image", href: absolute(og), sizes: "" });
    const headerImg = document.querySelector("header img, img.logo, img[alt*='logo' i], a[class*='logo' i] img");
    if (headerImg instanceof HTMLImageElement && headerImg.src) {
      logos.push({ rel: "header", href: headerImg.currentSrc || headerImg.src, sizes: "" });
    }
    const themeColor = document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? "";
    const siteName =
      document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") ??
      document.querySelector("meta[name='application-name']")?.getAttribute("content") ??
      "";
    return {
      title: document.title ?? "",
      description,
      headings,
      text,
      nav,
      sections,
      footer,
      links,
      logos: logos.filter((item) => item.href.length > 1).slice(0, 8),
      themeColor: clean(themeColor),
      siteName: clean(siteName),
    };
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
