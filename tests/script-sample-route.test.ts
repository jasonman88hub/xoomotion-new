import assert from "node:assert/strict";
import { test } from "node:test";

test("the script sample route stays off outside a preview deployment", async () => {
  const previous = process.env.VERCEL_ENV;
  delete process.env.VERCEL_ENV;
  const { scriptSampleAllowed } = await import("@/app/api/internal/script-sample/route");
  assert.equal(scriptSampleAllowed(), false);
  process.env.VERCEL_ENV = "preview";
  assert.equal(scriptSampleAllowed(), true);
  if (previous === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = previous;
});
