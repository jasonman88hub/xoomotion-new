import { explainerTune } from "@/lib/explainer-tune";

/**
 * Background-music mix for the render worker.
 *
 * Inputs, when a track is chosen:
 *   0:a  narration (and the quiet end card)
 *   1:a  looped music bed bundled in public/audio/beds
 *
 * "none" skips the bed and only loudness-normalizes the narration.
 *
 * The bed is faded in and out, then sidechain-ducked under the voice.
 * A two-pass loudnorm after the mix targets -14 LUFS and -1 dBTP.
 */
export const musicDuck = {
  underSpeechDb: -18,
  underSpeechDbFloor: -20,
  bedGainDb: -12,
  voiceGainDb: 3,
  attackMs: 80,
  releaseMs: 400,
  threshold: 0.015,
  ratio: 12,
} as const;

/** fadeOutStartSec is measured from the start of the finished video. Omitted in unit checks. */
export function narrationMusicFilter(fadeOutStartSec = 0) {
  const { bedGainDb, voiceGainDb, attackMs, releaseMs, threshold, ratio } = musicDuck;
  const fadeOut = Math.max(0, fadeOutStartSec).toFixed(3);
  return [
    `[1:a]volume=${bedGainDb}dB,afade=t=in:st=0:d=${explainerTune.musicFadeInSec},afade=t=out:st=${fadeOut}:d=${explainerTune.musicFadeOutSec}[bed]`,
    `[0:a]volume=${voiceGainDb}dB,asplit=2[voice][sc]`,
    `[bed][sc]sidechaincompress=threshold=${threshold}:ratio=${ratio}:attack=${attackMs}:release=${releaseMs}:makeup=1:level_sc=1[ducked]`,
    `[voice][ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[mix]`,
  ].join(";");
}

export function loudnormFilter(measured?: {
  input_i: string;
  input_tp: string;
  input_lra: string;
  input_thresh: string;
  target_offset: string;
}) {
  const base = `I=${explainerTune.loudnessLufs}:TP=${explainerTune.truePeakDb}:LRA=${explainerTune.loudnessRange}:linear=true`;
  if (!measured) return `loudnorm=${base}:print_format=json`;
  return [
    `loudnorm=${base}`,
    `measured_I=${measured.input_i}`,
    `measured_TP=${measured.input_tp}`,
    `measured_LRA=${measured.input_lra}`,
    `measured_thresh=${measured.input_thresh}`,
    `offset=${measured.target_offset}`,
  ].join(":");
}
