import assert from "node:assert/strict";
import { test } from "node:test";

test("the script sample route stays off outside a preview deployment", async () => {
  const previous = process.env.VERCEL_ENV;
  delete process.env.VERCEL_ENV;
  const { GET } = await import("@/app/api/internal/script-sample/route");
  const response = await GET(new Request("https://xoomotion.com/api/internal/script-sample?kind=website"));
  assert.equal(response.status, 404);
  if (previous === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = previous;
});
