import { Suspense } from "react";
import { connection } from "next/server";
import { StatusBadge } from "@/components/admin/record-cards";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { isInquiryStatus, isInquiryTopic } from "@/lib/support/inquiry";
import { cooperationCopy, isLeadStatus, parseCooperation, topicCopy, type CooperationType } from "@/lib/support/lead";

export default function LeadsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string; tab?: string }>;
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
  searchParams: Promise<{ q?: string; status?: string; tab?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const archive = query.tab === "archive";
  const prisma = getPrisma()!;
  const q = query.q?.trim() ?? "";
  const leadStatus = query.status && isLeadStatus(query.status) ? query.status : "";
  const inquiryStatus = query.status && isInquiryStatus(query.status) ? query.status : "";
  const leads = archive
    ? []
    : await prisma.supportLead.findMany({
        where: {
          ...(leadStatus ? { status: leadStatus } : {}),
          ...(q
            ? {
                OR: [
                  { email: { contains: q, mode: "insensitive" as const } },
                  { name: { contains: q, mode: "insensitive" as const } },
                  { reference: { contains: q, mode: "insensitive" as const } },
                  { message: { contains: q, mode: "insensitive" as const } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      });
  const inquiries = archive
    ? await prisma.supportInquiry.findMany({
        where: {
          ...(inquiryStatus ? { status: inquiryStatus } : {}),
          ...(q
            ? {
                OR: [
                  { email: { contains: q, mode: "insensitive" as const } },
                  { name: { contains: q, mode: "insensitive" as const } },
                  { reference: { contains: q, mode: "insensitive" as const } },
                  { message: { contains: q, mode: "insensitive" as const } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      })
    : [];
  const typeLabel = (type: CooperationType) => cooperationCopy(copy, type);
  const leadStatusLabel = (value: string) => (value === "handled" ? copy.statusHandled : copy.statusNew);
  const inquiryStatusLabel = (value: string) =>
    value === "replied" ? copy.statusReplied : value === "closed" ? copy.statusClosed : copy.statusNew;
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.leadsTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{copy.leadsIntro}</p>
      <nav className="mt-4 flex gap-2" aria-label={copy.leadsTitle}>
        <a
          href={`/${locale}/admin/leads`}
          className={archive ? "rounded-full border border-[#E2E8F0] px-3 py-1 text-sm" : "rounded-full bg-[#2563EB] px-3 py-1 text-sm text-white"}
        >
          {copy.leadsTitle}
        </a>
        <a
          href={`/${locale}/admin/leads?tab=archive`}
          data-testid="admin-leads-archive"
          className={archive ? "rounded-full bg-[#2563EB] px-3 py-1 text-sm text-white" : "rounded-full border border-[#E2E8F0] px-3 py-1 text-sm"}
        >
          {copy.archiveTab}
        </a>
      </nav>
      <form method="get" className="mt-4 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 md:grid-cols-4">
        {archive ? <input type="hidden" name="tab" value="archive" /> : null}
        <input name="q" defaultValue={q} placeholder={copy.search} aria-label={copy.search} className="h-10 rounded-full border border-[#E2E8F0] px-3 text-sm md:col-span-2" />
        <select name="status" defaultValue={archive ? inquiryStatus : leadStatus} aria-label={copy.statusLabel} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{copy.all}</option>
          {archive ? (
            <>
              <option value="new">{copy.statusNew}</option>
              <option value="replied">{copy.statusReplied}</option>
              <option value="closed">{copy.statusClosed}</option>
            </>
          ) : (
            <>
              <option value="new">{copy.statusNew}</option>
              <option value="handled">{copy.statusHandled}</option>
            </>
          )}
        </select>
        <Button type="submit" size="sm">
          {copy.search}
        </Button>
      </form>
      {archive ? (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white" data-testid="admin-leads-archive-table">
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
              {inquiries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-slate-500">
                    {copy.empty}
                  </td>
                </tr>
              ) : (
                inquiries.map((row) => (
                  <tr key={row.id} className="border-b border-[#F1F5F9] last:border-0">
                    <td className="px-4 py-3">{row.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-500">{row.email}</p>
                      <p className="text-xs text-slate-400">{row.reference}</p>
                    </td>
                    <td className="px-4 py-3">{isInquiryTopic(row.topic) ? topicCopy(copy, row.topic) : row.topic}</td>
                    <td className="px-4 py-3 align-middle">
                      <StatusBadge tone={row.status === "closed" ? "muted" : row.status === "replied" ? "ok" : "new"}>
                        {inquiryStatusLabel(row.status)}
                      </StatusBadge>
                    </td>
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
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white" data-testid="admin-leads-table">
          <table className="w-full min-w-[880px] text-left text-sm">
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
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-slate-500">
                    {copy.empty}
                  </td>
                </tr>
              ) : (
                leads.map((row) => (
                  <tr key={row.id} className="border-b border-[#F1F5F9] align-middle last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap">{row.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-500">{row.email}</p>
                      {row.reference ? <p className="font-mono text-xs text-slate-400">{row.reference}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <p>{isInquiryTopic(row.topic) ? topicCopy(copy, row.topic) : row.topic || "—"}</p>
                      <p className="text-xs text-slate-500">{parseCooperation(row.cooperation).map(typeLabel).join(", ") || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge tone={isLeadStatus(row.status) && row.status === "handled" ? "ok" : "new"}>
                          {isLeadStatus(row.status) ? leadStatusLabel(row.status) : row.status}
                        </StatusBadge>
                        <StatusBadge tone={row.confirmSent ? "ok" : "bad"}>
                          {copy.mailConfirm}: {row.confirmSent ? copy.sentYes : copy.sentNo}
                        </StatusBadge>
                        <StatusBadge tone={row.notifySent ? "ok" : "bad"}>
                          {copy.mailNotify}: {row.notifySent ? copy.sentYes : copy.sentNo}
                        </StatusBadge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/leads/${row.id}`}>
                        {copy.view}
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
