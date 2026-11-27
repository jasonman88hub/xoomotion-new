import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { isInquiryTopic } from "@/lib/support/inquiry";
import { cooperationCopy, isLeadStatus, parseCooperation, topicCopy } from "@/lib/support/lead";

export default function LeadPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Lead params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Lead({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await connection();
  const { locale: raw, id } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const row = await getPrisma()!.supportLead.findUnique({ where: { id } });
  if (!row) notFound();
  const status = isLeadStatus(row.status) ? row.status : "new";
  return (
    <>
      <a href={`/${locale}/admin/leads`} className="text-sm font-medium text-[#2563EB]">
        {copy.back}
      </a>
      <h1 className="mt-3 font-display text-4xl font-semibold text-slate-900" data-testid="admin-lead-detail">
        {row.reference || row.name}
      </h1>
      {query.saved ? <p className="mt-2 text-sm text-emerald-700">{copy.saved}</p> : null}
      <dl className="mt-4 grid gap-2 text-sm text-slate-700">
        <div>
          <dt className="text-slate-500">{copy.name}</dt>
          <dd>{row.name}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.email}</dt>
          <dd>{row.email}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.company}</dt>
          <dd>{row.company || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.phone}</dt>
          <dd>{row.phone || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.topic}</dt>
          <dd>{isInquiryTopic(row.topic) ? topicCopy(copy, row.topic) : row.topic || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.cooperation}</dt>
          <dd>{parseCooperation(row.cooperation).map((type) => cooperationCopy(copy, type)).join(", ") || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.needs}</dt>
          <dd className="whitespace-pre-wrap">{row.message}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.reference}</dt>
          <dd>{row.reference || "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.mailConfirm}</dt>
          <dd>{row.confirmSent ? copy.sentYes : copy.sentNo}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.mailNotify}</dt>
          <dd>{row.notifySent ? copy.sentYes : copy.sentNo}</dd>
        </div>
      </dl>
      <form action="/api/admin/leads" method="post" className="mt-6 grid max-w-xl gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={row.id} />
        <label className="grid gap-1 text-sm">
          {copy.statusLabel}
          <select name="status" defaultValue={status} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3">
            <option value="new">{copy.statusNew}</option>
            <option value="handled">{copy.statusHandled}</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          {copy.internalNote}
          <textarea name="note" rows={4} defaultValue={row.internalNote} className="rounded-2xl border border-[#E2E8F0] px-3 py-2" />
        </label>
        <Button type="submit" size="sm">
          {copy.save}
        </Button>
      </form>
    </>
  );
}
