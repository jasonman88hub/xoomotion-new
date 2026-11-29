import { COVER_HOLD_SEC } from "@/lib/cover";

/**
 * Tuned explainer parameters. Change these together: the render, the music mix,
 * and the PR notes all read from here.
 */
export const explainerTune = {
  /** First spoken line stays short enough to land inside about 3 seconds. */
  hookWords: 8,
  /** One sentence, so the scene length is the narration length. */
  sentenceMaxChars: 140,
  /** Crossfade between scenes. */
  transitionSec: 0.4,
  /** Gentle zoom across a scene. 0.04 is 4 percent. */
  kenBurnsZoom: 0.04,
  /** Vertical drift in pixels, a slow scroll rather than a hard cut. */
  kenBurnsDriftPx: 28,
  /** Opening cover hold. Counted inside the tier length. */
  openCardSec: COVER_HOLD_SEC,
  endCardSec: 2.6,
  /** Centered XOOMOTION mark after the spoken close. The music fade still ends with this card. */
  logoEndCardSec: 2,
  /**
   * HeyGen speech speed. 1 is the voice default. 0.88 is 12 percent slower,
   * inside the 10–15 percent Jason asked for. The API allows 0.75–1.25.
   */
  heygenSpeed: 0.88,
  /** Quiet hold between spoken scenes, after the crossfade has taken its overlap. */
  scenePauseSec: 0.5,
  /** Gap between browser actions. BROWSER_ACTION_DELAY_MS overrides this. */
  browserActionDelayMs: 2000,
  /** Jitter is this fraction of the delay, either side. */
  browserJitterRatio: 0.15,
  /** One retry waits this many delays before loading the page again. */
  browserRetryDelays: 2,
  musicFadeInSec: 0.8,
  /** Last 1.8 seconds of the bed fade out so the music ends with the picture. */
  musicFadeOutSec: 1.8,
  /** Overlap when a short bed is repeated. Keeps the restart from clicking. */
  musicLoopCrossfadeSec: 0.75,
  /** Bed level before the sidechain. Gaps stay audible. */
  bedGainDb: -16,
  /** Extra voice gain so narration sits forward of the bed before loudnorm. */
  voiceGainDb: 3,
  /** Target bed drop while someone is speaking, relative to full scale. */
  duckUnderDb: -20,
  duckAttackMs: 60,
  duckReleaseMs: 400,
  duckThreshold: 0.02,
  duckRatio: 8,
  loudnessLufs: -14,
  truePeakDb: -1,
  loudnessRange: 11,
} as const;

/** Silence added after a spoken scene so a pause remains once the crossfade is removed. */
export function narrationTailSeconds(isLastScene: boolean) {
  if (isLastScene) return 0;
  return explainerTune.scenePauseSec + explainerTune.transitionSec;
}
