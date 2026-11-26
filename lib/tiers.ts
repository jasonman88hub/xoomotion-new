import type { Prisma, PrismaClient } from "@prisma/client";
import { DEFAULT_MUSIC, type MusicId } from "@/lib/music";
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

/** $9.90 can narrate English or Simplified Chinese. Traditional Chinese and the other ten languages need $24.90 or $39.90. */
export function pack1Language(language: string | null | undefined) {
  return language === "en" || language === "zh-CN";
}

export function requiredTier(style: string, music: string | null | undefined, language?: string | null): CreditTier {
  if ((music ?? DEFAULT_MUSIC) !== DEFAULT_MUSIC) return "pack3";
  if (style !== DEFAULT_STYLE) return "pack3";
  if (language && !pack1Language(language)) return "pack3";
  return "pack1";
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
    /** English and Simplified Chinese only, until a $24.90 or $39.90 credit is available. */
    languages: top === "pack3" || top === "pack6",
    /** Tech, Warm, Calm, and No music. $24.90 and $39.90. */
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

export function primaryJobLanguage(raw: string | null | undefined) {
  if (!raw) return "en";
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && typeof parsed[0] === "string") return parsed[0];
  } catch {
    return "en";
  }
  return "en";
}

export function musicIsCustom(music: string | null | undefined): music is Exclude<MusicId, "tech"> {
  return Boolean(music) && music !== DEFAULT_MUSIC;
}

export async function getCreditAccess(userId: string, credits: number) {
  const prisma = getPrisma();
  if (!prisma) return accessFromBalances({ pack1: Math.max(0, credits), pack3: 0, pack6: 0 });
  return accessFromBalances(await creditBalances(prisma, userId, credits));
}
