import { projectedCutSeconds } from "@/lib/duration";
import { isBrandClose } from "@/lib/script/coherence";

export type FitLine = {
  narration: string;
  /** Measured speech only, before the between-scene pause. */
  seconds: number;
  locked: boolean;
  /** Higher values are dropped first. The hook and the close stay locked. */
  priority: number;
};

export function lineRole(narration: string, index: number) {
  if (index === 0 || isBrandClose(narration)) return { locked: true, priority: 0 };
  if (/18\+|channels|渠道|self-serve|全程托管|fully managed/i.test(narration)) return { locked: false, priority: 5 };
  if (/site builder|自建站|10 major|10 大/i.test(narration)) return { locked: false, priority: 4 };
  if (/14|15|周浦|zhoupu|top\s*3|前三/i.test(narration)) return { locked: false, priority: 2 };
  return { locked: false, priority: 3 };
}

export function measuredCutSeconds(lines: Array<{ seconds: number }>) {
  const speech = lines.reduce((sum, line) => sum + line.seconds, 0);
  return projectedCutSeconds(speech, lines.length);
}

/**
 * Drop the lowest-priority lines until the measured cut fits.
 * Locked lines (hook, brand close) stay. Kept lines do not need new speech.
 */
export function dropToFit(lines: FitLine[], capSeconds: number) {
  const dropped: number[] = [];
  const ranked = lines
    .map((line, index) => ({ ...line, index }))
    .filter((line) => !line.locked)
    .sort((left, right) => right.priority - left.priority || right.seconds - left.seconds);
  for (const line of ranked) {
    if (measuredCutSeconds(lines.filter((_, index) => !dropped.includes(index))) <= capSeconds) break;
    dropped.push(line.index);
  }
  return dropped;
}
