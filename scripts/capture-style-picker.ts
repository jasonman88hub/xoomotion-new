import puppeteer from "puppeteer-core";
import { mkdir } from "node:fs/promises";

const jobId = process.argv[2];
if (!jobId) throw new Error("job id required");

async function main() {
  const out = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
  await mkdir(out, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  page.on("pageerror", (error: unknown) => console.log("pageerror", error instanceof Error ? error.message : String(error)));
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:43123/en/login", { waitUntil: "networkidle0", timeout: 60000 });
  await page.type("#email", "demo@xoomotion.test");
  await page.type("#password", "Xoomotion-demo-1");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: 60000 }),
    page.click("button[type=submit]"),
  ]);
  await page.goto(`http://127.0.0.1:43123/en/dashboard/jobs/${jobId}`, {
    waitUntil: "networkidle0",
    timeout: 60000,
  });
  await page.waitForSelector('form[action*="styles"]');
  const before = await page.evaluate("document.body.innerText");
  if (!String(before).includes("Choose what to render")) {
    throw new Error(`Picker did not render. ${page.url()}`);
  }
  const leaked = ["Here is the brief", "Okay, here is the friendly", "It starts here"];
  for (const phrase of leaked) {
    if (String(before).includes(phrase)) throw new Error(`Script text leaked: ${phrase}`);
  }
  for (const name of ["Professional", "Storytelling"]) {
    const labels = await page.$$("label");
    let clicked = false;
    for (const label of labels) {
      const text = String(await (await label.getProperty("textContent")).jsonValue());
      if (text.includes(name)) {
        await label.click();
        clicked = true;
        break;
      }
    }
    if (!clicked) throw new Error(`Missing card ${name}`);
  }
  await page.waitForFunction("document.body.innerText.includes('2 styles = 2 credits')");
  await page.screenshot({ path: `${out}/xoomotion-style-picker-en-desktop.png` });
  console.log("xoomotion-style-picker-en-desktop");
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
