import type { PrismaClient } from "@prisma/client";
import { readEnv } from "@/lib/env";

/**
 * Drafting is free to try, but every draft runs the LLM three times per language,
 * renders three preview images and stores them. Cap drafts per rolling 24 hours so a
 * script (or a pile of throwaway accounts) cannot run up OpenAI and storage costs.
 * Defaults: 5 for accounts that never paid, 30 once an account has credits or a paid order.
 */
export const DRAFT_WINDOW_MS = 24 * 60 * 60 * 1000;

function intEnv(name: string, fallback: number) {
  const value = Number(readEnv(name));
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

export function draftLimit(hasPaid: boolean) {
  return hasPaid ? intEnv("DRAFT_DAILY_LIMIT_PAID", 30) : intEnv("DRAFT_DAILY_LIMIT_FREE", 5);
}

export async function draftAllowed(prisma: PrismaClient, user: { id: string; credits: number }, now = new Date()) {
  const paidOrders = user.credits > 0 ? 1 : await prisma.order.count({ where: { userId: user.id, status: "paid" } });
  const limit = draftLimit(paidOrders > 0);
  const recent = await prisma.job.count({
    // Paid renders flip creditCharged, so this counts drafts that were never bought.
    where: { userId: user.id, creditCharged: false, createdAt: { gte: new Date(now.getTime() - DRAFT_WINDOW_MS) } },
  });
  return { ok: recent < limit, recent, limit };
}
