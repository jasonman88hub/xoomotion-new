import puppeteer, { type Page } from "puppeteer-core";
import { mkdir } from "node:fs/promises";
import { getPrisma } from "@/lib/prisma";
import { loadEnv } from "@/scripts/load-env";

loadEnv();
const out = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
const base = "http://127.0.0.1:43123";

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name);
}

async function login(page: Page, email: string, password: string) {
  await page.goto(`${base}/en/login`, { waitUntil: "networkidle0", timeout: 60000 });
  await page.$eval("#email", (el) => {
    (el as HTMLInputElement).value = "";
  });
  await page.$eval("#password", (el) => {
    (el as HTMLInputElement).value = "";
  });
  await page.type("#email", email);
  await page.type("#password", password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: 60000 }),
    page.click("button[type=submit]"),
  ]);
}

function assertIncludes(text: string, needle: string, label: string) {
  if (!text.includes(needle)) throw new Error(`${label} missing “${needle}”`);
}

async function main() {
  await mkdir(out, { recursive: true });
  const prisma = getPrisma();
  if (!prisma) throw new Error("no database");
  const priya = await prisma.user.findUnique({ where: { email: "priya@harbor.test" } });
  const paused = await prisma.user.findUnique({ where: { email: "paused@xoomotion.test" } });
  const refund = await prisma.order.findUnique({ where: { stripeCheckoutSessionId: "seed_priya_refund" } });
  const paid = await prisma.order.findFirst({ where: { stripePaymentIntentId: "pi_seed_mina_0" } });
  if (!priya || !paused || !refund || !paid) throw new Error("seed fixtures missing");
  const filler = Array.from({ length: 18 }, (_, index) => ({
    email: "demo@xoomotion.test",
    planId: "pack1",
    amount: 990,
    currency: "usd",
    status: "paid",
    videosGranted: 1,
    stripeCheckoutSessionId: `cs_page_${index}`,
    stripePaymentIntentId: `pi_page_${index}`,
    paidAt: new Date(),
  }));
  await prisma.order.deleteMany({ where: { stripeCheckoutSessionId: { startsWith: "cs_page_" } } });
  await prisma.order.createMany({ data: filler });

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

  await page.goto(`${base}/en#pricing`, { waitUntil: "networkidle0", timeout: 60000 });
  let text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Payments opening soon", "en pricing");
  await shot(page, "xoomotion-payments-soon-en");
  await page.goto(`${base}/zh-TW#pricing`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "付款即將開放", "zh-TW pricing");
  await page.goto(`${base}/zh-CN#pricing`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "付款即将开放", "zh-CN pricing");

  for (const [locale, needle] of [
    ["en", "Payments are not open yet"],
    ["zh-CN", "付款尚未开放"],
    ["zh-TW", "付款尚未開放"],
  ] as const) {
    await page.goto(`${base}/${locale}/checkout/cancel?error=stripe`, { waitUntil: "networkidle0", timeout: 60000 });
    text = await page.evaluate(() => document.body.innerText);
    assertIncludes(text, needle, `${locale} stripe error`);
  }
  await shot(page, "xoomotion-checkout-error-zh-TW");
  await page.goto(`${base}/en/checkout/cancel?error=price`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "no Stripe price", "price error");
  await page.goto(`${base}/en/checkout/cancel?error=session`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "did not return a checkout link", "session error");

  await login(page, "paused@xoomotion.test", "Xoomotion-demo-1");
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "This account is disabled.", "disabled login");
  await shot(page, "xoomotion-disabled-login");

  await login(page, "admin@xoomotion.test", "Xoomotion-admin-1");
  await page.goto(`${base}/en/admin/users?q=paused`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Paused Account", "user search");
  assertIncludes(text, "Disabled", "disabled badge");
  await shot(page, "xoomotion-admin-users");

  await page.goto(`${base}/en/admin/users/${paused.id}?confirm=account`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Enable this account", "user detail");
  assertIncludes(text, "Credit ledger", "user ledger");
  await shot(page, "xoomotion-admin-user-detail");

  await page.goto(`${base}/en/admin/users/${priya.id}`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "refund", "priya ledger");
  assertIncludes(text, "Shortfall 2", "shortfall note");

  await page.goto(`${base}/en/admin/orders?status=refunded`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "pi_seed_priya_refund", "refunded payment id");
  assertIncludes(text, "Export CSV", "csv");
  assertIncludes(text, "already used", "shortfall on list");
  await shot(page, "xoomotion-admin-orders");

  await page.goto(`${base}/en/admin/orders`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Page 1 of 2", "pagination");
  await page.goto(`${base}/en/admin/orders?page=2`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Page 2 of 2", "page 2");

  const cookies = await page.cookies();
  const cookie = cookies.map((item) => `${item.name}=${item.value}`).join("; ");
  const csv = await fetch(`${base}/api/admin/orders/export?status=refunded`, { headers: { cookie } });
  const body = await csv.text();
  if (csv.status !== 200 || !body.includes("pi_seed_priya_refund") || !body.includes("re_seed_priya_refund")) {
    throw new Error(`csv export failed ${csv.status} ${body.slice(0, 180)}`);
  }

  await page.goto(`${base}/en/admin/orders/${paid.id}?confirm=refund`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "Confirm refund", "refund confirm");
  assertIncludes(text, "pi_seed_mina_0", "payment intent");
  await shot(page, "xoomotion-admin-order-refund");

  await page.goto(`${base}/en/admin/orders/${refund.id}`, { waitUntil: "networkidle0", timeout: 60000 });
  text = await page.evaluate(() => document.body.innerText);
  assertIncludes(text, "2 credit(s) from this order were already used", "refunded shortfall");

  await browser.close();
  await prisma.order.deleteMany({ where: { stripeCheckoutSessionId: { startsWith: "cs_page_" } } });
  await prisma.$disconnect();
  console.log("verified");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
