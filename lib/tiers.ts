import type { Prisma, PrismaClient } from "@prisma/client";
import { musicTier } from "@/lib/music";
import { isVideoLanguage, videoLanguages, type VideoLanguage } from "@/lib/script/types";
import { maxVideoSeconds } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";

export const creditTiers = ["pack1", "pack3", "pack6"] as const;
export type CreditTier = (typeof creditTiers)[number];

export const DEFAULT_STYLE = "professional";

const rank: Record<CreditTier, number> = { pack1: 1, pack3: 3, pack6: 6 };

export type CreditBalances = Record<CreditTier, number>;

export function isCreditTier(value: string | null | undefined): value is CreditTier {
  return value === "pack1" || value === "pack3" || value === "pack6";
}

/** $9.90: English or Simplified Chinese. */
export const pack1Languages = ["en", "zh-CN"] as const;
/** $24.90 adds Japanese, Korean, and Spanish. The other seven languages need $59.90. */
export const pack3Languages = ["en", "zh-CN", "ja", "ko", "es"] as const;

export type LanguageAccess = "two" | "five" | "all";

export function pack1Language(language: string | null | undefined) {
  return language === "en" || language === "zh-CN";
}

export function languageTier(language: string | null | undefined): CreditTier {
  if (!language || (pack1Languages as readonly string[]).includes(language)) return "pack1";
  if ((pack3Languages as readonly string[]).includes(language)) return "pack3";
  return "pack6";
}

export function languagesForTier(tier: CreditTier): VideoLanguage[] {
  if (tier === "pack6") return [...videoLanguages];
  if (tier === "pack3") return [...pack3Languages];
  return [...pack1Languages];
}

export function languageAllowed(language: string, access: LanguageAccess) {
  if (access === "all") return true;
  if (access === "five") return (pack3Languages as readonly string[]).includes(language);
  return pack1Language(language);
}

function higherTier(left: CreditTier, right: CreditTier): CreditTier {
  return rank[left] >= rank[right] ? left : right;
}

export function requiredTier(style: string, music: string | null | undefined, language?: string | null): CreditTier {
  let tier: CreditTier = "pack1";
  tier = higherTier(tier, musicTier(music));
  if (style !== DEFAULT_STYLE) tier = higherTier(tier, "pack3");
  if (language) tier = higherTier(tier, languageTier(language));
  return tier;
}

export function highestTier(balances: CreditBalances): CreditTier | null {
  if (balances.pack6 > 0) return "pack6";
  if (balances.pack3 > 0) return "pack3";
  if (balances.pack1 > 0) return "pack1";
  return null;
}

export function accessFromBalances(balances: CreditBalances) {
  const top = highestTier(balances);
  return {
    balances,
    total: balances.pack1 + balances.pack3 + balances.pack6,
    styles: top === "pack3" || top === "pack6",
    /** two = $9.90, five = $24.90, all = $59.90. */
    languages: (top === "pack6" ? "all" : top === "pack3" ? "five" : "two") as LanguageAccess,
    /** 2 tracks on $9.90, 4 on $24.90, 6 on $59.90. */
    music: top === "pack3" || top === "pack6",
    /** Young man, young woman, deep male, mature female. $9.90 keeps female and male. */
    extendedVoices: top === "pack3" || top === "pack6",
    maxSeconds: maxVideoSeconds(top),
  };
}

export function allocateCredits(balances: CreditBalances, requirements: CreditTier[]) {
  const left: CreditBalances = { ...balances };
  const spent: CreditTier[] = [];
  for (const required of requirements) {
    const pick = creditTiers.find((tier) => rank[tier] >= rank[required] && left[tier] > 0);
    if (!pick) return { ok: false as const, spent };
    left[pick] -= 1;
    spent.push(pick);
  }
  return { ok: true as const, spent };
}

type LedgerReader = Prisma.TransactionClient | PrismaClient;

export async function creditBalances(db: LedgerReader, userId: string, userCredits: number): Promise<CreditBalances> {
  const grouped = await db.creditLedger.groupBy({
    by: ["tier"],
    where: { userId },
    _sum: { delta: true },
  });
  const balances: CreditBalances = { pack1: 0, pack3: 0, pack6: 0 };
  for (const row of grouped) {
    const tier = isCreditTier(row.tier) ? row.tier : "pack1";
    balances[tier] += row._sum.delta ?? 0;
  }
  for (const tier of creditTiers) balances[tier] = Math.max(0, balances[tier]);
  const extra = userCredits - (balances.pack1 + balances.pack3 + balances.pack6);
  if (extra > 0) balances.pack1 += extra;
  return balances;
}

export function primaryJobLanguage(raw: string | null | undefined): VideoLanguage {
  if (!raw) return "en";
  try {
    const parsed: unknown = JSON.parse(raw);
    const first = Array.isArray(parsed) ? parsed[0] : undefined;
    if (typeof first === "string" && isVideoLanguage(first)) return first;
  } catch {
    return "en";
  }
  return "en";
}

export function musicIsCustom(music: string | null | undefined) {
  return musicTier(music) !== "pack1";
}

export async function getCreditAccess(userId: string, credits: number) {
  const prisma = getPrisma();
  if (!prisma) return accessFromBalances({ pack1: Math.max(0, credits), pack3: 0, pack6: 0 });
  return accessFromBalances(await creditBalances(prisma, userId, credits));
}
