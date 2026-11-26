import { existsSync } from "node:fs";
import puppeteer, { type Browser } from "puppeteer-core";
import { readEnv } from "@/lib/env";

export function chromePath() {
  const candidates = [
    readEnv("CHROME_PATH"),
    "/usr/local/bin/google-chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter((value): value is string => Boolean(value));
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("Chrome or Chromium was not found. Set CHROME_PATH.");
  return found;
}

export function launchBrowser() {
  return puppeteer.launch({
    executablePath: chromePath(),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--font-render-hinting=none"],
  });
}

export async function screenshotPage(
  browser: Browser,
  url: string,
  options: { width: number; height: number; focusText?: string; selector?: string },
) {
  const page = await browser.newPage();
  await page.setViewport({ width: options.width, height: options.height, deviceScaleFactor: 1 });
  await page.setUserAgent({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });
  await page.setExtraHTTPHeaders({ "accept-language": "en-US,en;q=0.9" });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 35000 });
  const text = await page.evaluate(() => document.body?.innerText ?? "");
  if (/sorry,\s*you have been blocked|you are unable to access|cloudflare ray id|attention required/i.test(text)) {
    await page.close();
    return { png: Buffer.alloc(0), box: null, blocked: true as const };
  }
  const box = await page.evaluate(
    (focusText, selector) => {
      const selectors = (selector ?? "").split(",").map((item) => item.trim()).filter(Boolean);
      let element: Element | null = null;
      for (const item of selectors) {
        element = document.querySelector(item);
        if (element) break;
      }
      if (!element && focusText) {
        const nodes = Array.from(document.querySelectorAll("h1,h2,h3,p,section"));
        element = nodes.find((node) => (node.textContent ?? "").includes(focusText)) ?? null;
      }
      if (!element) return null;
      element.scrollIntoView({ block: "center", inline: "nearest" });
      const rect = element.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return null;
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    },
    options.focusText ?? "",
    options.selector ?? "",
  );
  const png = Buffer.from(await page.screenshot({ type: "png" }));
  await page.close();
  return { png, box, blocked: false as const };
}
