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

export const MUSIC_DURATION_TOLERANCE_SEC = 0.1;

/** The fitted bed must start at 0 and stop with the picture. */
export function musicSpansVideo(musicSeconds: number, videoSeconds: number, tolerance = MUSIC_DURATION_TOLERANCE_SEC) {
  return Number.isFinite(musicSeconds) && Number.isFinite(videoSeconds) && Math.abs(musicSeconds - videoSeconds) <= tolerance;
}

export function bedCopiesNeeded(bedSeconds: number, videoSeconds: number, crossfadeSeconds: number) {
  if (!(bedSeconds > 0) || !(videoSeconds > 0)) throw new Error("Music bed and video need a positive duration");
  if (bedSeconds + MUSIC_DURATION_TOLERANCE_SEC >= videoSeconds) return 1;
  const cross = Math.min(crossfadeSeconds, bedSeconds / 4);
  const step = Math.max(0.05, bedSeconds - cross);
  return 1 + Math.ceil((videoSeconds - bedSeconds) / step);
}

/**
 * One filter that makes input 0 the full-length bed: looped with a crossfade when it is
 * shorter than the video, trimmed when it is longer, faded in at 0 and out at the end.
 */
export function fittedBedFilter(bedSeconds: number, videoSeconds: number) {
  const fadeOut = Math.min(explainerTune.musicFadeOutSec, videoSeconds / 2);
  const fadeIn = Math.min(explainerTune.musicFadeInSec, Math.max(0.05, videoSeconds / 4));
  const fadeAt = Math.max(0, videoSeconds - fadeOut);
  const copies = bedCopiesNeeded(bedSeconds, videoSeconds, explainerTune.musicLoopCrossfadeSec);
  const finish = `atrim=0:${videoSeconds.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${fadeIn.toFixed(3)},afade=t=out:st=${fadeAt.toFixed(3)}:d=${fadeOut.toFixed(3)}[bed]`;
  if (copies === 1) return `[0:a]${finish}`;
  const cross = Math.min(explainerTune.musicLoopCrossfadeSec, Math.max(0.05, bedSeconds / 4));
  const parts: string[] = [];
  let current = "[0:a]";
  for (let index = 1; index < copies; index += 1) {
    const next = index === copies - 1 ? "[looped]" : `[j${index}]`;
    parts.push(`${current}[${index}:a]acrossfade=d=${cross.toFixed(3)}:c1=tri:c2=tri${next}`);
    current = next;
  }
  parts.push(`[looped]${finish}`);
  return parts.join(";");
}

/**
 * The bed passed here is already fitted to the picture.
 * The narration stream ends before the logo card, and the sidechain closes the bed
 * with it, so the voice is padded to the picture before the mix.
 */
export function narrationMusicFilter(videoSeconds = 0) {
  const { bedGainDb, voiceGainDb, attackMs, releaseMs, threshold, ratio } = musicDuck;
  const pad = videoSeconds > 0 ? `apad=whole_dur=${videoSeconds.toFixed(3)},` : "";
  return [
    `[1:a]volume=${bedGainDb}dB[bed]`,
    `[0:a]${pad}volume=${voiceGainDb}dB,asplit=2[voice][sc]`,
    `[bed][sc]sidechaincompress=threshold=${threshold}:ratio=${ratio}:attack=${attackMs}:release=${releaseMs}:makeup=1:level_sc=1[ducked]`,
    `[voice][ducked]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0[mix]`,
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
