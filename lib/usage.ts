const PURCHASED = new Set(["paid", "partially_refunded", "refunded", "disputed"]);

export type UsageOrder = { status: string; videosGranted: number; amount: number; billingCountry?: string | null };
export type UsageJob = { status: string; creditCharged: boolean; updatedAt?: Date };
export type UsageLedger = { delta: number; reason: string };

export type UsageSnapshot = {
  bought: number;
  used: number;
  remaining: number;
  rendered: number;
  revenue: number;
  paying: boolean;
};

/** Credits bought, used, and left. Admin rows and the customer dashboard both use this. */
export function accountUsage(input: {
  credits: number;
  orders: UsageOrder[];
  jobs: UsageJob[];
  ledger: UsageLedger[];
}): UsageSnapshot {
  const granted = input.orders
    .filter((order) => PURCHASED.has(order.status))
    .reduce((sum, order) => sum + Math.max(0, order.videosGranted), 0);
  const adjustments = input.ledger
    .filter((row) => row.reason === "seed" || row.reason === "admin_adjust")
    .reduce((sum, row) => sum + row.delta, 0);
  const clawed = input.ledger
    .filter((row) => (row.reason === "refund" || row.reason === "dispute") && row.delta < 0)
    .reduce((sum, row) => sum + row.delta, 0);
  const bought = Math.max(0, granted + adjustments + clawed);
  const used = input.jobs.filter((job) => job.creditCharged).length;
  const remaining = Math.max(0, input.credits);
  const rendered = input.jobs.filter((job) => job.status === "done").length;
  const revenue = input.orders.filter((order) => order.status === "paid").reduce((sum, order) => sum + order.amount, 0);
  const paying = input.orders.some((order) => order.status === "paid" || order.status === "partially_refunded");
  return { bought, used, remaining, rendered, revenue, paying };
}

export function usageTotal(snapshot: UsageSnapshot) {
  return Math.max(snapshot.bought, snapshot.used);
}

export type StudioKpis = {
  customers: number;
  paying: number;
  bought: number;
  used: number;
  outstanding: number;
  revenue: number;
};

export function studioKpis(rows: UsageSnapshot[]): StudioKpis {
  return rows.reduce(
    (sum, row) => ({
      customers: sum.customers + 1,
      paying: sum.paying + (row.paying ? 1 : 0),
      bought: sum.bought + row.bought,
      used: sum.used + row.used,
      outstanding: sum.outstanding + row.remaining,
      revenue: sum.revenue + row.revenue,
    }),
    { customers: 0, paying: 0, bought: 0, used: 0, outstanding: 0, revenue: 0 },
  );
}

export type CustomerSort =
  | "email"
  | "location"
  | "signup"
  | "tier"
  | "bought"
  | "used"
  | "remaining"
  | "rendered"
  | "active";

const SORTS: readonly CustomerSort[] = ["email", "location", "signup", "tier", "bought", "used", "remaining", "rendered", "active"];

export function parseCustomerSort(value: string | undefined): CustomerSort {
  return SORTS.find((item) => item === value) ?? "signup";
}

export function parseSortDir(value: string | undefined): "asc" | "desc" {
  return value === "asc" ? "asc" : "desc";
}

export type CustomerUsageRow = UsageSnapshot & {
  email: string;
  location: string;
  country: string;
  signup: Date;
  tier: string;
  active: Date;
};

export function sortCustomers<T extends CustomerUsageRow>(rows: T[], sort: CustomerSort, dir: "asc" | "desc") {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const cmp = compare(a, b, sort);
    return cmp * sign || a.email.localeCompare(b.email);
  });
}

function compare(a: CustomerUsageRow, b: CustomerUsageRow, sort: CustomerSort) {
  switch (sort) {
    case "email":
      return a.email.localeCompare(b.email);
    case "location":
      return a.location.localeCompare(b.location);
    case "signup":
      return a.signup.getTime() - b.signup.getTime();
    case "tier":
      return a.tier.localeCompare(b.tier);
    case "bought":
      return a.bought - b.bought;
    case "used":
      return a.used - b.used;
    case "remaining":
      return a.remaining - b.remaining;
    case "rendered":
      return a.rendered - b.rendered;
    case "active":
      return a.active.getTime() - b.active.getTime();
    default: {
      const exhaustive: never = sort;
      return exhaustive;
    }
  }
}

export type CountryGroup = { country: string; count: number; bought: number; used: number };

export function countryGroups(rows: { country: string; bought: number; used: number }[]): CountryGroup[] {
  const map = new Map<string, CountryGroup>();
  for (const row of rows) {
    const current = map.get(row.country) ?? { country: row.country, count: 0, bought: 0, used: 0 };
    current.count += 1;
    current.bought += row.bought;
    current.used += row.used;
    map.set(row.country, current);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
}

export function latestActivity(dates: Array<Date | null | undefined>) {
  const times = dates.filter((date): date is Date => date instanceof Date && !Number.isNaN(date.getTime()));
  if (times.length === 0) return new Date(0);
  return new Date(Math.max(...times.map((date) => date.getTime())));
}
