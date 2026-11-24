import puppeteer, { type Page } from "puppeteer-core";
import { mkdir } from "node:fs/promises";
import { getPrisma } from "@/lib/prisma";
import { loadEnv } from "@/scripts/load-env";

loadEnv();
const out = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  console.log(name);
}

async function login(page: Page, email: string) {
  await page.goto("http://127.0.0.1:43123/en/login", { waitUntil: "networkidle0", timeout: 60000 });
  await page.type("#email", email);
  await page.type("#password", "Xoomotion-demo-1");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: 60000 }),
    page.click("button[type=submit]"),
  ]);
}

async function main() {
  await mkdir(out, { recursive: true });
  const prisma = getPrisma();
  if (!prisma) throw new Error("no database");
  const jobs = await prisma.job.findMany({
    where: { status: "choosing", user: { email: { in: ["starter@xoomotion.test", "plus@xoomotion.test", "studio@xoomotion.test"] } } },
    include: { user: true },
  });
  const idFor = (email: string) => jobs.find((job) => job.user.email === email)?.id;
  await prisma.$disconnect();

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:43123/en#pricing", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForFunction("document.body.innerText.includes('Default template')");
  await shot(page, "xoomotion-pricing-en-desktop");
  await page.goto("http://127.0.0.1:43123/zh-CN#pricing", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForFunction("document.body.innerText.includes('默认模板')");
  await shot(page, "xoomotion-pricing-zh-CN-desktop");

  await login(page, "starter@xoomotion.test");
  await page.goto("http://127.0.0.1:43123/en/dashboard/new", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForFunction("document.body.innerText.includes('Upgrade to unlock')");
  await shot(page, "xoomotion-workspace-pack1-music-en-desktop");
  await page.goto(`http://127.0.0.1:43123/en/dashboard/jobs/${idFor("starter@xoomotion.test")}`, {
    waitUntil: "networkidle0",
    timeout: 60000,
  });
  await page.waitForFunction("document.body.innerText.includes('Upgrade to unlock')");
  await shot(page, "xoomotion-workspace-pack1-styles-en-desktop");

  const cookies = await page.cookies();
  await page.deleteCookie(...cookies);
  await login(page, "plus@xoomotion.test");
  await page.goto("http://127.0.0.1:43123/en/dashboard/new", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForFunction("document.body.innerText.includes('Upgrade to unlock')");
  await shot(page, "xoomotion-workspace-pack3-en-desktop");
  await page.goto(`http://127.0.0.1:43123/en/dashboard/jobs/${idFor("plus@xoomotion.test")}`, {
    waitUntil: "networkidle0",
    timeout: 60000,
  });
  await page.waitForFunction("document.body.innerText.includes('Choose what to render')");
  const plusStyles = String(await page.evaluate("document.body.innerText"));
  if (plusStyles.includes("Upgrade to unlock")) throw new Error("Plus user should be able to choose styles");
  await shot(page, "xoomotion-workspace-pack3-styles-en-desktop");

  await page.deleteCookie(...(await page.cookies()));
  await login(page, "studio@xoomotion.test");
  await page.goto("http://127.0.0.1:43123/en/dashboard/new", { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForFunction("document.body.innerText.includes('No music')");
  const studio = String(await page.evaluate("document.body.innerText"));
  if (studio.includes("Upgrade to unlock")) throw new Error("Studio user should have music unlocked");
  await shot(page, "xoomotion-workspace-pack6-en-desktop");
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
