import { durationBand, tierForDuration } from "@/lib/duration";

/** Hard cap for a superadmin or a granted account. Customer packs never use this. */
export const LONG_VIDEO_MAX_MINUTES = 15;
export const LONG_VIDEO_MAX_SECONDS = LONG_VIDEO_MAX_MINUTES * 60;

/** Scenes inside one ffmpeg concat. A 2GB machine cannot hold a 15-minute filter graph. */
export const LONG_SEGMENT_SCENES = 8;
export const LONG_SCENE_SECONDS = 8;

/** One TTS request stays short enough for the 60s HeyGen timeout and a local Kokoro call. */
export const TTS_CHUNK_CHARS = 400;

/**
 * gpt-4o-mini list rates, USD per 1M tokens.
 * Long scripts use this model so a 15-minute draft stays inside the shared $5 monthly cap.
 */
export const GPT4O_MINI_INPUT_USD_PER_MILLION = 0.15;
export const GPT4O_MINI_OUTPUT_USD_PER_MILLION = 0.6;
export const LONG_SCRIPT_MODEL = "gpt-4o-mini";

export type CreditSpendTier = "pack1" | "pack3" | "pack6";

export function privilegeMinutes(input: { role: string; longVideoMinutes: number | null | undefined }) {
  if (input.role === "superadmin") return LONG_VIDEO_MAX_MINUTES;
  const minutes = input.longVideoMinutes;
  if (minutes == null || !Number.isInteger(minutes) || minutes < 1) return 0;
  return Math.min(LONG_VIDEO_MAX_MINUTES, minutes);
}

/** Highest finished length this account may request, in seconds. */
export function renderCeilingSeconds(input: {
  role: string;
  longVideoMinutes: number | null | undefined;
  tierMaxSeconds: number;
}) {
  const customer = durationBand(input.tierMaxSeconds).allowedMax;
  return Math.max(customer, privilegeMinutes(input) * 60);
}

/** Minute choices above the pack window. Empty when the account has no extra privilege. */
export function lengthChoices(customerCapSeconds: number, maxMinutes: number) {
  const start = Math.floor(customerCapSeconds / 60) + 1;
  const choices: number[] = [];
  for (let minute = Math.max(2, start); minute <= maxMinutes; minute += 1) choices.push(minute);
  return choices;
}

/** Blank keeps the pack. Anything other than a 1–2 digit minute count is rejected upstream. */
export function requestedSecondsFromMinutes(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  if (!/^\d{1,2}$/.test(text)) return Number.NaN;
  return Number(text) * 60;
}

export type TargetDecision =
  | { ok: true; maxSeconds: number; targetSeconds: number | null; internal: boolean }
  | { ok: false; reason: "length" };

/**
 * Pack windows stay 60–70s and 90–120s.
 * A request above that window is rejected unless the account may go longer.
 * Superadmin targets above the pack are internal: no credit and no order.
 */
export function decideTargetSeconds(input: {
  role: string;
  grantMinutes: number | null | undefined;
  tierMaxSeconds: number;
  requestedSeconds: number | null;
}): TargetDecision {
  const customerCap = durationBand(input.tierMaxSeconds).allowedMax;
  const cap = renderCeilingSeconds({
    role: input.role,
    longVideoMinutes: input.grantMinutes,
    tierMaxSeconds: input.tierMaxSeconds,
  });
  if (input.requestedSeconds == null) {
    return { ok: true, maxSeconds: input.tierMaxSeconds, targetSeconds: null, internal: false };
  }
  if (!Number.isFinite(input.requestedSeconds)) return { ok: false, reason: "length" };
  const requested = Math.round(input.requestedSeconds);
  if (requested < 60 || requested > cap) return { ok: false, reason: "length" };
  if (requested <= customerCap) {
    return { ok: true, maxSeconds: input.tierMaxSeconds, targetSeconds: null, internal: false };
  }
  return {
    ok: true,
    maxSeconds: requested > 120 ? requested : 90,
    targetSeconds: requested,
    internal: input.role === "superadmin",
  };
}

/** How long the generator should write, given a tier and a stored target. */
export function storedScriptMax(input: {
  role: string;
  grantMinutes: number | null | undefined;
  tierMaxSeconds: number;
  targetSeconds: number | null | undefined;
}) {
  return decideTargetSeconds({
    role: input.role,
    grantMinutes: input.grantMinutes,
    tierMaxSeconds: input.tierMaxSeconds,
    requestedSeconds: input.targetSeconds ?? null,
  });
}

export type RenderCharge =
  | { action: "reject"; reason: "length" }
  | { action: "free" }
  | { action: "spend"; tier: CreditSpendTier };

/**
 * A long superadmin video is free. A granted account still spends one credit.
 * A script above the account ceiling is rejected. Nothing here creates an order.
 */
export function planRenderCharge(input: {
  role: string;
  grantMinutes: number | null | undefined;
  tierMaxSeconds: number;
  scriptSeconds: number;
  featureTier: CreditSpendTier;
  targetSeconds: number | null;
}): RenderCharge {
  const customerCap = durationBand(input.tierMaxSeconds).allowedMax;
  const ceiling = renderCeilingSeconds({
    role: input.role,
    longVideoMinutes: input.grantMinutes,
    tierMaxSeconds: input.tierMaxSeconds,
  });
  if (!(input.scriptSeconds > 0) || input.scriptSeconds > ceiling + 0.05) {
    return { action: "reject", reason: "length" };
  }
  const targetSeconds = input.targetSeconds;
  const expanded = targetSeconds != null && targetSeconds > customerCap;
  if (expanded && targetSeconds != null) {
    const band = durationBand(targetSeconds > 120 ? targetSeconds : 90);
    if (input.scriptSeconds < band.targetMin || input.scriptSeconds > band.allowedMax) {
      return { action: "reject", reason: "length" };
    }
    if (input.role === "superadmin") return { action: "free" };
    return { action: "spend", tier: input.featureTier };
  }
  const durationTier = tierForDuration(input.scriptSeconds, input.featureTier);
  if (!durationTier) return { action: "reject", reason: "length" };
  return { action: "spend", tier: durationTier };
}

export function planLongVideoGrant(input: {
  actor: { role: string } | null;
  action: string;
  minutesRaw: string;
}):
  | { ok: true; minutes: number | null; audit: "long_video_grant" | "long_video_revoke" }
  | { ok: false; reason: "forbidden" | "invalid" } {
  if (input.actor?.role !== "superadmin") return { ok: false, reason: "forbidden" };
  if (input.action === "revoke") return { ok: true, minutes: null, audit: "long_video_revoke" };
  if (input.action !== "grant") return { ok: false, reason: "invalid" };
  const minutes = Number(input.minutesRaw);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > LONG_VIDEO_MAX_MINUTES) {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true, minutes, audit: "long_video_grant" };
}

/** Source must still support a normal 60s explainer. The writer then scales toward the target. */
export function admissionFloor(maxSeconds: number) {
  const band = durationBand(maxSeconds);
  if (band.allowedMax > 120) return durationBand(60).targetMin;
  return band.targetMin;
}

export function segmentBounds(count: number, size = LONG_SEGMENT_SCENES) {
  if (size < 1) throw new Error("Segment size must be positive");
  const bounds: { start: number; end: number }[] = [];
  for (let start = 0; start < count; start += size) {
    bounds.push({ start, end: Math.min(count, start + size) });
  }
  return bounds;
}

/** Split spoken text on sentence boundaries so each TTS call stays under the timeout. */
export function chunkSpeech(text: string, maxChars = TTS_CHUNK_CHARS) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];
  const sentences = clean.split(/(?<=[.!?。！？])\s+/);
  const chunks: string[] = [];
  let current = "";
  const push = (value: string) => {
    const piece = value.trim();
    if (piece) chunks.push(piece);
  };
  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      push(current);
      current = "";
      for (let index = 0; index < sentence.length; index += maxChars) push(sentence.slice(index, index + maxChars));
      continue;
    }
    const next = current ? `${current} ${sentence}` : sentence;
    if (next.length > maxChars) {
      push(current);
      current = sentence;
    } else {
      current = next;
    }
  }
  push(current);
  return chunks;
}

/**
 * Upper bound for one 15-minute script across three styles and two repair passes.
 * Rates are gpt-4o-mini list prices. Kokoro and the free HeyGen voice add $0.
 */
export function estimateLongScriptTokens(targetSeconds: number) {
  const scenes = Math.max(8, Math.round(targetSeconds / LONG_SCENE_SECONDS));
  const words = Math.round(targetSeconds * 2.4);
  const promptPerCall = 1800 + scenes * 40 + 3000;
  const completionPerCall = Math.round(words * 1.4) + scenes * 12;
  const calls = 9;
  return {
    scenes,
    words,
    calls,
    promptTokens: promptPerCall * calls,
    completionTokens: completionPerCall * calls,
  };
}

export function estimateLongScriptUsd(targetSeconds: number) {
  const tokens = estimateLongScriptTokens(targetSeconds);
  const usd =
    (tokens.promptTokens / 1_000_000) * GPT4O_MINI_INPUT_USD_PER_MILLION +
    (tokens.completionTokens / 1_000_000) * GPT4O_MINI_OUTPUT_USD_PER_MILLION;
  return { ...tokens, usd: Math.round(usd * 1000) / 1000 };
}

/**
 * Wall clock on the current Fly machine: shared-cpu-1x, 2048MB, one encode at a time.
 * TTS is about 2× realtime. Each 8s 1080p scene is about 25s to encode. Shots add a few seconds.
 * A second aspect repeats encode and shots. The machine is not resized.
 */
export function estimateRenderMinutes(targetSeconds: number, aspects = 1) {
  const scenes = Math.max(1, Math.round(targetSeconds / LONG_SCENE_SECONDS));
  const shape = Math.max(1, aspects);
  const ttsMin = (targetSeconds / 60) * 2;
  const encodeMin = (scenes * 25 * shape) / 60;
  const shotsMin = (scenes * 4 * shape) / 60;
  return Math.ceil(ttsMin + encodeMin + shotsMin + 4);
}
