import { expect, test } from "@playwright/test";

const base = process.env.E2E_BASE_URL;
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

test.skip(!base || !email || !password, "Set E2E_BASE_URL, E2E_EMAIL, and E2E_PASSWORD to run the preview mobile flow.");

test.beforeEach(async ({ page }) => {
  if (process.env.E2E_SHARE) await page.goto(process.env.E2E_SHARE, { waitUntil: "domcontentloaded" });
});

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test("logged-in phone dashboard walks the real routes", async ({ page }) => {
  await page.goto(`${base}/en/login?next=/en/dashboard`);
  await page.locator("#email").fill(email!);
  await page.locator("#password").fill(password!);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/en\/dashboard/);
  await expect(page.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create" })).toBeVisible();
  await expect(page.getByRole("link", { name: "My Videos" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Account" })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.getByRole("link", { name: "Create" }).click();
  await expect(page.getByText("1 / 4")).toBeVisible();
  await page.locator("#mobile-create input[name=url]").fill("https://xoomotion.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("2 / 4")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByText("1 / 4")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("3 / 4")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#mobile-create").getByText("4 / 4")).toBeVisible();
  await expect(page.locator("#mobile-create")).toContainText("60–70 seconds, including the end card.");
  await page.locator("#mobile-create").getByRole("button", { name: "Generate" }).click();
  await page.waitForURL(/\/en\/dashboard\/(jobs\/|new\?)/, { timeout: 120_000 });
  await expect(page.getByRole("heading", { name: /too thin|完整视频/ })).toBeVisible();

  await page.goto(`${base}/en/dashboard/videos`);
  await expect(page.getByRole("heading", { name: "Videos" })).toBeVisible();

  await page.goto(`${base}/en/dashboard/settings`);
  await expect(page.getByText("Credits remaining")).toBeVisible();
  await expect(page.getByRole("link", { name: /Orders/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Help/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await page.getByRole("link", { name: /Orders/ }).click();
  await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
  await expect(page.getByText("No purchases yet.")).toBeVisible();
  const ordersOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(ordersOverflow).toBeLessThanOrEqual(1);

  await page.goto(`${base}/en/dashboard/guide`);
  await expect(page.getByRole("heading", { name: "How to get a good video" })).toBeVisible();

  await page.goto(`${base}/en/dashboard/new`);
  await page.getByRole("button", { name: /PowerPoint/ }).click();
  await expect(page.locator("#mobile-create input[type=file]")).toHaveAttribute("accept", /pdf/);
  await page.getByRole("button", { name: /Word/ }).click();
  await expect(page.locator("#mobile-create input[type=file]")).toHaveAttribute("accept", /\.docx/);

  await page.goto(`${base}/zh-CN/dashboard`);
  await expect(page.getByRole("link", { name: "首页" })).toBeVisible();
  await expect(page.getByRole("link", { name: "制作" })).toBeVisible();
  await expect(page.getByText("剩余条数", { exact: true }).first()).toBeVisible();
  const zhOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(zhOverflow).toBeLessThanOrEqual(1);
  await page.getByRole("link", { name: "制作" }).click();
  await expect(page.getByText("1 / 4")).toBeVisible();
  await page.locator("#mobile-create input[name=url]").fill("https://www.xooer.com/");
  await page.getByRole("button", { name: "继续" }).click();
  await expect(page.locator("#mobile-create")).toContainText("60–70 秒，含片尾。");
});
