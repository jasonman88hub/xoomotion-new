import assert from "node:assert/strict";
import { test } from "node:test";
import { planRenderRefund } from "@/lib/render-refund";
import { heavyJobCooldownMs, isNavigationTimeout } from "@/worker/pace";

const debit = { delta: -1, reason: "render", tier: "pack3" };
const refund = { delta: 1, reason: "render_failed", tier: "pack3" };

test("a failure with no debit does not add a credit", () => {
  assert.deepEqual(planRenderRefund({ creditCharged: true, regenPending: false, ledger: [] }), {
    action: "clear-uncharged",
  });
  assert.deepEqual(
    planRenderRefund({ creditCharged: true, regenPending: false, ledger: [{ delta: 1, reason: "purchase", tier: "pack1" }] }),
    { action: "clear-uncharged" },
  );
});

test("a render debit is refunded once, using that debit's tier", () => {
  assert.deepEqual(planRenderRefund({ creditCharged: true, regenPending: false, ledger: [debit] }), {
    action: "refund",
    tier: "pack3",
  });
  assert.deepEqual(planRenderRefund({ creditCharged: true, regenPending: false, ledger: [debit, refund] }), {
    action: "clear-uncharged",
  });
});

test("a second debit on the same job can be refunded after the first refund", () => {
  assert.deepEqual(
    planRenderRefund({ creditCharged: true, regenPending: false, ledger: [debit, refund, { ...debit, tier: "pack6" }] }),
    { action: "refund", tier: "pack6" },
  );
});

test("an uncharged job and a free regen do not add a credit", () => {
  assert.deepEqual(planRenderRefund({ creditCharged: false, regenPending: false, ledger: [debit] }), { action: "none" });
  assert.deepEqual(planRenderRefund({ creditCharged: true, regenPending: true, ledger: [debit] }), {
    action: "clear-regen",
  });
});

test("a timeout or an oom waits before the next heavy job", () => {
  assert.equal(isNavigationTimeout(new Error("Navigation timeout of 30000 ms exceeded")), true);
  assert.equal(isNavigationTimeout(new Error("Could not read that page")), false);
  assert.ok(heavyJobCooldownMs("ffmpeg exited null") >= 15_000);
  assert.ok(heavyJobCooldownMs("Navigation timeout of 30000 ms exceeded") >= 15_000);
  assert.equal(heavyJobCooldownMs("Premium voice failed"), 2_000);
  assert.equal(heavyJobCooldownMs(""), 0);
});
