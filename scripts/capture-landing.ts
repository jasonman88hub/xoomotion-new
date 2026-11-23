import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";

async function main() {
  const out = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
  await mkdir(out, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  const shots: Array<[string, string, number, number]> = [
    ["xoomotion-landing-en-desktop", "http://127.0.0.1:43123/en", 1440, 900],
    ["xoomotion-landing-en-mobile", "http://127.0.0.1:43123/en", 390, 844],
    ["xoomotion-landing-zh-CN-desktop", "http://127.0.0.1:43123/zh-CN", 1440, 900],
    ["xoomotion-landing-zh-CN-mobile", "http://127.0.0.1:43123/zh-CN", 390, 844],
  ];
  for (const [name, url, width, height] of shots) {
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: "networkidle0", timeout: 60000 });
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    console.log(name);
  }
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:43123/en", { waitUntil: "networkidle0", timeout: 60000 });
  await page.screenshot({ path: `${out}/xoomotion-hero-en-desktop.png` });
  console.log("xoomotion-hero-en-desktop");
  await page.evaluate(() => document.querySelector("#demo")?.scrollIntoView({ block: "start" }));
  await new Promise((resolve) => setTimeout(resolve, 400));
  await page.screenshot({ path: `${out}/xoomotion-demo-en-desktop.png` });
  console.log("xoomotion-demo-en-desktop");
  await page.evaluate(() => document.querySelector("#pricing")?.scrollIntoView({ block: "start" }));
  await new Promise((resolve) => setTimeout(resolve, 300));
  await page.screenshot({ path: `${out}/xoomotion-pricing-en-desktop.png` });
  console.log("xoomotion-pricing-en-desktop");
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
