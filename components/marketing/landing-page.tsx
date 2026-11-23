import { DemoPlayer } from "@/components/marketing/demo-player";
import { JsonLd } from "@/components/marketing/json-ld";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { formatMoney, pricing, type PlanId } from "@/lib/pricing";

export function LandingPage({ locale }: { locale: Locale }) {
  const dictionary = getDictionary(locale);
  return (
    <>
      <JsonLd locale={locale} />
      <SiteHeader locale={locale} />
      <main>
        <section className="relative overflow-hidden bg-white">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden
            style={{
              backgroundImage: "radial-gradient(rgba(37,99,235,0.55) 1.35px, transparent 1.35px)",
              backgroundSize: "22px 22px",
              maskImage: "radial-gradient(ellipse at 55% 35%, #000 20%, transparent 75%)",
              WebkitMaskImage: "radial-gradient(ellipse at 55% 35%, #000 20%, transparent 75%)",
            }}
          />
          <div
            className="pointer-events-none absolute -top-24 right-[-8%] h-[420px] w-[420px] rounded-full bg-[#2563EB]/25 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute top-24 left-[-6%] h-72 w-72 rounded-full bg-[#06B6D4]/25 blur-3xl"
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 bg-transparent px-4 py-16 md:grid-cols-[1.05fr_0.95fr] md:px-6 md:py-24">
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
              <form action={`/${locale}/start`} method="get" className="mt-8 flex flex-col gap-3 sm:flex-row">
                <label className="sr-only" htmlFor="hero-url">
                  {dictionary.hero.urlLabel}
                </label>
                <Input
                  id="hero-url"
                  name="url"
                  type="url"
                  required
                  placeholder={dictionary.hero.urlPlaceholder}
                  className="h-12 border-[#BFDBFE] bg-white shadow-[0_0_0_4px_rgba(37,99,235,0.08)] sm:flex-1"
                />
                <Button type="submit" size="lg" className="rounded-full px-6">
                  {dictionary.hero.urlCta}
                </Button>
              </form>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button asChild variant="outline">
                  <a href={`/${locale}/start?mode=upload`}>{dictionary.hero.uploadCta}</a>
                </Button>
                <p className="text-sm text-slate-500">{dictionary.hero.note}</p>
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

        <section className="border-y border-[#dbe7ff] bg-white">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4 md:px-6">
            {dictionary.stats.map((stat) => (
              <div key={stat.label}>
                <dt className="font-display text-3xl font-semibold text-[#2563EB]">{stat.value}</dt>
                <dd className="mt-1 text-sm text-slate-600">{stat.label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-4 py-16 md:px-6">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#0891b2] uppercase">{dictionary.how.eyebrow}</p>
          <h2 className="rise mt-3 max-w-xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
            {dictionary.how.title}
          </h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {dictionary.how.steps.map((step, index) => (
              <li key={step.title} className="rounded-3xl border border-[#BFDBFE] bg-white/80 p-6 shadow-[0_16px_40px_rgba(37,99,235,0.08)] backdrop-blur">
                <p className="font-display text-3xl font-semibold text-[#2563EB]">0{index + 1}</p>
                <h3 className="mt-4 text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="demo" className="border-y border-[#dbe7ff] bg-gradient-to-b from-white to-[#f4f8ff]">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#0891b2] uppercase">{dictionary.demo.eyebrow}</p>
            <h2 className="rise mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
              {dictionary.demo.title}
            </h2>
            <p className="mt-3 max-w-2xl text-slate-600">{dictionary.demo.intro}</p>
            <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1.4fr_0.6fr]">
              <DemoPlayer
                src="/demos/northline-16x9.mp4"
                poster="/demos/northline-16x9.jpg"
                label={dictionary.demo.landscapeTitle}
                caption={dictionary.demo.landscapeCaption}
                orientation="landscape"
              />
              <DemoPlayer
                src="/demos/kin-9x16.mp4"
                poster="/demos/kin-9x16.jpg"
                label={dictionary.demo.portraitTitle}
                caption={dictionary.demo.portraitCaption}
                orientation="portrait"
              />
            </div>
          </div>
        </section>

        <section id="features" className="bg-[#0b1220] text-white">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#67e8f9] uppercase">{dictionary.features.eyebrow}</p>
            <h2 className="mt-3 max-w-xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
              {dictionary.features.title}
            </h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dictionary.features.items.map((item) => (
                <article
                  key={item.title}
                  className="card-lift rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_0_0_1px_rgba(37,99,235,0.25)]"
                >
                  <h3 className="text-xl font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 md:px-6">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#0891b2] uppercase">{dictionary.pricing.eyebrow}</p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight md:text-5xl">{dictionary.pricing.title}</h2>
          <p className="mt-3 max-w-2xl text-sm text-slate-600">{dictionary.pricing.note}</p>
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
                      ? "relative flex flex-col rounded-[28px] bg-gradient-to-br from-[#2563EB] to-[#06B6D4] p-[1.5px] shadow-[0_24px_60px_rgba(37,99,235,0.28)]"
                      : "flex flex-col rounded-[28px] border border-[#BFDBFE] bg-white p-6 shadow-[0_16px_40px_rgba(37,99,235,0.08)]"
                  }
                >
                  <div className={popular ? "flex h-full flex-col rounded-[26px] bg-white p-6" : "contents"}>
                    <p className="text-xs font-semibold tracking-wide text-[#2563EB] uppercase">
                      {popular ? dictionary.pricing.popular : value ? dictionary.pricing.bestValue : "\u00a0"}
                    </p>
                    <h3 className="mt-2 font-display text-3xl font-semibold">{dictionary.pricing.names[planId]}</h3>
                    <p className="mt-2 text-sm text-slate-600">{dictionary.pricing.blurbs[planId]}</p>
                    <p className="mt-6 font-display text-5xl font-semibold tracking-tight">{formatMoney(plan.unitAmount)}</p>
                    <p className="text-sm text-slate-500">
                      {dictionary.pricing.oneTime}
                      {plan.videos > 1
                        ? ` · ${dictionary.pricing.perVideo.replace("{price}", formatMoney(plan.perVideoAmount))}`
                        : ""}
                    </p>
                    <ul className="mt-6 flex-1 space-y-2 text-sm text-slate-700">
                      <li>{plan.videos === 1 ? dictionary.pricing.videoOne : dictionary.pricing.videos.replace("{count}", String(plan.videos))}</li>
                      <li>{dictionary.pricing.oneLanguage}</li>
                      <li>{dictionary.pricing.bothFormats}</li>
                      <li>{dictionary.pricing.maxLength}</li>
                      <li>{dictionary.pricing.endCard}</li>
                    </ul>
                    <form action="/api/checkout" method="post" className="mt-6">
                      <input type="hidden" name="planId" value={plan.id} />
                      <input type="hidden" name="locale" value={locale} />
                      <Button type="submit" className="w-full" variant={popular ? "default" : "secondary"}>
                        {dictionary.pricing.cta}
                      </Button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section id="faq" className="border-t border-[#dbe7ff] bg-[#f8fbff]">
          <div className="mx-auto max-w-3xl px-4 py-16 md:px-6">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#0891b2] uppercase">{dictionary.faq.eyebrow}</p>
            <h2 className="mt-3 font-display text-4xl font-semibold">{dictionary.faq.title}</h2>
            <div className="mt-8 divide-y divide-[#dbe7ff]">
              {dictionary.faq.items.map((item) => (
                <details key={item.q} className="group py-4">
                  <summary className="cursor-pointer list-none font-medium">
                    <span className="flex items-start justify-between gap-4">
                      {item.q}
                      <span className="text-[#2563EB] group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="pt-3 text-sm leading-6 text-slate-600">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} />
    </>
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
    <div className="rounded-[28px] border border-[#93C5FD] bg-white p-3 shadow-[0_0_0_1px_rgba(37,99,235,0.2),0_24px_70px_rgba(37,99,235,0.18)]">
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
          <div className="rounded-2xl bg-[#0B1220] p-4 text-white shadow-[0_12px_30px_rgba(37,99,235,0.35)]">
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
      <div className="mt-3 rounded-2xl bg-[#0B1220] p-3 text-white">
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
