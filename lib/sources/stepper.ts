export const STEP_IDS = ["source", "script", "style", "preview", "render"] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Which stepper dot is current. Source is the create page, before a job exists. */
export function stepIndex(status: string | null | undefined): number {
  switch (status) {
    case null:
    case undefined:
    case "":
      return 0;
    case "draft":
    case "browsing":
    case "reading":
    case "script_ready":
      return 1;
    case "choosing":
      return 2;
    case "queued":
    case "rendering":
    case "done":
    case "failed":
    case "canceled":
      return 4;
    default:
      return 1;
  }
}
