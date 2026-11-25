import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { VideoCard } from "@/components/app/video-card";
import { PurchaseAction } from "@/components/marketing/purchase-action";
import { isShowcaseMode, isStripeConfigured } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { formatMoney, pricing } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";

export default function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const user = gate.user;
  const jobs = await getPrisma()!.job.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });
  const made = jobs.filter((job) => job.status === "done").length;
  const active = jobs.filter((job) => ["draft", "script_ready", "queued", "rendering"].includes(job.status)).length;
  const name = displayName(user);
  return (
    <AppShell locale={locale} path="/dashboard" section="customer" name={name} email={user.email} isAdmin={isAdmin(user)}>
      <p className="text-xs font-semibold tracking-[0.18em] text-[#2563EB] uppercase">{dictionary.office.overview}</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
        {dictionary.office.greeting.replace("{name}", name)}
      </h1>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label={dictionary.office.creditsLeft} value={String(user.credits)} />
        <Stat label={dictionary.office.videosMade} value={String(made)} />
        <Stat label={dictionary.office.inProgress} value={String(active)} />
      </div>
      <section className="mt-10">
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
                <p className={popular ? "mt-2 text-sm font-medium text-white" : "mt-2 text-sm font-medium text-[#1D4ED8]"}>{dictionary.pricing.includes[plan.id]}</p>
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
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.office.recent}</h2>
          <a href={`/${locale}/dashboard/videos`} className="text-sm font-medium text-[#2563EB]">
            {dictionary.office.allVideos}
          </a>
        </div>
        {jobs.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">
            {dictionary.office.emptyVideos}
          </p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {jobs.slice(0, 4).map((job) => (
              <VideoCard key={job.id} locale={locale} dictionary={dictionary} job={job} />
            ))}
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
