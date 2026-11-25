import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { OutreachFrame, OutreachNotice, outreachStatusLabel } from "@/components/app/outreach-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { leadFilters, leadQueryString, leadWhere } from "@/lib/outreach/filters";
import { requireSuperAdmin } from "@/lib/office";
import { pageWindow } from "@/lib/orders";
import { getPrisma } from "@/lib/prisma";

const selectClass = "h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm";

export default function OutreachLeadsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string; notice?: string; imported?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Leads params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Leads({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string; notice?: string; imported?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const copy = dictionary.outreach;
  const gate = await requireSuperAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const filters = leadFilters(query);
  const where = leadWhere(filters);
  const prisma = getPrisma()!;
  const total = await prisma.outreachLead.count({ where });
  const window = pageWindow(filters.page, total);
  const leads = await prisma.outreachLead.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: window.skip,
    take: window.take,
  });
  const next = `/${locale}/admin/outreach/leads`;
  return (
    <OutreachFrame locale={locale} path="/admin/outreach/leads" user={gate.user} copy={copy}>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.leadsTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{copy.leadsIntro}</p>
      <OutreachNotice code={query.notice} imported={query.imported} copy={copy} />
      <form method="post" action="/api/admin/outreach" className="mt-6 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="action" value="import" />
        <Label htmlFor="csv">{copy.import}</Label>
        <Textarea id="csv" name="csv" className="min-h-28 font-mono text-xs" placeholder="email,company,domain" />
        <p className="text-xs text-slate-500">{copy.importHint}</p>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="flagPersonal" value="yes" />
          {copy.flagPersonal}
        </label>
        <Button type="submit" size="sm" className="w-fit">
          {copy.importCta}
        </Button>
      </form>
      <form method="get" className="mt-4 flex flex-wrap items-center gap-3">
        <Input name="q" defaultValue={query.q ?? ""} placeholder={copy.search} aria-label={copy.search} className="h-10 max-w-sm" />
        <select name="status" defaultValue={query.status ?? ""} aria-label={dictionary.admin.status} className={selectClass}>
          <option value="">{copy.statusAll}</option>
          <option value="new">{copy.statusNew}</option>
          <option value="personal">{copy.statusPersonal}</option>
          <option value="no_mx">{copy.statusNoMx}</option>
          <option value="sent">{copy.statusSent}</option>
          <option value="suppressed">{copy.statusSuppressed}</option>
        </select>
        <Button type="submit" size="sm">
          {dictionary.admin.filter}
        </Button>
        <a href={next} className="text-sm font-medium text-[#2563EB]">
          {dictionary.admin.clear}
        </a>
        <a href={`/api/admin/outreach/export${leadQueryString(query)}`} className="text-sm font-medium text-[#2563EB]">
          {dictionary.admin.exportCsv}
        </a>
        <p className="text-sm text-slate-500">{copy.results.replace("{count}", String(total))}</p>
      </form>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{copy.company}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.email}</th>
              <th className="px-4 py-3 font-medium">{copy.source}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.status}</th>
              <th className="px-4 py-3 font-medium">{copy.snippet}</th>
            </tr>
          </thead>
          <tbody>
            {leads.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-slate-500">
                  {dictionary.admin.empty}
                </td>
              </tr>
            ) : (
              leads.map((lead) => (
                <tr key={lead.id} className="border-b border-[#F1F5F9] align-top last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{lead.company}</p>
                    <p className="text-xs text-slate-500">{lead.domain}</p>
                  </td>
                  <td className="px-4 py-3">{lead.email}</td>
                  <td className="max-w-56 px-4 py-3 break-all text-slate-600">{lead.sourceUrl}</td>
                  <td className="px-4 py-3">
                    <p>{outreachStatusLabel(lead.status, copy)}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {lead.status !== "suppressed" ? (
                        <>
                          <LeadAction locale={locale} next={next} leadId={lead.id} action="no" label={copy.markNo} />
                          <LeadAction locale={locale} next={next} leadId={lead.id} action="replied" label={copy.markReplied} />
                        </>
                      ) : null}
                      {lead.personal && lead.status !== "suppressed" ? (
                        <LeadAction locale={locale} next={next} leadId={lead.id} action="allow" label={copy.allowSend} />
                      ) : null}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-slate-600">{lead.snippet || lead.title}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {window.pages > 1 ? (
        <div className="mt-4 flex gap-3 text-sm">
          {window.page > 1 ? (
            <a className="font-medium text-[#2563EB]" href={`${next}${leadQueryString(query, window.page - 1)}`}>
              {dictionary.admin.prev}
            </a>
          ) : null}
          {window.page < window.pages ? (
            <a className="font-medium text-[#2563EB]" href={`${next}${leadQueryString(query, window.page + 1)}`}>
              {dictionary.admin.next}
            </a>
          ) : null}
        </div>
      ) : null}
    </OutreachFrame>
  );
}

function LeadAction({
  locale,
  next,
  leadId,
  action,
  label,
}: {
  locale: string;
  next: string;
  leadId: string;
  action: string;
  label: string;
}) {
  return (
    <form method="post" action="/api/admin/outreach">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="action" value="lead" />
      <input type="hidden" name="leadAction" value={action} />
      <input type="hidden" name="leadId" value={leadId} />
      <button type="submit" className="text-xs font-medium text-[#2563EB]">
        {label}
      </button>
    </form>
  );
}
