import { explainerTune } from "@/lib/explainer-tune";

/** Slowest pause and shortest crossfade used before the voice is sped up. */
export const MIN_SCENE_PAUSE_SEC = 0.32;
export const MIN_TRANSITION_SEC = 0.25;
/** HeyGen stays near 0.88. This is the fastest speed the fit step may request. */
export const MAX_HEYGEN_SPEED = 0.95;

/**
 * Finished length. The logo clip includes the incoming crossfade so the mark
 * stays on screen for the full logo duration after the fade.
 */
export function playbackSeconds(speechSeconds: number, sceneCount: number, pauseSec: number, transitionSec: number) {
  const gaps = Math.max(0, sceneCount - 1);
  const cards = explainerTune.openCardSec + explainerTune.endCardSec + explainerTune.logoEndCardSec;
  return speechSeconds + gaps * pauseSec + cards - 2 * transitionSec;
}

export type PlaybackPlan = {
  pauseSec: number;
  transitionSec: number;
  speed: number;
  respeak: boolean;
  drop: boolean;
};

/**
 * Keep every spoken line. Tighten the quiet gaps first, then raise HeyGen
 * speed slightly. Dropping a line is only reported when even 0.95 is too long.
 */
export function planShorterCut(input: {
  speechSeconds: number;
  sceneCount: number;
  capSeconds: number;
  pauseSec: number;
  transitionSec: number;
  speed: number;
}): PlaybackPlan {
  const fits = (speech: number, pause: number, transition: number) =>
    playbackSeconds(speech, input.sceneCount, pause, transition) <= input.capSeconds;
  if (fits(input.speechSeconds, input.pauseSec, input.transitionSec)) {
    return { pauseSec: input.pauseSec, transitionSec: input.transitionSec, speed: input.speed, respeak: false, drop: false };
  }
  const pauses = [0.4, MIN_SCENE_PAUSE_SEC].filter((pause) => pause < input.pauseSec - 0.001);
  for (const pause of pauses) {
    if (fits(input.speechSeconds, pause, input.transitionSec)) {
      return { pauseSec: pause, transitionSec: input.transitionSec, speed: input.speed, respeak: false, drop: false };
    }
  }
  const pause = Math.min(input.pauseSec, MIN_SCENE_PAUSE_SEC);
  const transitions = [0.3, MIN_TRANSITION_SEC].filter((transition) => transition < input.transitionSec - 0.001);
  for (const transition of transitions) {
    if (fits(input.speechSeconds, pause, transition)) {
      return { pauseSec: pause, transitionSec: transition, speed: input.speed, respeak: false, drop: false };
    }
  }
  const transition = Math.min(input.transitionSec, MIN_TRANSITION_SEC);
  for (const speed of [0.92, MAX_HEYGEN_SPEED]) {
    if (speed <= input.speed + 0.001) continue;
    const scaled = input.speechSeconds * (input.speed / speed);
    if (fits(scaled, pause, transition)) {
      return { pauseSec: pause, transitionSec: transition, speed, respeak: true, drop: false };
    }
  }
  return {
    pauseSec: pause,
    transitionSec: transition,
    speed: Math.max(input.speed, MAX_HEYGEN_SPEED),
    respeak: input.speed < MAX_HEYGEN_SPEED - 0.001,
    drop: true,
  };
}
