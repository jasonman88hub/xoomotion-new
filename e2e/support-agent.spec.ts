import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.E2E_BASE_URL;
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const out = "/opt/cursor/artifacts/support-agent";

test.skip(!base, "Set E2E_BASE_URL to run the support agent on a preview.");

test.beforeEach(async ({ page }) => {
  if (process.env.E2E_SHARE) await page.goto(process.env.E2E_SHARE, { waitUntil: "domcontentloaded" });
});

test("widget answers, falls back to a message, and lookup works", async ({ page }) => {
  test.setTimeout(240_000);
  await mkdir(out, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/en`);
  await expect(page.getByTestId("support-launcher")).toBeVisible();
  await page.screenshot({ path: `${out}/phone-en-closed.png` });
  const pricing = await ask(page, "How much does one video cost?");
  await page.screenshot({ path: `${out}/phone-en-open.png` });
  expect(pricing.text).toMatch(/9\.90/);
  expect(pricing.text).not.toMatch(/\[[^\]]+\]\(\//);
  await writeFile(`${out}/usage.json`, JSON.stringify({ pricing: pricing.usage, chinese: null }, null, 2));

  await page.goto(`${base}/zh-CN`);
  const chinese = await ask(page, "一条视频多少钱？");
  await page.screenshot({ path: `${out}/phone-zh-open.png` });
  expect(chinese.text).toMatch(/9\.90|价格|额度/);
  expect(chinese.text).toMatch(/英语/);
  expect(chinese.text).toMatch(/简体中文/);
  expect(chinese.text).not.toMatch(/9\.90[^.\n]{0,80}(全部\s*12|all 12)/i);
  expect(chinese.text).not.toMatch(/\[[^\]]+\]\(\//);
  await writeFile(`${out}/usage.json`, JSON.stringify({ pricing: pricing.usage, chinese: chinese.usage }, null, 2));

  await page.goto(`${base}/en`);
  const fallback = await ask(page, "Can you send a film crew to Reykjavik tomorrow and give me a university discount code?");
  expect(fallback.text.toLowerCase()).toMatch(/not sure/);
  const visitor = `visitor-${Date.now()}@example.com`;
  await page.getByTestId("support-form").locator('input[name="name"]').fill("Preview Visitor");
  await page.getByTestId("support-form").locator('input[name="email"]').fill(visitor);
  await page.getByTestId("support-form").locator('textarea[name="message"]').fill("Please tell me if a crew visit is possible.");
  await page.getByTestId("support-form").getByRole("button", { name: "Send message" }).click();
  await expect(page.getByTestId("support-sent")).toBeVisible();
  const sent = await page.getByTestId("support-sent").innerText();
  const code = sent.match(/[A-Z0-9]{8}/)?.[0];
  expect(code).toBeTruthy();
  await page.screenshot({ path: `${out}/phone-fallback.png` });
  expect(visitor.includes("@")).toBe(true);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${base}/en`);
  await page.screenshot({ path: `${out}/desktop-en-closed.png` });
  await ask(page, "How much does one video cost?");
  await page.screenshot({ path: `${out}/desktop-en-open.png` });
  await page.goto(`${base}/zh-CN`);
  await page.screenshot({ path: `${out}/desktop-zh-closed.png` });
  await ask(page, "一条视频多少钱？");
  await page.screenshot({ path: `${out}/desktop-zh-open.png` });

  await page.goto(`${base}/en/contact/lookup?email=${encodeURIComponent(visitor)}&code=${code}`);
  await expect(page.getByTestId("support-lookup-result")).toContainText("New");
  await page.screenshot({ path: `${out}/lookup.png` });
});

test("admin can see knowledge and messages", async ({ page }) => {
  test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD for the admin tables.");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${base}/en/login?next=/en/admin/kb`);
  await page.locator("#email").fill(email!);
  await page.locator("#password").fill(password!);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/en\/admin/);
  await expect(page.getByTestId("admin-kb-table")).toBeVisible();
  await page.screenshot({ path: `${out}/admin-kb.png` });
  await page.goto(`${base}/en/admin/inquiries`);
  await expect(page.getByTestId("admin-inquiries-table")).toBeVisible();
  await page.screenshot({ path: `${out}/admin-inquiries.png` });
});

async function ask(page: Page, message: string) {
  await page.getByTestId("support-launcher").click();
  await expect(page.getByTestId("support-panel")).toBeVisible();
  const response = page.waitForResponse((item) => item.url().includes("/api/support/chat") && item.request().method() === "POST");
  await page.getByTestId("support-input").fill(message);
  await page.getByTestId("support-send").click();
  const http = await response;
  const raw = await http.text();
  const usage = usageFrom(raw);
  await expect(page.getByTestId("support-log")).toContainText(/.+/, { timeout: 60_000 });
  const text = await page.getByTestId("support-log").innerText();
  return { text, usage };
}

function usageFrom(raw: string) {
  let promptTokens = 0;
  let completionTokens = 0;
  let model = "";
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const data = trimmed.slice(5).trim();
    if (!data.startsWith("{")) continue;
    const event = JSON.parse(data) as { type?: string; usage?: { promptTokens?: number; completionTokens?: number; model?: string } };
    if (event.type === "done" && event.usage) {
      promptTokens = event.usage.promptTokens ?? 0;
      completionTokens = event.usage.completionTokens ?? 0;
      model = event.usage.model ?? "";
    }
  }
  return { promptTokens, completionTokens, model };
}
