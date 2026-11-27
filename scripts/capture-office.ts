import puppeteer, { type Page } from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const jobId = process.argv[2];
if (!jobId) throw new Error("style picker job id required");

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

async function clickLabel(page: Page, name: string) {
  const labels = await page.$$("label");
  for (const label of labels) {
    const text = String(await (await label.getProperty("textContent")).jsonValue());
    if (text.includes(name)) {
      await label.click();
      return;
    }
  }
  throw new Error(`Missing card ${name}`);
}

async function main() {
  await mkdir(out, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  page.on("pageerror", (error: unknown) => console.log("pageerror", error instanceof Error ? error.message : String(error)));
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await login(page, "demo@xoomotion.test", "Xoomotion-demo-1");

  await page.goto("http://127.0.0.1:43123/en/dashboard", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-dashboard-en-desktop");
  await page.goto("http://127.0.0.1:43123/en/dashboard/videos", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-videos-en-desktop");
  await page.goto("http://127.0.0.1:43123/en/dashboard/new", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-new-en-desktop");
  await page.goto("http://127.0.0.1:43123/en/dashboard/orders", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-orders-en-desktop");

  await page.goto(`http://127.0.0.1:43123/zh-CN/dashboard/jobs/${jobId}`, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#style-form");
  await clickLabel(page, "专业");
  await clickLabel(page, "讲故事");
  await page.waitForFunction("document.body.innerText.includes('2 种风格')");
  await shot(page, "xoomotion-style-picker-zh-CN-desktop");

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:43123/en/dashboard/jobs/${jobId}`, { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-style-picker-en-mobile");
  await page.goto("http://127.0.0.1:43123/en/dashboard", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-dashboard-en-mobile");

  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:43123/en/login", { waitUntil: "networkidle0", timeout: 60000 });
  const cookies = await page.cookies();
  await page.deleteCookie(...cookies);
  await login(page, "admin@xoomotion.test", "Xoomotion-admin-1");
  await page.goto("http://127.0.0.1:43123/en/admin", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-admin-en-desktop");
  await page.goto("http://127.0.0.1:43123/en/admin/orders", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-admin-orders-en-desktop");
  await page.goto("http://127.0.0.1:43123/en/admin/users", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-admin-users-en-desktop");
  await page.goto("http://127.0.0.1:43123/en/admin/jobs", { waitUntil: "networkidle0", timeout: 60000 });
  await shot(page, "xoomotion-admin-jobs-en-desktop");
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
