import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assessDelivery } from "@/lib/delivery-qa";
import { durationBand, underDurationFloor } from "@/lib/duration";
import {
  chunkSpeech,
  decideTargetSeconds,
  estimateLongScriptUsd,
  estimateRenderMinutes,
  lengthChoices,
  planLongVideoGrant,
  planRenderCharge,
  privilegeMinutes,
  segmentBounds,
} from "@/lib/long-video";
import { buildBeatPlan } from "@/lib/script/beats";
import { composeExplainer } from "@/lib/script/compose";
import { scriptSystemPrompt } from "@/lib/script/openai";
import { sourceSufficiency } from "@/lib/script/sufficiency";
import type { PageOutline } from "@/lib/script/types";

const outline: PageOutline = {
  url: "https://northwind.example",
  title: "Northwind",
  description: [
    "Teams lose hours without a shared inbox.",
    "The old way is manual triage before a reply goes out.",
    "Northwind is a platform for support teams.",
    "The audit feature checks every reply before it is sent.",
    "The content strategy plans the next answer from the thread.",
    "The monitor watches the queue overnight and flags a stall.",
    "Trusted since 2000 by clinics that still start on paper.",
    "Sign in to start a shared inbox for the whole desk.",
  ].join(" "),
  headings: ["Pricing", "Get started", "How it works"],
};

test("customer duration bands stay 60-70 and 90-120", () => {
  assert.deepEqual(durationBand(60), { tierSeconds: 60, targetMin: 60, targetMax: 70, allowedMax: 70 });
  assert.deepEqual(durationBand(90), { tierSeconds: 90, targetMin: 90, targetMax: 120, allowedMax: 120 });
});

test("a 15 minute target is its own band and a non-superadmin cannot request it", () => {
  assert.deepEqual(durationBand(900), { tierSeconds: 900, targetMin: 720, targetMax: 900, allowedMax: 900 });
  assert.deepEqual(
    decideTargetSeconds({ role: "customer", grantMinutes: null, tierMaxSeconds: 60, requestedSeconds: 900 }),
    { ok: false, reason: "length" },
  );
  assert.deepEqual(
    decideTargetSeconds({ role: "customer", grantMinutes: 3, tierMaxSeconds: 60, requestedSeconds: 200 }),
    { ok: false, reason: "length" },
  );
  assert.deepEqual(
    decideTargetSeconds({ role: "customer", grantMinutes: null, tierMaxSeconds: 90, requestedSeconds: null }),
    { ok: true, maxSeconds: 90, targetSeconds: null, internal: false },
  );
  const internal = decideTargetSeconds({
    role: "superadmin",
    grantMinutes: null,
    tierMaxSeconds: 60,
    requestedSeconds: 900,
  });
  assert.deepEqual(internal, { ok: true, maxSeconds: 900, targetSeconds: 900, internal: true });
  const granted = decideTargetSeconds({
    role: "customer",
    grantMinutes: 10,
    tierMaxSeconds: 60,
    requestedSeconds: 600,
  });
  assert.deepEqual(granted, { ok: true, maxSeconds: 600, targetSeconds: 600, internal: false });
  assert.equal(
    decideTargetSeconds({ role: "customer", grantMinutes: 10, tierMaxSeconds: 60, requestedSeconds: 900 }).ok,
    false,
  );
  assert.deepEqual(lengthChoices(70, privilegeMinutes({ role: "superadmin", longVideoMinutes: null })), [
    2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
  ]);
  assert.deepEqual(lengthChoices(120, 5), [3, 4, 5]);
  assert.deepEqual(lengthChoices(70, 0), []);
});

test("a superadmin long render is free and a customer over the pack is rejected", () => {
  assert.deepEqual(
    planRenderCharge({
      role: "superadmin",
      grantMinutes: null,
      tierMaxSeconds: 60,
      scriptSeconds: 800,
      featureTier: "pack1",
      targetSeconds: 900,
    }),
    { action: "free" },
  );
  assert.deepEqual(
    planRenderCharge({
      role: "customer",
      grantMinutes: 15,
      tierMaxSeconds: 60,
      scriptSeconds: 800,
      featureTier: "pack3",
      targetSeconds: 900,
    }),
    { action: "spend", tier: "pack3" },
  );
  assert.deepEqual(
    planRenderCharge({
      role: "customer",
      grantMinutes: null,
      tierMaxSeconds: 60,
      scriptSeconds: 80,
      featureTier: "pack1",
      targetSeconds: null,
    }),
    { action: "reject", reason: "length" },
  );
  assert.deepEqual(
    planRenderCharge({
      role: "customer",
      grantMinutes: null,
      tierMaxSeconds: 60,
      scriptSeconds: 65,
      featureTier: "pack1",
      targetSeconds: null,
    }),
    { action: "spend", tier: "pack1" },
  );
  assert.deepEqual(
    planRenderCharge({
      role: "customer",
      grantMinutes: null,
      tierMaxSeconds: 90,
      scriptSeconds: 100,
      featureTier: "pack1",
      targetSeconds: null,
    }),
    { action: "spend", tier: "pack6" },
  );
});

test("grant and revoke are audited and minutes stay inside 1 to 15", () => {
  assert.deepEqual(planLongVideoGrant({ actor: { role: "admin" }, action: "grant", minutesRaw: "15" }), {
    ok: false,
    reason: "forbidden",
  });
  assert.deepEqual(planLongVideoGrant({ actor: null, action: "grant", minutesRaw: "15" }), {
    ok: false,
    reason: "forbidden",
  });
  assert.deepEqual(planLongVideoGrant({ actor: { role: "superadmin" }, action: "grant", minutesRaw: "15" }), {
    ok: true,
    minutes: 15,
    audit: "long_video_grant",
  });
  assert.deepEqual(planLongVideoGrant({ actor: { role: "superadmin" }, action: "grant", minutesRaw: "16" }), {
    ok: false,
    reason: "invalid",
  });
  assert.deepEqual(planLongVideoGrant({ actor: { role: "superadmin" }, action: "revoke", minutesRaw: "" }), {
    ok: true,
    minutes: null,
    audit: "long_video_revoke",
  });
});

test("long scripts scale scene count and word budget without leaving the copy type", () => {
  const input = {
    sourceType: "url" as const,
    language: "en" as const,
    style: "professional" as const,
    outline,
  };
  const short = buildBeatPlan({ ...input, maxSeconds: 60 });
  const long = buildBeatPlan({ ...input, maxSeconds: 900 });
  assert.ok(long.length > short.length);
  const shortBudget = short.reduce((sum, beat) => sum + beat.budget, 0);
  const longBudget = long.reduce((sum, beat) => sum + beat.budget, 0);
  assert.ok(longBudget > shortBudget * 3);
  for (const beat of long) {
    const base = beat.id.replace(/-\d+$/, "");
    assert.ok(short.some((item) => item.id === base));
  }
  const shortScript = composeExplainer({ ...input, maxSeconds: 60 });
  const longScript = composeExplainer({ ...input, maxSeconds: 900 });
  assert.ok(longScript.scenes.length >= shortScript.scenes.length);
  const customerPrompt = scriptSystemPrompt({ ...input, maxSeconds: 60 });
  const longPrompt = scriptSystemPrompt({ ...input, maxSeconds: 900 });
  assert.match(customerPrompt, /60 to 70 seconds/);
  assert.match(customerPrompt, /90 to 120 seconds/);
  assert.match(longPrompt, /720 to 900 seconds/);
  assert.doesNotMatch(longPrompt, /For a 60 second tier/);
});

test("a long target still admits a normal source and chunks speech for the worker", () => {
  const source = outline.description ?? "";
  const check = sourceSufficiency(source, 900);
  assert.equal(check.floor, 60);
  assert.deepEqual(segmentBounds(10, 8), [
    { start: 0, end: 8 },
    { start: 8, end: 10 },
  ]);
  const chunks = chunkSpeech(`${"A support team answers the overnight queue. ".repeat(20)}`, 80);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= 80));
  const cost = estimateLongScriptUsd(900);
  assert.ok(cost.usd < 0.05);
  assert.ok(cost.usd * 100 < 5);
  assert.equal(estimateRenderMinutes(900, 1), 89);
  assert.equal(estimateRenderMinutes(900, 2), 144);
  assert.equal(underDurationFloor(scriptOf(2), 900).under, true);
});

test("customer delivery still requires HeyGen, and a long window can pass", () => {
  const kokoro = assessDelivery({
    ttsProvider: "kokoro",
    tier: "pack1",
    outputs: [{ durationSec: 65, loudnessLufs: -14 }],
    blockedFrames: 0,
    musicRequired: true,
    musicPresent: true,
  });
  assert.equal(kokoro.ok, false);
  const long = assessDelivery({
    ttsProvider: "kokoro",
    tier: null,
    outputs: [{ durationSec: 800, loudnessLufs: -14 }],
    blockedFrames: 0,
    musicRequired: true,
    musicPresent: true,
    allowedVoices: ["heygen", "kokoro"],
    window: { floorSec: 720, capSec: 900 },
  });
  assert.equal(long.ok, true);
});

test("create and admin routes enforce the privilege on the server", () => {
  const route = readFileSync(new URL("../app/api/jobs/route.ts", import.meta.url), "utf8");
  assert.match(route, /decideTargetSeconds/);
  assert.match(route, /if \(!length\.ok\) return back\("length"\)/);
  const admin = readFileSync(new URL("../app/api/admin/users/long-video/route.ts", import.meta.url), "utf8");
  assert.match(admin, /planLongVideoGrant/);
  assert.match(admin, /tx\.event\.create/);
  assert.match(admin, /longVideoMinutes: plan\.minutes/);
  const worker = readFileSync(new URL("../worker/render-job.ts", import.meta.url), "utf8");
  assert.match(worker, /job\.internal && owner\?\.role === "superadmin"/);
  assert.match(worker, /concatInSegments/);
  assert.doesNotMatch(readFileSync(new URL("../fly.toml", import.meta.url), "utf8"), /memory = '4096'/);
});

function scriptOf(seconds: number) {
  const narration = "Northwind checks the overnight queue before a reply is sent.";
  const scenes = Array.from({ length: Math.max(1, Math.round(seconds / 4)) }, (_, index) => ({
    id: `scene-${index + 1}`,
    narration,
    caption: "Queue",
    zoom: false,
  }));
  return {
    provider: "template" as const,
    versions: [
      {
        title: "Northwind",
        language: "en" as const,
        scenes,
        endCard: { headline: "Northwind", url: "https://northwind.example", contact: "hello@xoomotion.com", logoText: "XOOMOTION" },
      },
    ],
  };
}
