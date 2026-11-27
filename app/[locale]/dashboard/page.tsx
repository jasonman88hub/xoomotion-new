import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { VideoCard } from "@/components/app/video-card";
import { SourceTour } from "@/components/studio/source-tour";
import { sourceKind } from "@/lib/sources/kind";
import { VerifyBanner } from "@/components/auth/verify-banner";
import { PurchaseAction } from "@/components/marketing/purchase-action";
import { isShowcaseMode, isStripeConfigured } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { videoSteps } from "@/lib/insights";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, parseOutput, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { formatMoney, pricing } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";
import { publishCopy } from "@/lib/publish-flow";
import { getCreditAccess } from "@/lib/tiers";
import { accountUsage, usageTotal } from "@/lib/usage";

export default function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ verify?: string; sent?: string; source?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Dashboard params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ verify?: string; sent?: string; source?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const query = await searchParams;
  const sourceFilter = query.source === "website" || query.source === "ppt" || query.source === "doc" ? query.source : "";
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const user = gate.user;
  const prisma = getPrisma()!;
  const [jobs, orders, ledger, downloads] = await Promise.all([
    prisma.job.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } }),
    prisma.order.findMany({ where: { userId: user.id }, select: { status: true, videosGranted: true, amount: true } }),
    prisma.creditLedger.findMany({ where: { userId: user.id }, select: { delta: true, reason: true } }),
    prisma.event.findMany({ where: { userId: user.id, type: "download" }, select: { jobId: true } }),
  ]);
  const visibleJobs = sourceFilter ? jobs.filter((job) => sourceKind(job) === sourceFilter) : jobs;
  const access = await getCreditAccess(user.id, user.credits);
  const usage = accountUsage({ credits: user.credits, orders, jobs, ledger });
  const total = usageTotal(usage);
  const usedWidth = total === 0 ? 0 : Math.min(100, Math.round((usage.used / total) * 100));
  const downloaded = new Set(downloads.map((event) => event.jobId).filter((id): id is string => Boolean(id)));
  const active = jobs.filter((job) => ["draft", "script_ready", "queued", "rendering"].includes(job.status)).length;
  const name = displayName(user);
  const stepLabel = {
    draft: dictionary.office.stepDraft,
    purchased: dictionary.office.stepPurchased,
    rendered: dictionary.office.stepRendered,
    downloaded: dictionary.office.stepDownloaded,
  };
  return (
    <AppShell locale={locale} path="/dashboard" section="customer" name={name} email={user.email} isAdmin={isAdmin(user)}>
      {!user.emailVerified || query.verify === "1" ? (
        <div className="mb-4">
          <VerifyBanner locale={locale} copy={dictionary.auth} sent={query.sent === "1"} />
        </div>
      ) : null}
      <SourceTour title={dictionary.studio.tourTitle} body={dictionary.studio.tourBody} dismiss={dictionary.studio.tourDismiss} />
      <p className="text-xs font-semibold tracking-[0.18em] text-[#2563EB] uppercase">{dictionary.office.overview}</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
        {dictionary.office.greeting.replace("{name}", name)}
      </h1>
      <article className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 md:hidden">
        <p className="font-display text-4xl font-semibold text-[#2563EB]">{usage.remaining}</p>
        <p className="mt-1 text-sm font-semibold text-slate-900">{dictionary.office.creditsRemaining}</p>
        <p className="mt-1 text-sm text-slate-600">{access.maxSeconds >= 90 ? dictionary.pricing.maxLengthLong : dictionary.pricing.maxLength}</p>
      </article>
      <div className="mt-4 hidden grid-cols-2 gap-2 sm:grid-cols-3 md:grid xl:grid-cols-5">
        <Stat label={dictionary.office.creditsBought} value={String(usage.bought)} />
        <Stat label={dictionary.office.creditsUsed} value={String(usage.used)} />
        <Stat label={dictionary.office.creditsRemaining} value={String(usage.remaining)} />
        <Stat label={dictionary.office.videosPurchased} value={String(usage.bought)} />
        <Stat label={dictionary.office.videosRendered} value={String(usage.rendered)} />
      </div>
      <div className="mt-2 hidden h-1.5 overflow-hidden rounded-full bg-[#EFF6FF] md:block">
        <div className="h-full bg-[#2563EB]" style={{ width: `${usedWidth}%` }} />
      </div>
      <a href={`/${locale}/dashboard/new`} className="mt-6 flex min-h-14 items-center justify-center rounded-2xl bg-[#2563EB] px-6 py-5 text-lg font-semibold text-white">
        {publishCopy(locale).start}
      </a>
      <p className="mt-2 text-sm text-slate-500">{dictionary.office.inProgress}: {active}</p>
      <p className="mt-4 text-sm text-slate-500 md:hidden">
        {dictionary.office.buyTitle}
        {isShowcaseMode() ? ` · ${dictionary.common.comingSoon}` : ""}
      </p>
      <section className="mt-10 hidden md:block">
        <div id="packs" className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.office.buyTitle}</h2>
          <a href={`/${locale}/dashboard/new`} className="text-sm font-medium text-[#2563EB]">
            {dictionary.office.newVideo}
          </a>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {pricing.plans.map((plan) => {
            const popular = plan.highlight === "popular";
            return (
              <article
                key={plan.id}
                className={
                  popular
                    ? "flex flex-col rounded-2xl border border-[#2563EB] bg-[#2563EB] p-5 text-white"
                    : "flex flex-col rounded-2xl border border-[#BFDBFE] bg-white p-5 text-slate-900"
                }
              >
                <p className={popular ? "text-xs font-semibold tracking-wide text-white uppercase" : "text-xs font-semibold tracking-wide text-[#2563EB] uppercase"}>
                  {popular ? dictionary.pricing.popular : plan.highlight === "value" ? dictionary.pricing.bestValue : "\u00a0"}
                </p>
                <h3 className="mt-2 font-display text-2xl font-semibold">{dictionary.pricing.names[plan.id]}</h3>
                <p className={popular ? "mt-1 text-sm text-white/80" : "mt-1 text-sm text-slate-500"}>{dictionary.pricing.blurbs[plan.id]}</p>
                <ul className={popular ? "mt-3 list-disc space-y-1 pl-5 text-sm text-white marker:text-white" : "mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700 marker:text-[#2563EB]"}>
                  {dictionary.pricing.checklist[plan.id].map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="mt-4 font-display text-4xl font-semibold">{formatMoney(plan.unitAmount, "usd", locale)}</p>
                <p className={popular ? "text-sm text-white/75" : "text-sm text-slate-500"}>
                  {dictionary.pricing.oneTime}
                  {plan.videos > 1 ? ` · ${dictionary.pricing.perVideo.replace("{price}", formatMoney(plan.perVideoAmount, "usd", locale))}` : ""}
                </p>
                <PurchaseAction
                  locale={locale}
                  planId={plan.id}
                  tone={popular ? "inverse" : "default"}
                  paymentsOpen={isStripeConfigured() && !isShowcaseMode()}
                  signedIn
                  locked={isShowcaseMode()}
                  buyLabel={dictionary.pricing.cta}
                  signInLabel={dictionary.checkout.signInToBuy}
                  soonLabel={isShowcaseMode() ? dictionary.common.comingSoon : dictionary.checkout.paymentsSoon}
                  soonBody={dictionary.checkout.paymentsSoonBody}
                  className="mt-5"
                />
              </article>
            );
          })}
        </div>
      </section>
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.office.recent}</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {(
              [
                ["", dictionary.studio.filterAll],
                ["website", dictionary.studio.sourceWebsite],
                ["ppt", dictionary.studio.sourcePpt],
                ["doc", dictionary.studio.sourceDoc],
              ] as const
            ).map(([value, label]) => (
              <a
                key={label}
                href={value ? `/${locale}/dashboard?source=${value}` : `/${locale}/dashboard`}
                className={sourceFilter === value ? "font-semibold text-[#1D4ED8]" : "text-slate-500"}
              >
                {label}
              </a>
            ))}
          </div>
          <a href={`/${locale}/dashboard/videos`} className="text-sm font-medium text-[#2563EB]">
            {dictionary.office.allVideos}
          </a>
        </div>
        {visibleJobs.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">
            {dictionary.office.emptyVideos}
          </p>
        ) : (
          <div className="mt-3 grid gap-2">
            {visibleJobs.map((job) => {
              const steps = videoSteps({
                created: true,
                charged: job.creditCharged,
                rendered: job.status === "done",
                downloaded: downloaded.has(job.id),
              });
              const file = parseOutput(job.outputJson, job.id).files[0];
              return (
                <article key={job.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <VideoCard locale={locale} dictionary={dictionary} job={job} />
                    <div className="flex flex-wrap gap-1">
                      {steps.map((step) => (
                        <span
                          key={step.id}
                          className={
                            step.done
                              ? "rounded-full bg-[#EFF6FF] px-2 py-0.5 text-xs font-medium text-[#1D4ED8]"
                              : "rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-400"
                          }
                        >
                          {stepLabel[step.id]}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    {file ? (
                      <a className="font-medium text-[#2563EB]" href={`${file.href}${file.href.includes("?") ? "&" : "?"}download=1`}>
                        {dictionary.admin.redownload}
                      </a>
                    ) : null}
                    {job.sourceUrl ? (
                      <a className="font-medium text-[#2563EB]" href={`/${locale}/dashboard/new?url=${encodeURIComponent(job.sourceUrl)}`}>
                        {dictionary.office.makeAnother}
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 font-display text-4xl font-semibold text-slate-900">{value}</p>
    </article>
  );
}
