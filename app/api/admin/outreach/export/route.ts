import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { leadsToCsv } from "@/lib/outreach/csv";
import { leadFilters, leadWhere } from "@/lib/outreach/filters";
import { getPrisma } from "@/lib/prisma";

export async function GET(request: Request) {
  await connection();
  const user = await currentUser();
  if (!user || user.role !== "admin") return new Response("Forbidden", { status: 403 });
  const prisma = getPrisma();
  if (!prisma) return new Response("Database is not configured", { status: 503 });
  const url = new URL(request.url);
  const filters = leadFilters({
    q: url.searchParams.get("q") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  });
  const leads = await prisma.outreachLead.findMany({
    where: leadWhere(filters),
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const csv = leadsToCsv(leads);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=outreach-leads.csv",
    },
  });
}
