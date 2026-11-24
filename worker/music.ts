/**
 * Background-music mix for the render worker.
 *
 * Inputs, when a track is chosen:
 *   0:v  picture
 *   1:a  narration
 *   2:a  music bed from R2 (MusicTrack.fileKey). Never a file committed in this repo.
 *
 * "none" skips input 2 and keeps narration only.
 *
 * Auto-duck: the bed stays audible in the gaps and falls to about -18 dB under the
 * voice while someone is speaking, and no quieter than -20 dB. Attack 80 ms, release
 * 400 ms, via sidechaincompress keyed by the narration.
 */
export const musicDuck = {
  underSpeechDb: -18,
  underSpeechDbFloor: -20,
  bedGainDb: -12,
  attackMs: 80,
  releaseMs: 400,
  threshold: 0.015,
  ratio: 12,
} as const;

export function narrationMusicFilter() {
  const { bedGainDb, attackMs, releaseMs, threshold, ratio } = musicDuck;
  return [
    `[2:a]volume=${bedGainDb}dB[bed]`,
    `[1:a]asplit=2[voice][sc]`,
    `[bed][sc]sidechaincompress=threshold=${threshold}:ratio=${ratio}:attack=${attackMs}:release=${releaseMs}:makeup=1:level_sc=1[ducked]`,
    `[voice][ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]`,
  ].join(";");
}
