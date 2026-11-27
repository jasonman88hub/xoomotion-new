import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { isInquiryStatus } from "@/lib/support/inquiry";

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
  return (
    <>
      <a href={`/${locale}/admin/inquiries`} className="text-sm font-medium text-[#2563EB]">
        {copy.back}
      </a>
      <h1 className="mt-3 font-display text-4xl font-semibold text-slate-900">{row.reference}</h1>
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
          <dt className="text-slate-500">{copy.topic}</dt>
          <dd>{row.topic}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{copy.message}</dt>
          <dd className="whitespace-pre-wrap">{row.message}</dd>
        </div>
      </dl>
      <form action="/api/admin/inquiries" method="post" className="mt-6 grid max-w-xl gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={row.id} />
        <label className="grid gap-1 text-sm">
          {copy.statusLabel}
          <select name="status" defaultValue={status} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3">
            <option value="new">{copy.statusNew}</option>
            <option value="replied">{copy.statusReplied}</option>
            <option value="closed">{copy.statusClosed}</option>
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
      <section className="mt-6">
        <h2 className="font-display text-xl font-semibold text-slate-900">{copy.transcript}</h2>
        {row.conversation?.messages.length ? (
          <ol className="mt-3 grid gap-3">
            {row.conversation.messages.map((message) => (
              <li key={message.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-3 text-sm">
                <p className="text-xs text-slate-500">{message.role}</p>
                <p className="mt-1 whitespace-pre-wrap">{message.content}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-slate-500">{copy.noTranscript}</p>
        )}
      </section>
    </>
  );
}
