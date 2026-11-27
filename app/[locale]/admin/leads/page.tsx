import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { cooperationCopy, isLeadStatus, parseCooperation, type CooperationType } from "@/lib/support/lead";

export default function LeadsPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Leads params={params} />
    </Suspense>
  );
}

async function Leads({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const rows = await getPrisma()!.supportLead.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const statusLabel = (value: string) => {
    if (!isLeadStatus(value)) return value;
    switch (value) {
      case "new":
        return copy.statusNew;
      case "handled":
        return copy.statusHandled;
      default: {
        const exhaustive: never = value;
        return exhaustive;
      }
    }
  };
  const typeLabel = (type: CooperationType) => cooperationCopy(copy, type);
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.leadsTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{copy.leadsIntro}</p>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white" data-testid="admin-leads-table">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{copy.received}</th>
              <th className="px-4 py-3 font-medium">{copy.name}</th>
              <th className="px-4 py-3 font-medium">{copy.cooperation}</th>
              <th className="px-4 py-3 font-medium">{copy.needs}</th>
              <th className="px-4 py-3 font-medium">{copy.statusLabel}</th>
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
                <tr key={row.id} className="border-b border-[#F1F5F9] align-top last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap">{row.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-500">{row.email}</p>
                    {row.company ? <p className="text-xs text-slate-500">{row.company}</p> : null}
                    {row.phone ? <p className="text-xs text-slate-500">{row.phone}</p> : null}
                    <p className="text-xs text-slate-400">
                      {row.locale}
                      {row.page ? ` · ${row.page}` : ""}
                    </p>
                    {row.userAgent ? <p className="max-w-[240px] truncate text-xs text-slate-400" title={row.userAgent}>{row.userAgent}</p> : null}
                    {row.ipHash ? <p className="max-w-[240px] truncate text-xs text-slate-400" title={row.ipHash}>{row.ipHash}</p> : null}
                  </td>
                  <td className="px-4 py-3">
                    {parseCooperation(row.cooperation).map(typeLabel).join(", ") || row.cooperation}
                  </td>
                  <td className="max-w-[320px] px-4 py-3">
                    <p className="line-clamp-4 whitespace-pre-wrap text-slate-700" title={row.message}>
                      {row.message}
                    </p>
                  </td>
                  <td className="px-4 py-3">{isLeadStatus(row.status) ? statusLabel(row.status) : row.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
