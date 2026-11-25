import assert from "node:assert/strict";
import { test } from "node:test";
import nextConfig from "../next.config";

test("versioned demo videos are cached for a year", async () => {
  const headers = nextConfig.headers;
  assert.equal(typeof headers, "function");
  if (!headers) return;
  const rules = await headers();
  const videos = rules.find((rule) => rule.source === "/videos/:path*");
  if (!videos) assert.fail("missing /videos header");
  const cache = videos.headers.find((header) => header.key.toLowerCase() === "cache-control");
  assert.equal(cache?.value, "public, max-age=31536000, immutable");
});
