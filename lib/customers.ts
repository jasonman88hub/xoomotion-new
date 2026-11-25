import { formatLocation, locationCountry } from "@/lib/geo";
import { getPrisma } from "@/lib/prisma";
import { accountUsage, latestActivity, type CustomerUsageRow } from "@/lib/usage";

export type ListedCustomer = CustomerUsageRow & { id: string; name: string | null; tag: string | null };

export type CustomerFilters = {
  q?: string;
  country?: string;
  place?: string;
  from?: Date;
  to?: Date;
};

export async function loadCustomerRows(filters: CustomerFilters, unknown: string): Promise<ListedCustomer[]> {
  const prisma = getPrisma();
  if (!prisma) return [];
  const users = await prisma.user.findMany({
    where: {
      role: "customer",
      ...(filters.q
        ? {
            OR: [
              { email: { contains: filters.q, mode: "insensitive" } },
              { name: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(filters.from || filters.to
        ? {
            createdAt: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lte: filters.to } : {}),
            },
          }
        : {}),
    },
    include: {
      orders: { select: { status: true, videosGranted: true, amount: true, billingCountry: true, paidAt: true, createdAt: true } },
      jobs: { select: { status: true, creditCharged: true, updatedAt: true, createdAt: true } },
      ledger: { select: { delta: true, reason: true } },
      sessions: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  const place = filters.place?.trim().toLowerCase();
  return users
    .map((user) => {
      const billingCountry = user.orders.find((order) => order.billingCountry)?.billingCountry ?? null;
      const usage = accountUsage({
        credits: user.credits,
        orders: user.orders,
        jobs: user.jobs,
        ledger: user.ledger,
      });
      const country = locationCountry({ country: user.country, billingCountry }, unknown);
      const location = formatLocation(
        { country: user.country, region: user.region, city: user.city, billingCountry },
        unknown,
      );
      return {
        ...usage,
        email: user.email,
        location,
        country,
        signup: user.createdAt,
        tier: user.tier,
        active: latestActivity([user.updatedAt, user.sessions[0]?.createdAt, ...user.jobs.map((job) => job.updatedAt)]),
        id: user.id,
        name: user.name,
        tag: user.adminTag,
      };
    })
    .filter((row) => {
      if (filters.country && row.country !== filters.country) return false;
      if (place && !row.location.toLowerCase().includes(place)) return false;
      return true;
    });
}

export function customersCsv(rows: ListedCustomer[]) {
  const header = ["email", "location", "country", "signup", "tier", "bought", "used", "remaining", "rendered", "lastActive"];
  const lines = rows.map((row) =>
    [row.email, row.location, row.country, row.signup.toISOString(), row.tier, row.bought, row.used, row.remaining, row.rendered, row.active.toISOString()]
      .map((value) => csvCell(String(value)))
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

function csvCell(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  if (/^[=+\-@]/.test(value)) return `'${value}`;
  return value;
}
