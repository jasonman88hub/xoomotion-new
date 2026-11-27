import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { isInquiryStatus } from "@/lib/support/inquiry";

export default function InquiriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Inquiries params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Inquiries({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const status = query.status && isInquiryStatus(query.status) ? query.status : "";
  const where = {
    ...(status ? { status } : {}),
    ...(query.q
      ? {
          OR: [
            { email: { contains: query.q, mode: "insensitive" as const } },
            { name: { contains: query.q, mode: "insensitive" as const } },
            { reference: { contains: query.q, mode: "insensitive" as const } },
            { message: { contains: query.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const rows = await getPrisma()!.supportInquiry.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  const label = (value: string) => (value === "new" ? copy.statusNew : value === "replied" ? copy.statusReplied : value === "closed" ? copy.statusClosed : value);
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.inquiriesTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{copy.inquiriesIntro}</p>
      <form method="get" className="mt-4 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 md:grid-cols-4">
        <input name="q" defaultValue={query.q ?? ""} placeholder={copy.search} aria-label={copy.search} className="h-10 rounded-full border border-[#E2E8F0] px-3 text-sm md:col-span-2" />
        <select name="status" defaultValue={status} aria-label={copy.statusLabel} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{copy.all}</option>
          <option value="new">{copy.statusNew}</option>
          <option value="replied">{copy.statusReplied}</option>
          <option value="closed">{copy.statusClosed}</option>
        </select>
        <Button type="submit" size="sm">
          {copy.search}
        </Button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white" data-testid="admin-inquiries-table">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{copy.received}</th>
              <th className="px-4 py-3 font-medium">{copy.name}</th>
              <th className="px-4 py-3 font-medium">{copy.topic}</th>
              <th className="px-4 py-3 font-medium">{copy.statusLabel}</th>
              <th className="px-4 py-3 font-medium">{copy.view}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-slate-500">
                  {copy.empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-b border-[#F1F5F9] last:border-0">
                  <td className="px-4 py-3">{row.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-500">{row.email}</p>
                  </td>
                  <td className="px-4 py-3">{row.topic}</td>
                  <td className="px-4 py-3">{label(row.status)}</td>
                  <td className="px-4 py-3">
                    <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/inquiries/${row.id}`}>
                      {copy.view}
                    </a>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
