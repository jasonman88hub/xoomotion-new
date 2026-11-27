import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { clientIp, consumeRate } from "@/lib/account-access";
import { headers } from "next/headers";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { LOOKUP_IP_LIMIT, LOOKUP_WINDOW_MS, lookupPair } from "@/lib/support/inquiry";
import { isLeadStatus } from "@/lib/support/lead";
import { findInquiry, findLead, isStatus } from "@/lib/support/store";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  return { title: copy.lookupTitle, robots: { index: false, follow: false } };
}

export default function LookupPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ email?: string; code?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <Lookup params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Lookup({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ email?: string; code?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  const headerList = await headers();
  const pair = lookupPair(query.email ?? "", query.code ?? "");
  let limited = false;
  let message = "";
  let statusLabel = "";
  if (pair) {
    const allowed = await consumeRate(`support:lookup:${clientIp((name) => headerList.get(name))}`, LOOKUP_IP_LIMIT, LOOKUP_WINDOW_MS);
    limited = !allowed;
    if (allowed) {
      const lead = await findLead(pair.email, pair.reference);
      const inquiry = lead ? null : await findInquiry(pair.email, pair.reference);
      const row = lead ?? inquiry;
      message = row?.message ?? "";
      if (lead && isLeadStatus(lead.status)) statusLabel = lead.status === "handled" ? copy.statusHandled : copy.statusNew;
      else if (inquiry && isStatus(inquiry.status)) {
        statusLabel = inquiry.status === "replied" ? copy.statusReplied : inquiry.status === "closed" ? copy.statusClosed : copy.statusNew;
      }
    }
  }
  return (
    <>
      <SiteHeader locale={locale} path="/contact/lookup" />
      <main className="mx-auto w-full max-w-xl px-4 py-10" data-testid="support-lookup">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.lookupTitle}</h1>
        <p className="mt-3 text-[15px] font-normal leading-6 text-slate-600">{copy.lookupIntro}</p>
        <p className="mt-2 text-[15px] font-normal leading-6 text-slate-600">{copy.replyWithin}</p>
        <form method="get" className="mt-6 grid gap-3 rounded-[12px] border border-[#EEE] bg-white p-4">
          <label className="grid gap-1 text-[15px]">
            {copy.email}
            <input name="email" type="email" required defaultValue={query.email ?? ""} className="h-11 rounded-[12px] border border-[#EEE] px-3" />
          </label>
          <label className="grid gap-1 text-[15px]">
            {copy.reference}
            <input name="code" required defaultValue={query.code ?? ""} className="h-11 rounded-[12px] border border-[#EEE] px-3" />
          </label>
          <button type="submit" className="h-11 rounded-[12px] bg-[#2563EB] text-[15px] text-white">
            {copy.lookupCta}
          </button>
        </form>
        {limited ? <p className="mt-4 text-[15px] text-[#B91C1C]">{copy.errorRate}</p> : null}
        {pair && !limited && !statusLabel ? <p className="mt-4 text-[15px]">{copy.lookupMissing}</p> : null}
        {statusLabel ? (
          <article className="mt-4 rounded-[12px] border border-[#EEE] bg-white p-4" data-testid="support-lookup-result">
            <p className="text-[15px]">
              {copy.statusLabel}: {statusLabel}
            </p>
            <p className="mt-2 text-[15px] text-slate-600">{message}</p>
          </article>
        ) : null}
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
