import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AddToHome } from "@/components/app/add-to-home";
import { AppShell } from "@/components/app/shell";
import { MobileWizard } from "@/components/studio/mobile-wizard";
import { ThinSourcePrompt } from "@/components/studio/thin-source-prompt";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { mobileCopy } from "@/lib/mobile-copy";
import { publishCopy } from "@/lib/publish-flow";
import type { NarrationStyle } from "@/lib/script/types";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Logged-in screens for a Vercel preview, with no database and no account.
 * Production returns 404. Showcase keeps signup closed, so this is how a phone
 * can open the mobile dashboard without production data.
 */
export default function MobilePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ screen?: string; step?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Preview params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Preview({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ screen?: string; step?: string }>;
}) {
  await connection();
  if (process.env.VERCEL_ENV === "production") notFound();
  if (!process.env.VERCEL_ENV && process.env.NODE_ENV === "production") notFound();
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const query = await searchParams;
  const screen = query.screen ?? "home";
  const step = query.step === "1" || query.step === "2" || query.step === "3" ? (Number(query.step) as 0 | 1 | 2 | 3) : 0;
  const dictionary = getDictionary(locale);
  const flow = publishCopy(locale);
  const ui = mobileCopy(locale);
  const name = locale === "zh-CN" ? "林晓" : locale === "zh-TW" ? "林曉" : "Alex";
  const frameLocale = locale === "zh-CN" || locale === "zh-TW" ? "zh-CN" : "en";
  const frames = Object.fromEntries(
    (["professional", "friendly", "storytelling"] as const).map((style) => [style, `/style-frames/${frameLocale}-${style}.png`]),
  ) as Record<NarrationStyle, string>;

  return (
    <AppShell locale={locale} section="customer" name={name} email="alex@northline.example" isAdmin={false}>
      <p className="mb-3 rounded-2xl border border-[#BFDBFE] bg-white p-3 text-sm text-slate-700">
        <a className="font-semibold text-[#1D4ED8]" href={`/${locale}/login?next=/${locale}/dashboard`}>
          {dictionary.auth.loginCta}
        </a>
      </p>
      {screen === "home" ? <HomePreview locale={locale} name={name} /> : null}
      {screen === "create" ? (
        <MobileWizard
          locale={locale}
          initialTab="website"
          url="https://northline.example"
          tier="pack3"
          costLine={dictionary.office.styleCostOne.replace("{count}", "1").replace("{credits}", "2")}
          stylesLocked={false}
          fourVoices
          languageAccess="five"
          frames={frames}
          tabs={dictionary.studio.tabs}
          limits={dictionary.studio.limits}
          tips={dictionary.studio.tips}
          urlLabel={dictionary.start.urlLabel}
          fileLabel={dictionary.start.fileLabel}
          languageNames={dictionary.start.videoLanguageNames}
          voiceNames={dictionary.office.voices}
          styleNames={{
            professional: dictionary.office.styleProfessional,
            friendly: dictionary.office.styleFriendly,
            storytelling: dictionary.office.styleStorytelling,
          }}
          styleBodies={{
            professional: dictionary.office.styleProfessionalBody,
            friendly: dictionary.office.styleFriendlyBody,
            storytelling: dictionary.office.styleStorytellingBody,
          }}
          musicName={dictionary.office.musicRandom}
          languageHint={dictionary.start.languageHint}
          upgrade={dictionary.office.upgrade}
          upgradeHref={`/${locale}/preview/mobile?screen=account`}
          lengthLong={false}
          initialStep={step}
          preview
        />
      ) : null}
      {screen === "progress" ? (
        <section className="rounded-2xl border border-[#BFDBFE] bg-white p-5">
          <p className="text-sm text-slate-600">{dictionary.job.rendering}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EFF6FF]">
            <div className="h-full w-[42%] rounded-full bg-[#2563EB]" />
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">{flow.eta.replace("{minutes}", "2")}</p>
          <p className="mt-2 text-sm text-slate-600">{flow.leave}</p>
        </section>
      ) : null}
      {screen === "done" ? (
        <section className="grid gap-3">
          <div className="grid h-48 place-items-center rounded-2xl bg-[#0F172A] text-white">
            <p className="font-display text-2xl font-semibold">Northline</p>
          </div>
          <a className="flex h-14 items-center justify-center rounded-2xl bg-[#2563EB] font-semibold text-white" href="#landscape">
            {flow.landscape}
          </a>
          <a className="flex h-14 items-center justify-center rounded-2xl bg-[#2563EB] font-semibold text-white" href="#portrait">
            {flow.portrait}
          </a>
          <a className="flex h-12 items-center justify-center rounded-2xl border border-[#BFDBFE] font-semibold text-[#1D4ED8]" href="#srt">
            {flow.subtitles}
          </a>
          <p className="text-center text-sm font-semibold text-[#1D4ED8]">{flow.copy}</p>
        </section>
      ) : null}
      {screen === "empty" ? (
        <section className="grid gap-4">
          <p className="rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">{dictionary.office.emptyVideos}</p>
          <a className="flex h-14 items-center justify-center rounded-2xl bg-[#2563EB] font-semibold text-white" href={`/${locale}/preview/mobile?screen=create`}>
            {flow.start}
          </a>
        </section>
      ) : null}
      {screen === "thin" ? <ThinSourcePrompt locale={locale} have={12} need={60} /> : null}
      {screen === "failed" ? (
        <section className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <p>{dictionary.job.failed}</p>
          <p className="mt-2 font-medium">{ui.creditBack}</p>
        </section>
      ) : null}
      {screen === "account" ? (
        <nav className="grid overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          <p className="border-b border-[#F1F5F9] px-4 py-3 text-sm font-semibold">
            {dictionary.office.orders}
            <span className="mt-0.5 block text-xs font-normal text-slate-500">{dictionary.office.ordersIntro}</span>
          </p>
          <p className="border-b border-[#F1F5F9] px-4 py-3 text-sm font-semibold">{dictionary.studio.guideLink}</p>
          <p className="px-4 py-3 text-sm text-slate-600">{ui.lengthNote}</p>
        </nav>
      ) : null}
      {screen === "notify" ? <AddToHome locale={locale} force /> : null}
    </AppShell>
  );
}

function HomePreview({ locale, name }: { locale: Locale; name: string }) {
  const dictionary = getDictionary(locale);
  const flow = publishCopy(locale);
  return (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
        {dictionary.office.greeting.replace("{name}", name)}
      </h1>
      <article className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <p className="font-display text-4xl font-semibold text-[#2563EB]">2</p>
        <p className="mt-1 text-sm font-semibold">{dictionary.office.creditsRemaining}</p>
        <p className="mt-1 text-sm text-slate-600">{dictionary.pricing.maxLength}</p>
      </article>
      <a className="mt-6 flex min-h-14 items-center justify-center rounded-2xl bg-[#2563EB] px-6 py-5 text-lg font-semibold text-white" href={`/${locale}/preview/mobile?screen=create`}>
        {flow.start}
      </a>
      <p className="mt-4 text-sm text-slate-500">
        {dictionary.office.buyTitle} · {dictionary.common.comingSoon}
      </p>
    </div>
  );
}
