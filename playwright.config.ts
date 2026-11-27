import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  use: {
    browserName: "chromium",
    ignoreHTTPSErrors: true,
    video: "on",
  },
  outputDir: "/opt/cursor/artifacts/playwright",
});
