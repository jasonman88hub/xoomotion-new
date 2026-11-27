import { Suspense } from "react";
import { BuyControl } from "@/components/marketing/buy-control";
import { FileText, Globe, Presentation } from "lucide-react";
import { DemoPlayer } from "@/components/marketing/demo-player";
import { JsonLd } from "@/components/marketing/json-ld";
import { SiteFooter } from "@/components/marketing/site-footer";
import { OpenLeadButton } from "@/components/support/open-lead";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { xooerDemos } from "@/lib/demo-video";
import { isShowcaseMode } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { formatMoney, pricing, withUsdPrices, type PlanId } from "@/lib/pricing";
import { jsonLdFor } from "@/lib/seo/schema";
import { answerParts } from "@/lib/support/links";

const palePattern = {
  backgroundColor: "#F7FAFF",
  backgroundImage:
    "linear-gradient(rgba(37,99,235,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.16) 1px, transparent 1px)",
  backgroundSize: "28px 28px",
} as const;

export function LandingPage({ locale }: { locale: Locale }) {
  const dictionary = getDictionary(locale);
  const showcase = isShowcaseMode();
  return (
    <>
      <JsonLd data={jsonLdFor(locale, "home")} />
      <SiteHeader locale={locale} />
      <main>
        <section className="relative overflow-hidden" style={palePattern}>
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-[1.05fr_0.95fr] md:px-6 md:py-24">
            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-[#2563EB] uppercase">
                {dictionary.hero.eyebrow}
              </p>
              <h1 className="mt-4 max-w-xl text-5xl leading-[1.02] font-semibold tracking-tight text-balance md:text-7xl">
                <span className="bg-gradient-to-r from-[#1d4ed8] via-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent">
                  {dictionary.hero.title}
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-slate-600">{dictionary.hero.subtitle}</p>
              <form action={showcase ? undefined : `/${locale}/start`} method="get" className="mt-8 flex flex-col gap-3 sm:flex-row">
                <label className="sr-only" htmlFor="hero-url">
                  {dictionary.hero.urlLabel}
                </label>
                <Input
                  id="hero-url"
                  name="url"
                  type="url"
                  required={!showcase}
                  disabled={showcase}
                  placeholder={dictionary.hero.urlPlaceholder}
                  className="h-12 border-[#C5D4EE] bg-white sm:flex-1"
                />
                <Button type={showcase ? "button" : "submit"} size="lg" className="rounded-full px-6" disabled={showcase}>
                  {showcase ? dictionary.common.comingSoon : dictionary.hero.urlCta}
                </Button>
              </form>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {showcase ? (
                  <Button type="button" variant="outline" disabled>
                    {dictionary.common.comingSoon}
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <a href={`/${locale}/start?mode=upload`}>{dictionary.hero.uploadCta}</a>
                  </Button>
                )}
                <p className="text-sm text-slate-500">{withUsdPrices(dictionary.hero.note, locale)}</p>
              </div>
            </div>
            <ProductFlow
              url={dictionary.flow.url}
              script={dictionary.flow.script}
              video={dictionary.flow.video}
              caption={dictionary.flow.caption}
            />
          </div>
        </section>

        <section style={palePattern}>
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 pb-10 md:grid-cols-4 md:px-6">
            {dictionary.stats.map((stat) => (
              <div key={stat.label}>
                <dt className="font-display text-2xl font-semibold tracking-tight whitespace-nowrap text-[#2563EB] sm:text-3xl">
                  {withUsdPrices(stat.value, locale)}
                </dt>
                <dd className="mt-1 text-sm text-slate-600">{stat.label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <HowSection locale={locale} />

        <section id="demo" className="bg-[#1E3A8A] text-white">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#93C5FD] uppercase">{dictionary.demo.eyebrow}</p>
            <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
              {dictionary.demo.title}
            </h2>
            <p className="mt-3 max-w-2xl text-[#D6E2F5]">{dictionary.demo.intro}</p>
            <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(220px,0.6fr)]">
              <DemoPlayer
                src={xooerDemos.landscape.src}
                poster={xooerDemos.landscape.poster}
                label={dictionary.demo.landscapeTitle}
                caption={dictionary.demo.landscapeCaption}
                orientation="landscape"
              />
              <DemoPlayer
                src={xooerDemos.portrait.src}
                poster={xooerDemos.portrait.poster}
                label={dictionary.demo.portraitTitle}
                caption={dictionary.demo.portraitCaption}
                orientation="portrait"
              />
            </div>
          </div>
        </section>

        <section id="features" className="px-4 py-16 md:px-6" style={palePattern}>
          <div className="mx-auto max-w-6xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#2563EB] uppercase">{dictionary.features.eyebrow}</p>
            <h2 className="mt-3 max-w-xl font-display text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
              {dictionary.studio.sectionTitle}
            </h2>
            <p className="mt-3 max-w-2xl text-slate-600">{dictionary.studio.sectionIntro}</p>
            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              {(
                [
                  ["website", Globe, "website"],
                  ["ppt", Presentation, "ppt"],
                  ["doc", FileText, "doc"],
                ] as const
              ).map(([id, Icon, tab]) => {
                const card = dictionary.studio.cards[id];
                return (
                  <article key={id} className="flex flex-col rounded-3xl border border-[#C5D4EE] bg-white p-5">
                    <Icon aria-hidden="true" className="h-6 w-6 text-[#2563EB]" />
                    <h3 className="mt-3 text-xl font-semibold text-slate-900">{card.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{card.value}</p>
                    <ol className="mt-3 list-decimal space-y-1 pl-4 text-sm text-slate-700">
                      {card.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    <p className="mt-3 text-sm text-slate-500">{card.example}</p>
                    <a
                      className="mt-4 text-sm font-medium text-[#2563EB]"
                      href={`/${locale}/signup?next=${encodeURIComponent(`/${locale}/dashboard/new?tab=${tab}`)}`}
                    >
                      {card.cta}
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <PricingSection locale={locale} />
        <FaqSection locale={locale} />
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}

export function HowSection({ locale, showHeading = true }: { locale: Locale; showHeading?: boolean }) {
  const dictionary = getDictionary(locale);
  return (
    <section id="how" className="px-4 py-16 md:px-6" style={palePattern}>
      <div className="mx-auto max-w-6xl">
        {showHeading ? (
          <>
            <p className="text-xs font-semibold tracking-[0.2em] text-[#0891b2] uppercase">{dictionary.how.eyebrow}</p>
            <h2 className="rise mt-3 max-w-xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
              {dictionary.how.title}
            </h2>
          </>
        ) : null}
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {dictionary.how.steps.map((step, index) => (
            <li id={`how-step-${index + 1}`} key={step.title} className="rounded-3xl border border-[#C5D4EE] bg-white p-6">
              <p className="font-display text-3xl font-semibold text-[#2563EB]">0{index + 1}</p>
              <h3 className="mt-4 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function PricingSection({ locale, showHeading = true }: { locale: Locale; showHeading?: boolean }) {
  const dictionary = getDictionary(locale);
  return (
    <section id="pricing" className="px-4 py-16 md:px-6" style={palePattern}>
      <div className="mx-auto max-w-6xl">
        {showHeading ? (
          <>
            <p className="text-xs font-semibold tracking-[0.2em] text-[#2563EB] uppercase">{dictionary.pricing.eyebrow}</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
              {dictionary.pricing.title}
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-slate-600">{dictionary.pricing.note}</p>
          </>
        ) : null}
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {pricing.plans.map((plan) => {
            const planId = plan.id as PlanId;
            const popular = plan.highlight === "popular";
            const value = plan.highlight === "value";
            return (
              <article
                key={plan.id}
                className={
                  popular
                    ? "relative flex flex-col rounded-[28px] border border-[#2563EB] bg-[#2563EB] p-6 text-white"
                    : "flex flex-col rounded-[28px] border border-[#BFDBFE] bg-white p-6 text-slate-900"
                }
              >
                <div className="flex h-full flex-col">
                  <p
                    className={
                      popular
                        ? "text-xs font-semibold tracking-wide text-white uppercase"
                        : "text-xs font-semibold tracking-wide text-[#2563EB] uppercase"
                    }
                  >
                    {popular ? dictionary.pricing.popular : value ? dictionary.pricing.bestValue : "\u00a0"}
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-semibold">{dictionary.pricing.names[planId]}</h3>
                  <p className={popular ? "mt-2 text-sm text-white/85" : "mt-2 text-sm text-slate-600"}>
                    {dictionary.pricing.blurbs[planId]}
                  </p>
                  <p className="mt-6 font-display text-5xl font-semibold tracking-tight">{formatMoney(plan.unitAmount, "usd", locale)}</p>
                  <p className={popular ? "text-sm text-white/80" : "text-sm text-slate-500"}>
                    {dictionary.pricing.oneTime}
                    {plan.videos > 1
                      ? ` · ${dictionary.pricing.perVideo.replace("{price}", formatMoney(plan.perVideoAmount, "usd", locale))}`
                      : ""}
                  </p>
                  <ul
                    className={
                      popular
                        ? "mt-6 flex-1 list-disc space-y-2 pl-5 text-sm text-white marker:text-white"
                        : "mt-6 flex-1 list-disc space-y-2 pl-5 text-sm text-slate-700 marker:text-[#2563EB]"
                    }
                  >
                    {dictionary.pricing.checklist[planId].map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <Suspense fallback={<div className="mt-6 h-11" />}>
                    <BuyControl locale={locale} planId={plan.id} tone={popular ? "inverse" : "default"} className="mt-6" />
                  </Suspense>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ locale, showHeading = true }: { locale: Locale; showHeading?: boolean }) {
  const dictionary = getDictionary(locale);
  return (
    <section id="faq" className="border-t border-[#D6E2F5]" style={palePattern}>
      <div className="mx-auto max-w-3xl px-4 py-16 md:px-6">
        {showHeading ? (
          <>
            <p className="text-xs font-semibold tracking-[0.2em] text-[#0891b2] uppercase">{dictionary.faq.eyebrow}</p>
            <h2 className="mt-3 font-display text-4xl font-semibold">{dictionary.faq.title}</h2>
          </>
        ) : null}
        <div className="mt-8 divide-y divide-[#dbe7ff]">
          {dictionary.faq.items.map((item) => (
            <details key={item.q} className="group py-4">
              <summary className="cursor-pointer list-none font-medium">
                <span className="flex items-start justify-between gap-4">
                  {item.q}
                  <span className="text-[#2563EB] group-open:rotate-45">+</span>
                </span>
              </summary>
              <p className="pt-3 text-sm leading-6 text-slate-600">
                {answerParts(withUsdPrices(item.a, locale)).map((part, partIndex) =>
                  part.kind === "link" ? (
                    <a key={partIndex} href={part.href} className="text-[#2563EB] underline">
                      {part.text}
                    </a>
                  ) : (
                    <span key={partIndex}>{part.text}</span>
                  ),
                )}
              </p>
              {item.contact ? <OpenLeadButton label={dictionary.support.leaveMessage} /> : null}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProductFlow({
  url,
  script,
  video,
  caption,
}: {
  url: string;
  script: string;
  video: string;
  caption: string;
}) {
  return (
    <div className="rounded-[28px] border border-[#C5D4EE] bg-white p-3">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FB7185]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
          <p className="ml-2 truncate text-xs text-slate-500">{url} · northline.example</p>
        </div>
        <div className="grid grid-cols-[1.1fr_0.9fr] gap-3 bg-gradient-to-br from-white to-[#DBEAFE] p-4">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.18em] text-[#2563EB] uppercase">Northline</p>
            <p className="mt-2 text-2xl leading-tight font-semibold text-slate-900">A light that follows your work.</p>
          </div>
          <div className="rounded-2xl bg-[#1E3A8A] p-4 text-white">
            <p className="text-[10px] tracking-[0.16em] text-[#67E8F9] uppercase">Locked beam</p>
            <p className="mt-2 text-3xl font-semibold">4000K</p>
          </div>
        </div>
      </div>
      <div className="mt-3 rounded-2xl border border-[#BFDBFE] bg-[#F8FBFF] p-3">
        <p className="text-[10px] font-semibold tracking-[0.16em] text-[#2563EB] uppercase">{script}</p>
        <p className="mt-2 text-sm text-slate-800">A light that follows your work.</p>
        <p className="text-sm text-slate-500">It stays at 4000K. No app.</p>
      </div>
      <div className="mt-3 rounded-2xl bg-[#1E3A8A] p-3 text-white">
        <div className="flex items-center justify-between text-[10px] font-semibold tracking-[0.16em] text-[#67E8F9] uppercase">
          <span>{video}</span>
          <span>16:9 · 9:16</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4]" />
        </div>
        <p className="mt-2 text-xs text-slate-300">{caption}</p>
      </div>
    </div>
  );
}
