import { explainerTune } from "@/lib/explainer-tune";
import { MAX_VIDEO_SECONDS, MAX_VIDEO_SECONDS_PACK6 } from "@/lib/pricing";
import type { StoredScript } from "@/lib/script/types";
/** Hard ceiling on spoken characters per language version. 60s never needs more. */
export const MAX_NARRATION_CHARS = 1500;

/**
 * HeyGen spoke the zh-CN XOOER script faster than the old guess.
 * 193 han characters and 39 Latin words were estimated at 61.0s of speech.
 * The 54.46s file includes the open card, end card, and watermark; after those
 * holds and the 0.4s crossfades, the speech itself is about 52.7s.
 * 61.0 / 52.7 ≈ 1.16, applied to every speaking rate.
 * heygenSpeed slows that pace by 12 percent.
 * The v3 English XOOER script then estimated 65.6s and measured about 80s,
 * so the writing target is scaled by 80/65.6. Real audio still decides the cut.
 */
const V3_ESTIMATE_SECONDS = 65.6;
const V3_REAL_SECONDS = 80;
const HEYGEN_PACE = ((61.03 / 52.66) * explainerTune.heygenSpeed) / (V3_REAL_SECONDS / V3_ESTIMATE_SECONDS);

const HAN = /[\u3400-\u9fff\uf900-\ufaff]/g;
const KANA = /[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]/g;
const HANGUL = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g;
const THAI = /[\u0e00-\u0e7f]/g;

/**
 * Rough speaking time. Scripts written without spaces (Thai, Japanese kana) used to
 * count as a single "word", so a very long narration passed the 60s check and was
 * only rejected by the worker after paid TTS had already run (and the credit was
 * refunded). Every script is now counted by characters as well as by words.
 */
export function estimateNarrationSeconds(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const han = trimmed.match(HAN)?.length ?? 0;
  const kana = trimmed.match(KANA)?.length ?? 0;
  const hangul = trimmed.match(HANGUL)?.length ?? 0;
  const thai = trimmed.match(THAI)?.length ?? 0;
  const rest = trimmed.replace(HAN, " ").replace(KANA, " ").replace(HANGUL, " ").replace(THAI, " ");
  const words = rest.split(/\s+/).filter((word) => word.length > 0);
  const restChars = words.reduce((sum, word) => sum + word.length, 0);
  const latin = Math.max(words.length / (2.6 * HEYGEN_PACE), restChars / (15 * HEYGEN_PACE));
  return han / (4.2 * HEYGEN_PACE) + kana / (7 * HEYGEN_PACE) + hangul / (5 * HEYGEN_PACE) + thai / (12 * HEYGEN_PACE) + latin;
}

export function narrationChars(script: StoredScript) {
  return Math.max(
    0,
    ...script.versions.map((version) => version.scenes.reduce((sum, scene) => sum + scene.narration.length, 0)),
  );
}

/**
 * Finished-file length: slowed speech, a pause between scenes, the open card,
 * the text end card, and the logo card, minus the three joins that are not
 * padded (open, end, and logo).
 */
export function projectedCutSeconds(speechSeconds: number, sceneCount: number) {
  const gaps = Math.max(0, sceneCount - 1);
  const cards = explainerTune.openCardSec + explainerTune.endCardSec + explainerTune.logoEndCardSec;
  return speechSeconds + gaps * explainerTune.scenePauseSec + cards - 3 * explainerTune.transitionSec;
}

export function estimateScriptSeconds(script: StoredScript) {
  const perVersion = script.versions.map((version) => {
    const speech = version.scenes.reduce((sum, scene) => sum + estimateNarrationSeconds(scene.narration), 0);
    return projectedCutSeconds(speech, version.scenes.length);
  });
  return Math.max(0, ...perVersion);
}

/**
 * 60s tiers run 60–70s. The $59.90 tier runs 90–120s.
 * A target above 120s is the long-video privilege. The floor is 80 percent of the
 * chosen length so the file cannot collapse into a customer pack.
 */
export function durationBand(maxSeconds = MAX_VIDEO_SECONDS) {
  if (maxSeconds > 120) {
    const cap = Math.min(900, Math.max(121, Math.round(maxSeconds)));
    const floor = Math.max(121, Math.round(cap * 0.8));
    return { tierSeconds: cap, targetMin: floor, targetMax: cap, allowedMax: cap };
  }
  if (maxSeconds >= MAX_VIDEO_SECONDS_PACK6) {
    return { tierSeconds: 90, targetMin: 90, targetMax: 120, allowedMax: 120 };
  }
  return { tierSeconds: 60, targetMin: 60, targetMax: 70, allowedMax: 70 };
}

/** A stored script that cannot fill its tier. Render throws, and the failure path returns the credit. */
export function underDurationFloor(script: StoredScript, maxSeconds = MAX_VIDEO_SECONDS) {
  const floor = durationBand(maxSeconds).targetMin;
  const seconds = estimateScriptSeconds(script);
  return { seconds, floor, under: seconds < floor };
}

export function scriptFitsLimit(script: StoredScript, maxSeconds = MAX_VIDEO_SECONDS) {
  const band = durationBand(maxSeconds);
  const seconds = estimateScriptSeconds(script);
  const chars = Math.round((MAX_NARRATION_CHARS * band.allowedMax) / MAX_VIDEO_SECONDS);
  return { seconds, ok: seconds <= band.allowedMax && narrationChars(script) <= chars };
}

/** A cut past 70 seconds needs a $59.90 credit. Nothing may pass 120 seconds. */
export function tierForDuration(seconds: number, featureTier: "pack1" | "pack3" | "pack6") {
  const standard = durationBand(MAX_VIDEO_SECONDS);
  const long = durationBand(MAX_VIDEO_SECONDS_PACK6);
  if (seconds > long.allowedMax) return null;
  if (seconds > standard.allowedMax) return "pack6" as const;
  return featureTier;
}
