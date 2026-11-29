import { getPrisma } from "@/lib/prisma";

export const EVENT_TYPES = [
  "visit",
  "login",
  "signup",
  "draft",
  "script_edit",
  "purchase",
  "render",
  "download",
  "refund",
  "long_video_grant",
  "long_video_revoke",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export async function recordEvent(input: {
  type: EventType;
  userId?: string | null;
  jobId?: string | null;
  meta?: Record<string, string | number | boolean | null>;
}) {
  try {
    const prisma = getPrisma();
    if (!prisma) return;
    await prisma.event.create({
      data: {
        type: input.type,
        userId: input.userId ?? null,
        jobId: input.jobId ?? null,
        meta: JSON.stringify(input.meta ?? {}),
      },
    });
  } catch {
    // Tracking must not block the action that just succeeded.
  }
}

export async function recordVisit(userId: string) {
  const prisma = getPrisma();
  if (!prisma) return;
  const since = new Date(Date.now() - 6 * 60 * 60 * 1000);
  const recent = await prisma.event.findFirst({
    where: { userId, type: "visit", createdAt: { gte: since } },
    select: { id: true },
  });
  if (recent) return;
  await recordEvent({ type: "visit", userId });
}
