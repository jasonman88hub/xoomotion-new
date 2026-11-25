import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { customersCsv } from "@/lib/customers";
import { readVercelGeo } from "@/lib/geo";
import { avgDurationMs, costEstimate, creationFunnel, describeJob, failureBreakdown, peopleFunnel, retryCount, videoSteps } from "@/lib/insights";
import { accountUsage, countryGroups, usageTotal } from "@/lib/usage";

const orders = [
  { status: "paid", videosGranted: 3, amount: 4900, billingCountry: "US" },
  { status: "refunded", videosGranted: 1, amount: 1900, billingCountry: null },
];
const jobs = [
  { status: "done", creditCharged: true },
  { status: "failed", creditCharged: false },
];
const ledger = [
  { delta: 1, reason: "admin_adjust" },
  { delta: -1, reason: "refund" },
  { delta: -1, reason: "render" },
];

test("admin and customer usage come from the same snapshot", () => {
  const adminView = accountUsage({ credits: 2, orders, jobs, ledger });
  const customerView = accountUsage({ credits: 2, orders, jobs, ledger });
  assert.deepEqual(adminView, customerView);
  assert.deepEqual(adminView, { bought: 4, used: 1, remaining: 2, rendered: 1, revenue: 4900, paying: true });
  const dashboard = readFileSync(new URL("../app/[locale]/dashboard/page.tsx", import.meta.url), "utf8");
  const detail = readFileSync(new URL("../app/[locale]/admin/users/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(dashboard, /accountUsage\(/);
  assert.match(detail, /accountUsage\(/);
  assert.equal(usageTotal(adminView), 4);
});

test("funnel counts people, so extra drafts do not exceed the previous step", () => {
  const steps = peopleFunnel({
    visited: ["ada"],
    signups: ["ada", "ken"],
    drafts: ["ada", "ada", "ken"],
    purchases: ["ada"],
    renders: ["ada"],
    downloads: ["ada", "admin"],
  });
  assert.equal(steps.find((step) => step.id === "drafts")?.count, 2);
  assert.equal(steps.find((step) => step.id === "signups")?.fromPrevious, 100);
  assert.equal(steps[0]?.count, 2);
});

test("creation funnel reports conversion and does not fall behind signups", () => {
  const steps = creationFunnel({ visited: 2, signups: 8, drafts: 4, purchases: 2, renders: 1, downloads: 1 });
  assert.equal(steps[0]?.count, 8);
  assert.equal(steps[1]?.fromPrevious, 100);
  assert.equal(steps[2]?.fromPrevious, 50);
  assert.equal(steps[5]?.fromStart, 13);
});

test("vercel geo keeps a real country and drops XX", () => {
  const headers = new Map([
    ["x-vercel-ip-country", "se"],
    ["x-vercel-ip-country-region", "AB"],
    ["x-vercel-ip-city", "G%C3%B6teborg"],
  ]);
  assert.deepEqual(readVercelGeo((name) => headers.get(name) ?? null), {
    country: "SE",
    region: "AB",
    city: "Göteborg",
  });
  assert.equal(readVercelGeo(() => "XX").country, null);
});

test("job insight counts retries, credits, and a cost estimate", () => {
  const insight = describeJob({
    sourceUrl: "https://www.example.com/pricing",
    languages: JSON.stringify(["en", "sv"]),
    style: "friendly",
    voice: "alloy",
    ttsProvider: "openai",
    musicId: "warm",
    status: "failed",
    error: "timeout",
    log: "12:01 Retried from the admin queue.\n12:02 retried again",
    scriptJson: JSON.stringify({ versions: [{ scenes: [{ narration: "Hello there" }] }] }),
    outputJson: JSON.stringify({ files: [{ format: "16:9", name: "a.mp4" }] }),
    ledger: [
      { delta: -1, reason: "render" },
      { delta: 1, reason: "render_failed" },
    ],
    edits: 2,
    siblingDrafts: 3,
  });
  assert.equal(insight.domain, "example.com");
  assert.deepEqual(insight.languages, ["en", "sv"]);
  assert.equal(insight.retries, 2);
  assert.equal(retryCount(insight.script), 0);
  assert.equal(insight.charged, 1);
  assert.equal(insight.refunded, 1);
  assert.equal(insight.script, "Hello there");
  assert.deepEqual(insight.aspects, ["16:9"]);
  assert.deepEqual(costEstimate({ charged: 1, drafts: 3, scriptEdits: 2 }), insight && { heygenCents: 8, openaiCents: 8 });
  assert.equal(insight.heygenCents, 8);
  assert.equal(insight.openaiCents, 8);
});

test("country groups and csv stay stable", () => {
  const groups = countryGroups([
    { country: "SE", bought: 2, used: 1 },
    { country: "SE", bought: 1, used: 0 },
    { country: "US", bought: 4, used: 4 },
  ]);
  assert.equal(groups[0]?.country, "SE");
  assert.equal(groups[0]?.count, 2);
  assert.equal(groups[0]?.bought, 3);
  const csv = customersCsv([
    {
      id: "u1",
      name: "Ada",
      tag: null,
      email: "ada@example.com",
      location: "Stockholm, SE",
      country: "SE",
      signup: new Date("2026-01-02T00:00:00.000Z"),
      tier: "pack1",
      bought: 3,
      used: 1,
      remaining: 2,
      rendered: 1,
      revenue: 0,
      paying: true,
      active: new Date("2026-02-02T00:00:00.000Z"),
    },
  ]);
  assert.match(csv, /^email,location/);
  assert.match(csv, /ada@example.com,"Stockholm, SE",SE/);
});

test("failure rate and render duration use finished jobs", () => {
  const started = new Date("2026-01-01T00:00:00.000Z");
  const ended = new Date("2026-01-01T00:01:00.000Z");
  assert.equal(avgDurationMs([{ status: "done", createdAt: started, updatedAt: ended }]), 60000);
  const failures = failureBreakdown([
    { status: "failed", error: "timeout" },
    { status: "done", error: null },
  ]);
  assert.equal(failures.rate, 0.5);
  assert.equal(failures.reasons[0]?.key, "timeout");
});

test("a customer video lists draft, purchase, render, and download", () => {
  const steps = videoSteps({ created: true, charged: true, rendered: true, downloaded: false });
  assert.deepEqual(
    steps.map((step) => step.done),
    [true, true, true, false],
  );
});
