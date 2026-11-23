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
  await page.goto(url, { waitUntil: "networkidle2", timeout: 35000 });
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
  return { png, box };
}
