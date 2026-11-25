import type { Prisma } from "@prisma/client";

const LEAD_STATUSES = ["new", "personal", "no_mx", "sent", "suppressed"] as const;

export function leadFilters(query: { q?: string; status?: string; page?: string }) {
  const status = LEAD_STATUSES.find((item) => item === query.status);
  const q = query.q?.trim() || undefined;
  const page = Number(query.page);
  return { q, status, page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1 };
}

export function leadWhere(filters: { q?: string; status?: string }): Prisma.OutreachLeadWhereInput {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.q
      ? {
          OR: [
            { email: { contains: filters.q, mode: "insensitive" } },
            { company: { contains: filters.q, mode: "insensitive" } },
            { domain: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

export function leadQueryString(query: { q?: string; status?: string }, page?: number) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (page && page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `?${text}` : "";
}
