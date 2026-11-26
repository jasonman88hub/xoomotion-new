import assert from "node:assert/strict";
import { test } from "node:test";
import { scriptSampleAllowed } from "@/app/api/internal/script-sample/route";

test("the script sample route stays off outside a preview deployment", () => {
  const previous = process.env.VERCEL_ENV;
  delete process.env.VERCEL_ENV;
  assert.equal(scriptSampleAllowed(), false);
  process.env.VERCEL_ENV = "preview";
  assert.equal(scriptSampleAllowed(), true);
  if (previous === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = previous;
});
