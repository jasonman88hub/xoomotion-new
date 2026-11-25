import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldGrantCheckout } from "@/lib/billing";
import { draftLimit } from "@/lib/draft-limit";
import { estimateNarrationSeconds, scriptFitsLimit } from "@/lib/duration";
import { allowOnScreenMagicLink } from "@/lib/magic-link";
import { assertPublicHttpUrl, isPrivateAddress } from "@/lib/url-guard";

test("a checkout is granted once: refunds, partial refunds and disputes never re-grant", () => {
  assert.equal(shouldGrantCheckout(undefined), true);
  assert.equal(shouldGrantCheckout(null), true);
  assert.equal(shouldGrantCheckout("pending"), true);
  for (const status of ["paid", "refunded", "partially_refunded", "disputed", "something_new"]) {
    assert.equal(shouldGrantCheckout(status), false, status);
  }
});

test("the magic link is never shown on screen in a deployed build", () => {
  assert.equal(allowOnScreenMagicLink({ VERCEL: "1", NODE_ENV: "development", MAGIC_LINK_ON_SCREEN: "1" }), false);
  assert.equal(allowOnScreenMagicLink({ NODE_ENV: "production", MAGIC_LINK_ON_SCREEN: "1" }), false);
  assert.equal(allowOnScreenMagicLink({ NODE_ENV: "development" }), false);
  assert.equal(allowOnScreenMagicLink({ NODE_ENV: "development", MAGIC_LINK_ON_SCREEN: "1" }), true);
});

test("scripts without spaces are counted by characters", () => {
  assert.ok(estimateNarrationSeconds("สวัสดีครับ".repeat(100)) > 60);
  assert.ok(estimateNarrationSeconds("これはテストです".repeat(100)) > 60);
  assert.ok(estimateNarrationSeconds("a".repeat(3000)) > 60);
  const english = "This short line explains the product in plain words for a new customer.";
  assert.ok(estimateNarrationSeconds(english) < 6);
  const long = {
    provider: "template",
    versions: [
      {
        title: "t",
        language: "th" as const,
        scenes: [{ id: "s1", narration: "สวัสดีครับ".repeat(100), caption: "c", zoom: true }],
        endCard: { headline: "h", url: "https://example.com", contact: "a@example.com", logoText: "X" },
      },
    ],
  };
  assert.equal(scriptFitsLimit(long).ok, false);
});

test("drafting and the worker only fetch public web pages", async () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "172.20.0.1", "192.168.1.1", "100.64.0.1", "::1", "fdaa::3", "fe80::1", "::ffff:127.0.0.1"]) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
  for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700::1111"]) {
    assert.equal(isPrivateAddress(ip), false, ip);
  }
  const resolver = (answers: Record<string, string[]>) => async (host: string) =>
    (answers[host] ?? []).map((address) => ({ address }));
  const dns = resolver({ "example.com": ["93.184.216.34"], "evil.test": ["93.184.216.34", "10.0.0.5"] });
  await assertPublicHttpUrl("https://example.com/page", dns);
  for (const url of [
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/",
    "http://xoomotion-worker.internal:8080/",
    "http://_api.internal:4280/v1/apps",
    "http://evil.test/",
    "file:///etc/passwd",
    "http://user:pass@example.com/",
  ]) {
    await assert.rejects(assertPublicHttpUrl(url, dns), url);
  }
});

test("unpaid accounts get a small daily draft allowance", () => {
  assert.equal(draftLimit(false), 5);
  assert.equal(draftLimit(true), 30);
});
