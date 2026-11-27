import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CopyEmailButton } from "@/components/admin/copy-email";
import { Chip, emptyMark, FactGrid, RecordCard, recordStamp, StatusBadge } from "@/components/admin/record-cards";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { isInquiryStatus, isInquiryTopic } from "@/lib/support/inquiry";
import { topicCopy } from "@/lib/support/lead";

export default function InquiryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Inquiry params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Inquiry({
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
  const row = await getPrisma()!.supportInquiry.findUnique({
    where: { id },
    include: { conversation: { include: { messages: { orderBy: { createdAt: "asc" } } } } },
  });
  if (!row) notFound();
  const status = isInquiryStatus(row.status) ? row.status : "new";
  const topic = isInquiryTopic(row.topic) ? topicCopy(copy, row.topic) : row.topic;
  const statusLabel = status === "replied" ? copy.statusReplied : status === "closed" ? copy.statusClosed : copy.statusNew;
  const tone = status === "closed" ? "muted" : status === "replied" ? "ok" : "new";
  const mailto = `mailto:${row.email}?subject=${encodeURIComponent(row.reference)}`;
  return (
    <div data-testid="admin-inquiry-detail">
      <a href={`/${locale}/admin/leads?tab=archive`} className="text-sm font-medium text-[#2563EB]">
        {copy.back}
      </a>
      <header className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-semibold text-slate-900">{row.reference}</h1>
            <StatusBadge tone={tone}>{statusLabel}</StatusBadge>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {copy.received} · {recordStamp(row.createdAt, locale)}
          </p>
          {topic ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Chip>{topic}</Chip>
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <a href={mailto} className="inline-flex h-9 items-center rounded-full bg-[#2563EB] px-3 text-sm text-white">
            {copy.replyEmail}
          </a>
          <CopyEmailButton email={row.email} label={copy.copyEmail} copied={copy.copied} />
        </div>
      </header>
      {query.saved ? <p className="mt-4 text-sm text-emerald-700">{copy.saved}</p> : null}
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-4">
          <RecordCard title={copy.detailContact}>
            <FactGrid
              rows={[
                { label: copy.name, value: row.name || emptyMark },
                {
                  label: copy.email,
                  value: (
                    <a className="text-[#2563EB]" href={`mailto:${row.email}`}>
                      {row.email}
                    </a>
                  ),
                },
                { label: copy.company, value: row.company || emptyMark },
                { label: copy.topic, value: topic || emptyMark },
              ]}
            />
          </RecordCard>
          <RecordCard title={copy.detailMessage}>
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{row.message || emptyMark}</p>
          </RecordCard>
          <RecordCard title={copy.transcript}>
            {row.conversation?.messages.length ? (
              <ol className="grid gap-3">
                {row.conversation.messages.map((message) => (
                  <li key={message.id} className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3 text-sm">
                    <p className="text-xs text-slate-500">{message.role}</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-800">{message.content}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-500">{copy.noTranscript}</p>
            )}
          </RecordCard>
        </div>
        <RecordCard title={copy.detailHandling}>
          <form action="/api/admin/inquiries" method="post" className="grid gap-3">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="id" value={row.id} />
            <label className="grid gap-1 text-sm text-slate-700">
              {copy.statusLabel}
              <select name="status" defaultValue={status} className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3">
                <option value="new">{copy.statusNew}</option>
                <option value="replied">{copy.statusReplied}</option>
                <option value="closed">{copy.statusClosed}</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm text-slate-700">
              {copy.internalNote}
              <textarea name="note" rows={4} defaultValue={row.internalNote} className="rounded-xl border border-[#E2E8F0] px-3 py-2" />
            </label>
            <Button type="submit" size="sm">
              {copy.save}
            </Button>
          </form>
          <p className="mt-3 text-xs text-slate-500">
            {copy.updatedLabel} · {recordStamp(row.updatedAt, locale)}
          </p>
        </RecordCard>
      </div>
    </div>
  );
}
