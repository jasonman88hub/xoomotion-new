import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { sourceDomain } from "@/lib/insights";
import { getPrisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/roles";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function GET(request: Request) {
  await connection();
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  if (!user || !isAdmin(user)) return new Response("Forbidden", { status: 403 });
  const prisma = getPrisma();
  if (!prisma) return new Response("Unavailable", { status: 503 });
  const url = new URL(request.url);
  const from = parseDay(url.searchParams.get("from"), false);
  const to = parseDay(url.searchParams.get("to"), true);
  const jobs = await prisma.job.findMany({
    where: from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : undefined,
    include: { user: { select: { email: true } } },
    orderBy: { createdAt: "desc" },
    take: 2000,
  });
  const header = ["id", "email", "title", "status", "domain", "style", "createdAt", "updatedAt", "creditCharged", "error"];
  const lines = jobs.map((job) =>
    [job.id, job.user.email, job.title, job.status, sourceDomain(job.sourceUrl), job.style ?? "", job.createdAt.toISOString(), job.updatedAt.toISOString(), String(job.creditCharged), job.error ?? ""]
      .map(csvCell)
      .join(","),
  );
  return new Response([header.join(","), ...lines].join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=jobs.csv",
    },
  });
}

function csvCell(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  if (/^[=+\-@]/.test(value)) return `'${value}`;
  return value;
}

function parseDay(value: string | null, end: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return end ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999)) : new Date(Date.UTC(year, month - 1, day));
}
