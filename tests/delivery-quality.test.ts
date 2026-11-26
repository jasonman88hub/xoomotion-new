import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { isBlockedCapture, isCaptchaPage } from "@/lib/block-page";
import {
  assessDelivery,
  durationWindow,
  loudnessWithinTarget,
  parseLoudnormLufs,
  type DeliveryCheck,
} from "@/lib/delivery-qa";
import { durationBand } from "@/lib/duration";
import { maxVideoSeconds } from "@/lib/pricing";
import { renderAdminFailureEmail } from "@/lib/email-links";
import {
  assertEspeakFallbackDisabledInProduction,
  espeakFallbackAllowed,
  type VoicePolicyEnv,
} from "@/lib/voice-policy";
import { synthesize } from "@/worker/tts";

const passing: DeliveryCheck = {
  ttsProvider: "heygen",
  tier: "pack1",
  outputs: [{ durationSec: 65, loudnessLufs: -14 }],
  blockedFrames: 0,
  musicRequired: true,
  musicPresent: true,
};

test("delivery passes only inside the tier window with a HeyGen voice", () => {
  assert.deepEqual(durationWindow("pack1"), { floorSec: 60, capSec: 70 });
  assert.deepEqual(durationWindow("pack3"), { floorSec: 60, capSec: 70 });
  assert.deepEqual(durationWindow(null), { floorSec: 60, capSec: 70 });
  assert.deepEqual(durationWindow("pack6"), { floorSec: 90, capSec: 120 });
  for (const tier of ["pack1", "pack3", "pack6", null] as const) {
    const band = durationBand(maxVideoSeconds(tier));
    assert.deepEqual(durationWindow(tier), { floorSec: band.targetMin, capSec: band.allowedMax });
  }
  assert.equal(assessDelivery(passing).ok, true);
  assert.equal(assessDelivery({ ...passing, tier: "pack6", outputs: [{ durationSec: 90, loudnessLufs: -13 }] }).ok, true);
  assert.equal(assessDelivery({ ...passing, tier: "pack6", outputs: [{ durationSec: 120, loudnessLufs: -15 }] }).ok, true);
  assert.equal(assessDelivery({ ...passing, musicRequired: false, musicPresent: false }).ok, true);
});

test("delivery rejects a machine voice, a short or long file, loudness, a captcha, and missing music", () => {
  const rejected = [
    assessDelivery({ ...passing, ttsProvider: "espeak" }),
    assessDelivery({ ...passing, ttsProvider: null }),
    assessDelivery({ ...passing, outputs: [{ durationSec: 25, loudnessLufs: -14 }] }),
    assessDelivery({ ...passing, outputs: [{ durationSec: 59.9, loudnessLufs: -14 }] }),
    assessDelivery({ ...passing, outputs: [{ durationSec: 70.1, loudnessLufs: -14 }] }),
    assessDelivery({ ...passing, tier: "pack6", outputs: [{ durationSec: 89.9, loudnessLufs: -14 }] }),
    assessDelivery({ ...passing, tier: "pack6", outputs: [{ durationSec: 120.1, loudnessLufs: -14 }] }),
    assessDelivery({ ...passing, outputs: [{ durationSec: 65, loudnessLufs: -15.2 }] }),
    assessDelivery({ ...passing, outputs: [{ durationSec: 65, loudnessLufs: -12.8 }] }),
    assessDelivery({ ...passing, outputs: [{ durationSec: 65, loudnessLufs: null }] }),
    assessDelivery({ ...passing, outputs: [] }),
    assessDelivery({ ...passing, blockedFrames: 1 }),
    assessDelivery({ ...passing, musicPresent: false }),
  ];
  assert.equal(rejected.every((result) => result.ok === false), true);
  assert.equal(loudnessWithinTarget(-15), true);
  assert.equal(loudnessWithinTarget(-13), true);
  assert.equal(loudnessWithinTarget(-15.01), false);
  const loudnorm = `loudnorm stats:\n{\n\t"input_i" : "-14.20",\n\t"input_tp" : "-1.50"\n}`;
  assert.equal(parseLoudnormLufs(loudnorm), -14.2);
  assert.equal(parseLoudnormLufs("no report"), null);
  assert.equal(isCaptchaPage("Please verify you are human"), true);
  assert.equal(isBlockedCapture("Just a moment... Checking your browser"), true);
  assert.equal(isBlockedCapture("Ferries and hotels across the bay."), false);
});

test("espeak is refused unless the local flag is set outside production", () => {
  const local: VoicePolicyEnv = { ALLOW_ESPEAK_FALLBACK: "1" };
  assert.equal(espeakFallbackAllowed(local), true);
  assert.equal(espeakFallbackAllowed({}), false);
  assert.equal(espeakFallbackAllowed({ ALLOW_ESPEAK_FALLBACK: "1", NODE_ENV: "production" }), false);
  assert.equal(espeakFallbackAllowed({ ALLOW_ESPEAK_FALLBACK: "1", VERCEL_ENV: "production" }), false);
  assert.equal(espeakFallbackAllowed({ ALLOW_ESPEAK_FALLBACK: "1", FLY_APP_NAME: "xoomotion-worker" }), false);
  assert.throws(
    () => assertEspeakFallbackDisabledInProduction({ ALLOW_ESPEAK_FALLBACK: "1", NODE_ENV: "production" }),
    /ALLOW_ESPEAK_FALLBACK/,
  );
  assert.doesNotThrow(() => assertEspeakFallbackDisabledInProduction({ NODE_ENV: "production" }));
  assert.doesNotThrow(() => assertEspeakFallbackDisabledInProduction(local));
});

test("synthesize fails closed when HeyGen credentials are missing", async () => {
  const previous = snapshot(["HEYGEN_API_KEY", "ALLOW_ESPEAK_FALLBACK", "NODE_ENV", "VERCEL_ENV", "FLY_APP_NAME"]);
  writeEnv("HEYGEN_API_KEY", undefined);
  writeEnv("ALLOW_ESPEAK_FALLBACK", undefined);
  writeEnv("NODE_ENV", undefined);
  writeEnv("VERCEL_ENV", undefined);
  writeEnv("FLY_APP_NAME", undefined);
  try {
    await assert.rejects(
      () => synthesize({ text: "Hello from the bay.", language: "en", outputBase: join(tmpdir(), "xoomotion-no-voice") }),
      /Premium voice is unavailable: HeyGen credentials are missing/,
    );
    writeEnv("ALLOW_ESPEAK_FALLBACK", "1");
    writeEnv("NODE_ENV", "production");
    await assert.rejects(
      () => synthesize({ text: "Hello from the bay.", language: "en", outputBase: join(tmpdir(), "xoomotion-prod-flag") }),
      /ALLOW_ESPEAK_FALLBACK/,
    );
  } finally {
    restore(previous);
  }
});

test("the local espeak flag is the only machine-voice path, and it does not deliver", async () => {
  const previous = snapshot(["HEYGEN_API_KEY", "ALLOW_ESPEAK_FALLBACK", "NODE_ENV", "VERCEL_ENV", "FLY_APP_NAME"]);
  const directory = await mkdtemp(join(tmpdir(), "xoomotion-espeak-"));
  writeEnv("HEYGEN_API_KEY", undefined);
  writeEnv("NODE_ENV", undefined);
  writeEnv("VERCEL_ENV", undefined);
  writeEnv("FLY_APP_NAME", undefined);
  writeEnv("ALLOW_ESPEAK_FALLBACK", "1");
  try {
    try {
      const spoken = await synthesize({
        text: "Hello from the bay.",
        language: "en",
        outputBase: join(directory, "line"),
      });
      assert.equal(spoken.provider, "espeak");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      assert.equal(/Premium voice is unavailable/.test(message), false);
      assert.match(message, /espeak-ng|ENOENT|spawn/i);
    }
    const gate = assessDelivery({ ...passing, ttsProvider: "espeak" });
    assert.equal(gate.ok, false);
    if (!gate.ok) assert.equal(gate.failures[0]?.code, "voice");
  } finally {
    restore(previous);
    await rm(directory, { recursive: true, force: true });
  }
});

test("the worker boots the ban and checks quality before upload", () => {
  const worker = readFileSync(new URL("../worker/index.ts", import.meta.url), "utf8");
  const render = readFileSync(new URL("../worker/render-job.ts", import.meta.url), "utf8");
  const startup = readFileSync(new URL("../instrumentation.ts", import.meta.url), "utf8");
  assert.match(worker, /assertEspeakFallbackDisabledInProduction/);
  assert.match(startup, /assertEspeakFallbackDisabledInProduction/);
  assert.equal(render.includes('ttsProvider = "espeak"'), false);
  assert.equal(render.includes("sharpBlank"), false);
  const qa = render.indexOf("assessDelivery");
  const upload = render.indexOf("uploadRenderedObject");
  const done = render.indexOf('status: "done"');
  assert.ok(qa > 0 && qa < upload && upload < done);
});

test("an admin alert names the job and whether the credit came back", () => {
  const refunded = renderAdminFailureEmail("XOOBAY", "job_1", "Premium voice is unavailable.", true, "https://xoomotion.com");
  const kept = renderAdminFailureEmail("XOOBAY", "job_1", "Premium voice is unavailable.", false, "https://xoomotion.com");
  assert.match(refunded.text, /job_1/);
  assert.match(refunded.text, /not delivered/);
  assert.match(refunded.text, /credit was returned/);
  assert.match(refunded.text, /没有交付/);
  assert.match(kept.text, /not returned/);
  assert.equal(refunded.links[0], "https://xoomotion.com/en/admin/jobs/job_1");
});

function snapshot(names: string[]) {
  const values = new Map<string, string | undefined>();
  const env = process.env as Record<string, string | undefined>;
  for (const name of names) values.set(name, env[name]);
  return values;
}

function restore(values: Map<string, string | undefined>) {
  const env = process.env as Record<string, string | undefined>;
  for (const [name, value] of values) {
    if (value === undefined) delete env[name];
    else env[name] = value;
  }
}

function writeEnv(name: string, value: string | undefined) {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env[name];
  else env[name] = value;
}
