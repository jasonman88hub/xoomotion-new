import { isCoverFormat } from "@/lib/cover";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/env";
import type { Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { refundRenderCredit } from "@/lib/jobs";
import { adminDenial, superAdminDenial } from "@/lib/roles";

export const faintGrid = {
  backgroundColor: "#F7FAFF",
  backgroundImage:
    "linear-gradient(rgba(37,99,235,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.08) 1px, transparent 1px)",
  backgroundSize: "28px 28px",
} as const;

export type OutputFile = {
  name: string;
  language: string;
  format: string;
  href: string;
};

export function parseOutput(raw: string | null, jobId: string) {
  if (!raw) return { poster: null as string | null, files: [] as OutputFile[] };
  try {
    const parsed = JSON.parse(raw) as {
      poster?: string;
      files?: { name: string; language: string; format: string; href?: string }[];
    };
    const files = (parsed.files ?? []).map((file) => ({
      name: file.name,
      language: file.language,
      format: file.format,
      href: file.href ?? `/api/jobs/${jobId}/download?file=${encodeURIComponent(file.name)}`,
    }));
    const named = typeof parsed.poster === "string" ? parsed.poster : "";
    const posterFile =
      files.find((file) => file.name === named) ??
      files.find((file) => file.format === "cover-16:9") ??
      files.find((file) => isCoverFormat(file.format));
    const poster = posterFile?.href ?? (named.startsWith("/") || named.startsWith("http") ? named : null);
    return { poster, files };
  } catch {
    return { poster: null, files: [] };
  }
}

export function parseLanguages(raw: string) {
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [raw];
  } catch {
    return raw ? [raw] : [];
  }
}

export function formatJobLanguages(raw: string, names: Record<string, string>) {
  const codes = parseLanguages(raw);
  if (codes.length === 0) return "";
  return codes.map((code) => names[code] ?? code).join(", ");
}

export function displayName(user: { name: string | null; email: string }) {
  const name = user.name?.trim();
  if (name) return name;
  return user.email.split("@")[0] ?? user.email;
}

export function formatWhen(date: Date, locale: string) {
  const tag = locale === "en" ? "en-US" : locale;
  return new Intl.DateTimeFormat(tag, {
    month: "short",
    day: "numeric",
    year: "numeric",
    numberingSystem: "latn",
  }).format(date);
}

function redirectIfPasswordChange(locale: Locale, user: { mustChangePassword: boolean } | null) {
  if (user?.mustChangePassword) redirect(`/${locale}/account/password`);
}

export async function requireCustomer(locale: Locale, nextPath: string) {
  if (!isDatabaseConfigured()) return { configured: false as const, user: null };
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login?next=${encodeURIComponent(nextPath)}`);
  redirectIfPasswordChange(locale, user);
  return { configured: true as const, user };
}

export async function requireAdmin(locale: Locale) {
  if (!isDatabaseConfigured()) return { configured: false as const, user: null };
  const user = await currentUser();
  const denial = adminDenial(user);
  if (denial === "login" || !user) redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/admin`)}`);
  redirectIfPasswordChange(locale, user);
  if (denial === "dashboard") redirect(`/${locale}/dashboard`);
  return { configured: true as const, user };
}

export async function requireSuperAdmin(locale: Locale) {
  if (!isDatabaseConfigured()) return { configured: false as const, user: null };
  const user = await currentUser();
  const denial = superAdminDenial(user);
  if (denial === "login" || !user) redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/admin`)}`);
  redirectIfPasswordChange(locale, user);
  if (denial === "admin") redirect(`/${locale}/admin`);
  if (denial === "dashboard") redirect(`/${locale}/dashboard`);
  return { configured: true as const, user };
}

function utcDay(date: Date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function revenueSeries(
  orders: { amount: number; status: string; paidAt: Date | null; createdAt: Date }[],
  days = 14,
) {
  const today = utcDay(new Date());
  return Array.from({ length: days }, (_, index) => {
    const day = today - (days - 1 - index) * 86400000;
    const amount = orders.reduce((sum, order) => {
      if (order.status !== "paid") return sum;
      const when = order.paidAt ?? order.createdAt;
      return utcDay(when) === day ? sum + order.amount : sum;
    }, 0);
    const label = String(new Date(day).getUTCDate());
    return { label, amount };
  });
}

export async function loadAdminMetrics() {
  const prisma = getPrisma();
  if (!prisma) return null;
  const now = Date.now();
  const start30 = new Date(now - 30 * 86400000);
  const start7 = new Date(now - 7 * 86400000);
  const startToday = new Date(utcDay(new Date()));
  const [orders, newUsers, jobs] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: start30 } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count({ where: { createdAt: { gte: start30 }, role: "customer" } }),
    prisma.job.findMany({
      where: { createdAt: { gte: start30 }, status: { in: ["done", "failed"] } },
      select: { status: true },
    }),
  ]);
  const paid = orders.filter((order) => order.status === "paid");
  const sumSince = (from: Date) =>
    paid.reduce((sum, order) => {
      const when = order.paidAt ?? order.createdAt;
      return when >= from ? sum + order.amount : sum;
    }, 0);
  const done = jobs.filter((job) => job.status === "done").length;
  const failed = jobs.filter((job) => job.status === "failed").length;
  const finished = done + failed;
  return {
    revenueToday: sumSince(startToday),
    revenue7: sumSince(start7),
    revenue30: sumSince(start30),
    orders30: paid.length,
    newUsers,
    rendered: done,
    failureRate: finished === 0 ? 0 : failed / finished,
    series: revenueSeries(orders),
  };
}

export async function setAccountDisabled(input: { actorId: string; userId: string; disabled: boolean }) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  if (input.actorId === input.userId && input.disabled) return { ok: false as const, reason: "self" as const };
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) return { ok: false as const, reason: "missing" as const };
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { disabled: input.disabled, disabledAt: input.disabled ? new Date() : null },
    });
    if (input.disabled) await tx.session.deleteMany({ where: { userId: user.id } });
  });
  return { ok: true as const };
}

export async function adjustCredits(input: {
  actorId: string;
  userId: string;
  delta: number;
  note: string;
  tier: string;
}) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: input.userId } });
    if (!user) return null;
    const credits = Math.max(0, user.credits + input.delta);
    await tx.user.update({ where: { id: user.id }, data: { credits } });
    await tx.creditLedger.create({
      data: {
        userId: user.id,
        delta: input.delta,
        tier: input.tier,
        reason: "admin_adjust",
        note: input.note,
        actorId: input.actorId,
      },
    });
    return credits;
  });
}

export async function adminJobAction(jobId: string, action: "retry" | "cancel") {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return null;
  const stamp = new Date().toISOString().slice(11, 16);
  const line = action === "retry" ? `${stamp} Retried from the admin queue.` : `${stamp} Canceled from the admin queue.`;
  const log = [job.log, line].filter(Boolean).join("\n");
  if (action === "cancel") {
    if (job.status === "done") return "done";
    await prisma.job.update({
      where: { id: job.id },
      data: { status: "canceled", progress: job.progress, error: null, log },
    });
    if (job.creditCharged) await refundRenderCredit(job.id);
    return "canceled";
  }
  // A retry re-renders for free, so it is only allowed while the original charge still
  // stands. A failed job already refunded its credit; the customer re-renders from the
  // dashboard (which charges again), or an admin grants a credit first.
  if (!job.creditCharged || job.status === "done") return "not_charged";
  await prisma.job.update({
    where: { id: job.id },
    data: { status: "queued", progress: 0, error: null, log },
  });
  return "queued";
}
