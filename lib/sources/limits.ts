export const PPT_MAX_SLIDES = 50;
export const PPT_MAX_BYTES = 50 * 1024 * 1024;
export const DOC_MAX_PAGES = 20;
export const DOC_MAX_BYTES = 20 * 1024 * 1024;
export const MAX_VIDEO_SECONDS_HINT = 60;

export function estimateCut(kind: "website" | "ppt" | "doc", units: number) {
  const count = Math.max(1, units);
  const raw = kind === "ppt" ? count * 8 : kind === "doc" ? count * 10 : 50;
  return { seconds: Math.min(MAX_VIDEO_SECONDS_HINT, raw), credits: 1 };
}
