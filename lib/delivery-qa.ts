import { durationBand } from "@/lib/duration";
import { maxVideoSeconds } from "@/lib/pricing";
import { coherenceProblems } from "@/lib/script/coherence";

/** HeyGen is the only voice a customer may receive. */
export const PREMIUM_TTS_PROVIDER = "heygen";

export const LOUDNESS_TARGET_LUFS = -14;
export const LOUDNESS_TOLERANCE_LU = 1;

export const BLOCKED_FRAME_MESSAGE = "A block or captcha frame was captured. This video was not delivered.";
export const MISSING_FRAME_MESSAGE = "A scene has no page frame. This video was not delivered.";
export const MISSING_NARRATION_MESSAGE = "A scene has no narration. This video was not delivered.";

/**
 * Measured length of the finished file, including the opening card and the end card.
 * The floor and cap come from durationBand: 60–70s, or 90–120s on the $59.90 pack.
 */
export function durationWindow(tier: string | null | undefined) {
  const band = durationBand(maxVideoSeconds(tier));
  return { floorSec: band.targetMin, capSec: band.allowedMax };
}

export type DeliveryOutput = {
  durationSec: number;
  loudnessLufs: number | null;
};

export type DeliveryCheck = {
  ttsProvider: string | null;
  tier: string | null;
  outputs: DeliveryOutput[];
  blockedFrames: number;
  /** False only when the customer chose narration with no bed (`musicId` "none"). */
  musicRequired: boolean;
  musicPresent: boolean;
  /** Spoken lines, when the caller has them. A list of facts fails the gate. */
  narration?: string[];
  language?: string;
  /** Customer delivery allows HeyGen only. An internal long job may also allow Kokoro. */
  allowedVoices?: string[];
  /** Set for a long-video target. Customer packs keep durationWindow(tier). */
  window?: { floorSec: number; capSec: number };
};

export type QaFailure = {
  code: "voice" | "duration" | "loudness" | "blocked" | "music" | "coherence";
  message: string;
};

export function assessDelivery(input: DeliveryCheck): { ok: true } | { ok: false; failures: QaFailure[] } {
  const failures: QaFailure[] = [];
  const allowedVoices = input.allowedVoices ?? [PREMIUM_TTS_PROVIDER];
  if (!input.ttsProvider || !allowedVoices.includes(input.ttsProvider)) {
    const engine = input.ttsProvider?.trim() || "missing";
    failures.push({
      code: "voice",
      message: `Voice engine is ${engine}. Only the HeyGen voice can be delivered.`,
    });
  }
  const window = input.window ?? durationWindow(input.tier);
  if (input.outputs.length === 0) {
    failures.push({
      code: "duration",
      message: `Duration was not measured. This tier must be ${window.floorSec}-${window.capSec}s.`,
    });
    failures.push({
      code: "loudness",
      message: `Loudness was not measured. It must be within ${LOUDNESS_TOLERANCE_LU} LU of ${LOUDNESS_TARGET_LUFS} LUFS.`,
    });
  }
  for (const output of input.outputs) {
    if (!durationInWindow(output.durationSec, window)) {
      failures.push({
        code: "duration",
        message: `Duration is ${output.durationSec.toFixed(1)}s. This tier must be ${window.floorSec}-${window.capSec}s.`,
      });
    }
    if (!loudnessWithinTarget(output.loudnessLufs)) {
      const measured = output.loudnessLufs == null ? "unmeasured" : `${output.loudnessLufs.toFixed(1)} LUFS`;
      failures.push({
        code: "loudness",
        message: `Loudness is ${measured}. It must be within ${LOUDNESS_TOLERANCE_LU} LU of ${LOUDNESS_TARGET_LUFS} LUFS.`,
      });
    }
  }
  if (input.blockedFrames > 0) {
    failures.push({ code: "blocked", message: BLOCKED_FRAME_MESSAGE });
  }
  if (input.musicRequired && !input.musicPresent) {
    failures.push({ code: "music", message: "Background music is missing. This video was not delivered." });
  }
  if (input.narration && input.narration.length > 0) {
    const disjointed = coherenceProblems(input.narration, input.language ?? "en");
    if (disjointed.length > 0) {
      failures.push({
        code: "coherence",
        message: `Narration does not connect. ${disjointed[0] ?? "The lines read as a list."}`,
      });
    }
  }
  if (failures.length > 0) return { ok: false, failures };
  return { ok: true };
}

export function durationInWindow(seconds: number, window: { floorSec: number; capSec: number }) {
  return Number.isFinite(seconds) && seconds >= window.floorSec && seconds <= window.capSec;
}

export function loudnessWithinTarget(
  lufs: number | null,
  target = LOUDNESS_TARGET_LUFS,
  tolerance = LOUDNESS_TOLERANCE_LU,
) {
  return lufs != null && Number.isFinite(lufs) && Math.abs(lufs - target) <= tolerance;
}

/** Integrated loudness from an ffmpeg loudnorm JSON report on stderr. */
export function parseLoudnormLufs(stderr: string) {
  const start = stderr.lastIndexOf("{");
  const end = stderr.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(stderr.slice(start, end + 1)) as { input_i?: string };
    const value = Number(parsed.input_i);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}
