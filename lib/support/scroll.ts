export type StickMode = "pin-start" | "follow-end" | "paused";

export type LogBox = {
  anchorTop: number;
  anchorHeight: number;
  scrollHeight: number;
  clientHeight: number;
  scrollTop: number;
};

/** A new visitor message always brings the latest question back into view. */
export function stickModeOnSend(): StickMode {
  return "pin-start";
}

/** Pin the latest question so the start of its answer sits just underneath. */
export function anchorMessageIndex(roles: ReadonlyArray<"user" | "assistant">): number {
  for (let index = roles.length - 1; index >= 0; index -= 1) {
    if (roles[index] === "user") return index;
  }
  return roles.length - 1;
}

export function scrollTopFor(
  mode: StickMode,
  input: { anchorTop: number; scrollHeight: number; clientHeight: number; padding?: number },
): number | null {
  const max = Math.max(0, input.scrollHeight - input.clientHeight);
  switch (mode) {
    case "paused":
      return null;
    case "follow-end":
      return max;
    case "pin-start": {
      const padding = input.padding ?? 8;
      return Math.min(max, Math.max(0, input.anchorTop - padding));
    }
    default: {
      const exhaustive: never = mode;
      return exhaustive;
    }
  }
}

export function anchorIsVisible(input: LogBox): boolean {
  const viewTop = input.scrollTop;
  const viewBottom = viewTop + input.clientHeight;
  const anchorBottom = input.anchorTop + input.anchorHeight;
  return anchorBottom > viewTop + 4 && input.anchorTop < viewBottom - 4;
}

/**
 * Ignore the scroll event caused by our own pin. A deliberate move to the
 * bottom follows the tail; a move away from the latest question pauses.
 */
export function stickModeAfterUserScroll(input: {
  matchesProgrammatic: boolean;
  distanceFromBottom: number;
  anchorVisible: boolean;
  threshold?: number;
}): StickMode | null {
  if (input.matchesProgrammatic) return null;
  const threshold = input.threshold ?? 48;
  if (input.distanceFromBottom <= threshold) return "follow-end";
  if (input.anchorVisible) return "pin-start";
  return "paused";
}
