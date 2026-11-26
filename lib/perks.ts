import type { CreditTier } from "@/lib/tiers";

export const ASPECTS = ["16:9", "9:16"] as const;
export type Aspect = (typeof ASPECTS)[number];

export function isAspect(value: string | null | undefined): value is Aspect {
  return value === "16:9" || value === "9:16";
}

/** $24.90 and $59.90 deliver both shapes. $9.90 delivers the one the customer picks. */
export function bothAspects(tier: string | null | undefined) {
  return tier === "pack3" || tier === "pack6";
}

export function aspectsForJob(tier: string | null | undefined, chosen: string | null | undefined): Aspect[] {
  if (bothAspects(tier)) return ["16:9", "9:16"];
  return [isAspect(chosen) ? chosen : "16:9"];
}

export function freeRegenTier(tier: string | null | undefined) {
  return tier === "pack3" || tier === "pack6";
}

/** Only the $9.90 pack appends the small XOOMOTION end card. */
export function xoomotionEndCard(tier: string | null | undefined) {
  return tier !== "pack3" && tier !== "pack6";
}

export function brandKitTier(tier: string | null | undefined) {
  return tier === "pack6";
}

export function normalizeAspect(tier: string | null | undefined, raw: string | null | undefined): "16:9" | "9:16" | "both" {
  if (bothAspects(tier)) return "both";
  return isAspect(raw) ? raw : "16:9";
}

export function tierRank(tier: CreditTier) {
  if (tier === "pack6") return 6;
  if (tier === "pack3") return 3;
  return 1;
}
