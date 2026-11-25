import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadCustomerRows } from "@/lib/customers";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { pageWindow, parsePage } from "@/lib/orders";
import { formatWhen, requireAdmin } from "@/lib/office";
import { countryGroups, parseCustomerSort, parseSortDir, sortCustomers, usageTotal } from "@/lib/usage";

export default function AdminUsersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Users params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Users({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const copy = dictionary.admin;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const sort = parseCustomerSort(query.sort);
  const dir = parseSortDir(query.dir);
  const baseRows = await loadCustomerRows(
    { q: query.q, from: parseDay(query.from, false), to: parseDay(query.to, true) },
    copy.locationUnknown,
  );
  const countries = [...new Set(baseRows.map((row) => row.country))].sort();
  const place = query.place?.trim().toLowerCase();
  const rows = sortCustomers(
    baseRows.filter((row) => {
      if (query.country && row.country !== query.country) return false;
      if (place && !row.location.toLowerCase().includes(place)) return false;
      return true;
    }),
    sort,
    dir,
  );
  const groups = countryGroups(rows);
  const window = pageWindow(parsePage(query.page), rows.length);
  const pageRows = rows.slice(window.skip, window.skip + window.take);
  const exportQuery = shareQuery({ ...query, page: undefined });
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.usersTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{copy.usersIntro}</p>
        </div>
        <a className="text-sm font-medium text-[#2563EB]" href={`/api/admin/customers/export${exportQuery}`}>
          {copy.exportCsv}
        </a>
      </div>
      <form method="get" className="mt-3 flex flex-wrap items-center gap-2">
        <Input name="q" defaultValue={query.q ?? ""} placeholder={copy.searchUsers} aria-label={copy.searchUsers} className="h-9 max-w-xs" />
        <select name="country" defaultValue={query.country ?? ""} aria-label={copy.filterCountry} className="h-9 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{copy.allCountries}</option>
          {countries.map((country) => (
            <option key={country} value={country}>
              {country}
            </option>
          ))}
        </select>
        <Input name="place" defaultValue={query.place ?? ""} placeholder={copy.filterPlace} aria-label={copy.filterPlace} className="h-9 max-w-[10rem]" />
        <Input name="from" type="date" defaultValue={query.from ?? ""} aria-label={copy.from} className="h-9 max-w-[10rem]" />
        <Input name="to" type="date" defaultValue={query.to ?? ""} aria-label={copy.to} className="h-9 max-w-[10rem]" />
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="dir" value={dir} />
        <Button type="submit" size="sm">
          {copy.search}
        </Button>
      </form>
      <section className="mt-3">
        <h2 className="font-display text-xl font-semibold text-slate-900">{copy.groupTitle}</h2>
        <div className="mt-2 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs uppercase text-slate-500">
              <tr>
                <th className="px-2 py-1 font-medium">{copy.filterCountry}</th>
                <th className="px-2 py-1 font-medium">{copy.kpiCustomers}</th>
                <th className="px-2 py-1 font-medium">{copy.colBought}</th>
                <th className="px-2 py-1 font-medium">{copy.colUsed}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <tr key={group.country} className="border-b border-[#F1F5F9] last:border-0">
                  <td className="px-2 py-1">
                    <Link className="font-medium text-[#1D4ED8]" href={filterHref(locale, query, { country: group.country, page: undefined })}>
                      {group.country}
                    </Link>
                  </td>
                  <td className="px-2 py-1">{group.count}</td>
                  <td className="px-2 py-1">{group.bought}</td>
                  <td className="px-2 py-1">{group.used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <form action="/api/admin/users/bulk" method="post" className="mt-3">
        <input type="hidden" name="locale" value={locale} />
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs uppercase text-slate-500">
              <tr>
                <th className="px-2 py-1" />
                {columns(copy).map((column) => (
                  <th key={column.sort} className="px-2 py-1 font-medium">
                    <Link href={filterHref(locale, query, { sort: column.sort, dir: sort === column.sort && dir === "desc" ? "asc" : "desc", page: undefined })}>
                      {column.label}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-2 py-6 text-slate-500">
                    {copy.empty}
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => {
                  const total = usageTotal(row);
                  const width = total === 0 ? 0 : Math.min(100, Math.round((row.used / total) * 100));
                  return (
                    <tr key={row.id} className="border-b border-[#F1F5F9] last:border-0">
                      <td className="px-2 py-1">
                        <input type="checkbox" name="userId" value={row.id} aria-label={row.email} />
                      </td>
                      <td className="px-2 py-1">
                        <Link className="font-medium text-[#1D4ED8]" href={`/${locale}/admin/users/${row.id}`}>
                          {row.email}
                        </Link>
                        {row.tag ? <span className="ml-1 rounded-full bg-[#EFF6FF] px-1.5 text-xs text-[#1D4ED8]">{row.tag}</span> : null}
                      </td>
                      <td className="px-2 py-1">{row.location}</td>
                      <td className="px-2 py-1">{formatWhen(row.signup, locale)}</td>
                      <td className="px-2 py-1">{row.tier}</td>
                      <td className="px-2 py-1">{row.bought}</td>
                      <td className="px-2 py-1">{row.used}</td>
                      <td className="px-2 py-1">{row.remaining}</td>
                      <td className="px-2 py-1">
                        <div className="flex items-center gap-1">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#EFF6FF]">
                            <div className="h-full bg-[#2563EB]" style={{ width: `${width}%` }} />
                          </div>
                          <span className="text-xs text-slate-500">
                            {row.used}/{total}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-1">{row.rendered}</td>
                      <td className="px-2 py-1">{formatWhen(row.active, locale)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Input name="delta" type="number" defaultValue={1} aria-label={copy.delta} className="h-9 w-20" />
          <Input name="note" required minLength={3} placeholder={copy.notePlaceholder} aria-label={copy.note} className="h-9 max-w-xs" />
          <Button type="submit" size="sm">
            {copy.bulkAdd}
          </Button>
        </div>
      </form>
    </>
  );
}

function columns(copy: ReturnType<typeof getDictionary>["admin"]) {
  return [
    { sort: "email" as const, label: copy.email },
    { sort: "location" as const, label: copy.colLocation },
    { sort: "signup" as const, label: copy.colSignup },
    { sort: "tier" as const, label: copy.colTier },
    { sort: "bought" as const, label: copy.colBought },
    { sort: "used" as const, label: copy.colUsed },
    { sort: "remaining" as const, label: copy.colRemaining },
    { sort: "used" as const, label: copy.colUsage },
    { sort: "rendered" as const, label: copy.colRendered },
    { sort: "active" as const, label: copy.colLastActive },
  ];
}

function filterHref(locale: string, query: Record<string, string | undefined>, patch: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  const next = { ...query, ...patch };
  for (const [key, value] of Object.entries(next)) {
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return `/${locale}/admin/users${text ? `?${text}` : ""}`;
}

function shareQuery(query: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

function parseDay(value: string | undefined, end: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return end ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999)) : new Date(Date.UTC(year, month - 1, day));
}
