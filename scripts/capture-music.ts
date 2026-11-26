import puppeteer, { type Page } from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const out = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  console.log(name);
}

async function login(page: Page, email: string, password: string) {
  await page.goto("http://127.0.0.1:43123/en/login", { waitUntil: "networkidle0", timeout: 60000 });
  await page.type("#email", email);
  await page.type("#password", password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: 60000 }),
    page.click("button[type=submit]"),
  ]);
}

async function main() {
  await mkdir(out, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await login(page, "demo@xoomotion.test", "Xoomotion-demo-1");
  await page.goto("http://127.0.0.1:43123/en/dashboard/new", { waitUntil: "networkidle0", timeout: 60000 });
  const en = String(await page.evaluate("document.body.innerText"));
  if (!en.includes("Background music") || !en.includes("Random (auto)") || !en.includes("Arpent")) {
    throw new Error("English music picker missing");
  }
  await shot(page, "xoomotion-music-en-desktop");
  await page.goto("http://127.0.0.1:43123/zh-CN/dashboard/new", { waitUntil: "networkidle0", timeout: 60000 });
  const zh = String(await page.evaluate("document.body.innerText"));
  if (!zh.includes("背景音乐") || !zh.includes("随机（自动）") || !zh.includes("Arpent")) throw new Error("Chinese music picker missing");
  await shot(page, "xoomotion-music-zh-CN-desktop");
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:43123/en/dashboard/new", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-music-en-mobile");
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const cookies = await page.cookies();
  await page.deleteCookie(...cookies);
  await login(page, "admin@xoomotion.test", "Xoomotion-admin-1");
  await page.goto("http://127.0.0.1:43123/en/admin/music", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForFunction("document.body.innerText.includes('Music tracks')", { timeout: 60000 });
  const admin = String(await page.evaluate("document.body.innerText"));
  if (!admin.includes("music/tech/tech-arpent.mp3")) {
    throw new Error(`Admin music list missing. ${admin.slice(0, 400)}`);
  }
  await shot(page, "xoomotion-admin-music-en-desktop");
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
