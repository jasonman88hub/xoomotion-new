import type { Prisma } from "@prisma/client";

export const ORDER_PAGE_SIZE = 20;

const statuses = ["paid", "pending", "refunded", "partially_refunded", "disputed", "expired", "failed"] as const;
const packs = ["pack1", "pack3", "pack6"] as const;

export type OrderStatusFilter = (typeof statuses)[number];
export type OrderPackFilter = (typeof packs)[number];

export type OrderFilters = {
  status?: OrderStatusFilter;
  pack?: OrderPackFilter;
  from?: Date;
  to?: Date;
  q?: string;
};

export type OrderQuery = {
  status?: string;
  pack?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: string;
};

function oneOf<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  if (!value) return undefined;
  return allowed.find((item) => item === value);
}

function parseDay(value: string | undefined, end: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  const date = end
    ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999))
    : new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (Number.isNaN(date.getTime())) return undefined;
  const check = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return check ? date : undefined;
}

export function parseOrderFilters(input: OrderQuery): OrderFilters {
  const q = input.q?.trim();
  return {
    status: oneOf(input.status, statuses),
    pack: oneOf(input.pack, packs),
    from: parseDay(input.from, false),
    to: parseDay(input.to, true),
    q: q ? q.slice(0, 120) : undefined,
  };
}

export function parsePage(value: string | undefined) {
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1) return 1;
  return page;
}

export function pageWindow(page: number, total: number, pageSize = ORDER_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  return { page: current, pages, skip: (current - 1) * pageSize, take: pageSize, total };
}

export function orderWhere(filters: OrderFilters): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.pack) where.planId = filters.pack;
  if (filters.from || filters.to) {
    where.createdAt = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }
  if (filters.q) {
    where.OR = [
      { email: { contains: filters.q, mode: "insensitive" } },
      { id: { contains: filters.q } },
    ];
  }
  return where;
}

export function userWhere(q: string | undefined): Prisma.UserWhereInput {
  const query = q?.trim();
  if (!query) return {};
  return {
    OR: [
      { email: { contains: query.slice(0, 120), mode: "insensitive" } },
      { name: { contains: query.slice(0, 120), mode: "insensitive" } },
    ],
  };
}

export function orderQueryString(input: OrderQuery, page?: number) {
  const params = new URLSearchParams();
  if (input.q?.trim()) params.set("q", input.q.trim());
  if (input.status) params.set("status", input.status);
  if (input.pack) params.set("pack", input.pack);
  if (input.from) params.set("from", input.from);
  if (input.to) params.set("to", input.to);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function csvCell(value: string | number | null | undefined) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function ordersCsv(rows: {
  id: string;
  email: string;
  planId: string;
  amount: number;
  currency: string;
  status: string;
  videosGranted: number;
  refundShortfall: number;
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
  stripeRefundId: string | null;
  createdAt: Date;
  paidAt: Date | null;
  refundedAt: Date | null;
}[]) {
  const header = [
    "id",
    "email",
    "plan",
    "amount",
    "currency",
    "status",
    "videosGranted",
    "refundShortfall",
    "stripeCheckoutSessionId",
    "stripePaymentIntentId",
    "stripeRefundId",
    "createdAt",
    "paidAt",
    "refundedAt",
  ];
  const lines = rows.map((row) =>
    [
      row.id,
      row.email,
      row.planId,
      row.amount,
      row.currency,
      row.status,
      row.videosGranted,
      row.refundShortfall,
      row.stripeCheckoutSessionId,
      row.stripePaymentIntentId,
      row.stripeRefundId,
      row.createdAt.toISOString(),
      row.paidAt?.toISOString() ?? "",
      row.refundedAt?.toISOString() ?? "",
    ]
      .map((cell) => csvCell(cell))
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

export function orderStatusKey(
  status: string,
): "paid" | "refunded" | "partial" | "disputed" | "expired" | "failed" | "pending" {
  switch (status) {
    case "paid":
      return "paid";
    case "refunded":
      return "refunded";
    case "partially_refunded":
      return "partial";
    case "disputed":
      return "disputed";
    case "expired":
      return "expired";
    case "failed":
      return "failed";
    default:
      return "pending";
  }
}

export function orderStatusLabel(
  status: string,
  labels: {
    paid: string;
    pending: string;
    refunded: string;
    partialRefund: string;
    disputed: string;
    expired: string;
    paymentFailed: string;
  },
) {
  const key = orderStatusKey(status);
  switch (key) {
    case "paid":
      return labels.paid;
    case "refunded":
      return labels.refunded;
    case "partial":
      return labels.partialRefund;
    case "disputed":
      return labels.disputed;
    case "expired":
      return labels.expired;
    case "failed":
      return labels.paymentFailed;
    case "pending":
      return labels.pending;
    default: {
      const exhaustive: never = key;
      return exhaustive;
    }
  }
}
