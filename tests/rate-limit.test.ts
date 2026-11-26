import assert from "node:assert/strict";
import { test } from "node:test";
import { loginRateResponse } from "@/app/api/auth/login/route";
import {
  assessLogin,
  LOGIN_IP_LIMIT,
  LOGIN_PAIR_LIMIT,
  LOGIN_WINDOW_MS,
  memoryRateStore,
  type RateSlot,
} from "@/lib/rate-limit";

test("a successful login does not count and clears earlier failures for that email and IP", async () => {
  const store = memoryRateStore();
  const now = 1_000_000;
  for (let index = 0; index < LOGIN_PAIR_LIMIT - 1; index += 1) {
    assert.equal(await assessLogin(store, "ada@example.com", "203.0.113.8", false, now), "bad");
  }
  assert.equal(await assessLogin(store, "ada@example.com", "203.0.113.8", true, now), "ok");
  assert.equal(await store.count("login:pair:ada@example.com:203.0.113.8", LOGIN_WINDOW_MS, now), 0);
  for (let index = 0; index < LOGIN_PAIR_LIMIT; index += 1) {
    assert.equal(await assessLogin(store, "ada@example.com", "203.0.113.8", false, now + 1), "bad");
  }
  assert.equal(await assessLogin(store, "ada@example.com", "203.0.113.8", true, now + 1), "limited");
});

test("the per-IP login cap stays after a different email signs in", async () => {
  const store = memoryRateStore();
  const now = 2_000_000;
  const attempts = Array.from({ length: LOGIN_IP_LIMIT + 10 }, (_, index) =>
    assessLogin(store, `user${index}@example.com`, "203.0.113.10", false, now),
  );
  const results = await Promise.all(attempts);
  assert.equal(results.filter((result) => result === "bad").length, LOGIN_IP_LIMIT);
  assert.equal(await store.count("login:ip:203.0.113.10", LOGIN_WINDOW_MS, now), LOGIN_IP_LIMIT);
  assert.equal(await assessLogin(store, "ada@example.com", "203.0.113.10", true, now), "limited");
});

test("concurrent sends cannot pass the cap, and a rejected pair does not consume the other bucket", async () => {
  const store = memoryRateStore();
  const slot: RateSlot = { bucket: "magic:email:ada@example.com", limit: 10, windowMs: LOGIN_WINDOW_MS };
  const results = await Promise.all(Array.from({ length: 40 }, () => store.consume([slot])));
  assert.equal(results.filter(Boolean).length, 10);
  assert.equal(await store.count(slot.bucket, LOGIN_WINDOW_MS), 10);

  const email: RateSlot = { bucket: "forgot:email:ada@example.com", limit: 1, windowMs: 60_000 };
  const ip: RateSlot = { bucket: "forgot:ip:203.0.113.8", limit: 20, windowMs: 60_000 };
  assert.equal(await store.consume([email, ip]), true);
  assert.equal(await store.consume([email, ip]), false);
  assert.equal(await store.count(ip.bucket, 60_000), 1);
});

test("cleanup drops hits older than the retention instant", async () => {
  const store = memoryRateStore();
  const old = 1_000;
  const recent = 50_000;
  await store.consume([{ bucket: "old", limit: 5, windowMs: 10_000 }], old);
  await store.consume([{ bucket: "recent", limit: 5, windowMs: 10_000 }], recent);
  assert.equal(await store.prune(10_000), 1);
  assert.equal(await store.count("old", 100_000, recent), 0);
  assert.equal(await store.count("recent", 100_000, recent), 1);
});

test("the login limit response is a localized 429", async () => {
  const response = loginRateResponse("zh-CN");
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "900");
  const body = await response.text();
  assert.match(body, /登录尝试太多/);
  assert.match(body, /href="\/zh-CN\/login"/);
});
