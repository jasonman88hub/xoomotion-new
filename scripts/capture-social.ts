import { mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import puppeteer, { type Page } from "puppeteer-core";
import { hashPassword } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { createPrismaSocialStore } from "@/lib/social/prisma-store";
import { assertLocalDatabase, seedXooerPilot } from "@/lib/social/seed-pilot";
import { loadEnv } from "@/scripts/load-env";

loadEnv();

const base = process.env.SOCIAL_CAPTURE_BASE ?? "http://127.0.0.1:43123";
const out = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
const email = "social-preview@xoomotion.test";

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  console.log(name);
}

function assertIncludes(text: string, needle: string) {
  if (!text.includes(needle)) throw new Error(`Missing “${needle}”`);
}

async function main() {
  assertLocalDatabase(process.env.DATABASE_URL);
  await mkdir(out, { recursive: true });
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set");
  await seedXooerPilot(createPrismaSocialStore(prisma));
  const password = randomBytes(18).toString("base64url");
  await prisma.user.upsert({
    where: { email },
    update: { role: "superadmin", passwordHash: hashPassword(password), mustChangePassword: false, disabled: false, name: "Social preview" },
    create: {
      email,
      name: "Social preview",
      role: "superadmin",
      passwordHash: hashPassword(password),
      mustChangePassword: false,
      credits: 0,
    },
  });

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${base}/en/login`, { waitUntil: "networkidle0", timeout: 60000 });
  await page.type("#email", email);
  await page.type("#password", password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: 60000 }),
    page.click("button[type=submit]"),
  ]);

  await page.goto(`${base}/en/admin/social`, { waitUntil: "networkidle0", timeout: 60000 });
  let text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Social scheduling");
  assertIncludes(text, "Sandbox only");
  assertIncludes(text, "Publish switch");
  assertIncludes(text, "Off");
  assertIncludes(text, "@XOOER_GEO");
  assertIncludes(text, "@xooer_geo");
  assertIncludes(text, "xooergeo");
  assertIncludes(text, "Needs a Facebook Page");
  assertIncludes(text, "@xooergeo");
  assertIncludes(text, "XOOER GEO LAB");
  assertIncludes(text, "113793961");
  assertIncludes(text, "XOOER has no Facebook Page");
  assertIncludes(text, "Not attached");
  assertIncludes(text, "XOOER pilot draft");
  assertIncludes(text, "XOOER waiting for approval");
  await shot(page, "xoomotion-social-calendar");

  await page.goto(`${base}/en/admin/social/posts/post_xooer_calendar_draft`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  const title = await page.$eval("#title", (element) => (element as HTMLInputElement).value);
  const body = await page.$eval("#body", (element) => (element as HTMLTextAreaElement).value);
  assertIncludes(text, "Save draft");
  assertIncludes(title, "XOOER pilot draft");
  assertIncludes(body, "Sandbox draft for the XOOER calendar");
  assertIncludes(text, "needs a Facebook Page");
  await shot(page, "xoomotion-social-draft");

  await page.goto(`${base}/en/admin/social/posts/post_xooer_review/approval`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Approval records: 0");
  assertIncludes(text, "Two-factor is not registered");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: 60000 }),
    page.click("button[value=approve]"),
  ]);
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Approval stayed closed");
  await shot(page, "xoomotion-social-approval");

  await page.goto(`${base}/en/admin/social/audit`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "draft_created");
  assertIncludes(text, "approval_requested");
  assertIncludes(text, "append-only");
  await shot(page, "xoomotion-social-audit");

  await browser.close();
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Capture failed");
  process.exit(1);
});
