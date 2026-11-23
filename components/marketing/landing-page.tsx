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
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.15fr_0.85fr] md:px-6 md:py-20">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-secondary uppercase">
              {dictionary.hero.eyebrow}
            </p>
            <h1 className="mt-4 max-w-xl font-display text-5xl leading-[1.05] text-balance md:text-7xl">
              {dictionary.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">{dictionary.hero.subtitle}</p>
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
                className="h-12 sm:flex-1"
              />
              <Button type="submit" size="lg">
                {dictionary.hero.urlCta}
              </Button>
            </form>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button asChild variant="outline">
                <a href={`/${locale}/start?mode=upload`}>{dictionary.hero.uploadCta}</a>
              </Button>
              <p className="text-sm text-muted-foreground">{dictionary.hero.note}</p>
            </div>
          </div>
          <FilmCard />
        </section>

        <section id="how" className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
            <p className="text-xs font-medium tracking-[0.18em] text-secondary uppercase">
              {dictionary.how.eyebrow}
            </p>
            <h2 className="mt-3 max-w-xl font-display text-4xl md:text-5xl">{dictionary.how.title}</h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {dictionary.how.steps.map((step, index) => (
                <li key={step.title} className="rounded-3xl border border-border bg-background p-6">
                  <p className="font-display text-3xl text-primary">0{index + 1}</p>
                  <h3 className="mt-4 font-display text-2xl">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="samples" className="mx-auto max-w-6xl px-4 py-16 md:px-6">
          <p className="text-xs font-medium tracking-[0.18em] text-secondary uppercase">
            {dictionary.samples.eyebrow}
          </p>
          <h2 className="mt-3 font-display text-4xl md:text-5xl">{dictionary.samples.title}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">{dictionary.samples.intro}</p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {dictionary.samples.items.map((item, index) => (
              <article key={item.title} className="overflow-hidden rounded-3xl border border-border bg-card">
                <div
                  className={
                    index === 1
                      ? "relative aspect-video bg-[#1e4c48]"
                      : index === 2
                        ? "relative aspect-video bg-[#e23d2b]"
                        : "relative aspect-video bg-[#14120f]"
                  }
                >
                  <div className="absolute inset-4 rounded-xl border border-white/30" />
                  <div className="absolute bottom-6 left-6 right-6">
                    <p className="text-[11px] tracking-[0.16em] text-white/70 uppercase">
                      {dictionary.samples.placeholder}
                    </p>
                    <p className="mt-1 font-display text-2xl text-white">{item.title}</p>
                  </div>
                  <span className="absolute top-4 right-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white">
                    ▶
                  </span>
                </div>
                <div className="space-y-2 p-5 text-sm">
                  <p>{item.caption}</p>
                  <p className="text-muted-foreground">
                    {item.format} · {item.language}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="features" className="bg-secondary text-secondary-foreground">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
            <p className="text-xs font-medium tracking-[0.18em] text-[#f3d48a] uppercase">
              {dictionary.features.eyebrow}
            </p>
            <h2 className="mt-3 max-w-xl font-display text-4xl md:text-5xl">{dictionary.features.title}</h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dictionary.features.items.map((item) => (
                <article key={item.title} className="rounded-3xl bg-white/10 p-5">
                  <h3 className="font-display text-2xl">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#d7ebe8]">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 md:px-6">
          <p className="text-xs font-medium tracking-[0.18em] text-secondary uppercase">
            {dictionary.pricing.eyebrow}
          </p>
          <h2 className="mt-3 font-display text-4xl md:text-5xl">{dictionary.pricing.title}</h2>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{dictionary.pricing.note}</p>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {pricing.plans.map((plan) => {
              const planId = plan.id as PlanId;
              const featured = plan.id === "starter";
              return (
                <article
                  key={plan.id}
                  className={
                    featured
                      ? "flex flex-col rounded-3xl border-2 border-primary bg-card p-6"
                      : "flex flex-col rounded-3xl border border-border bg-card p-6"
                  }
                >
                  {featured ? (
                    <p className="text-xs font-medium tracking-wide text-primary uppercase">
                      {dictionary.pricing.popular}
                    </p>
                  ) : (
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">&nbsp;</p>
                  )}
                  <h3 className="mt-2 font-display text-3xl">{dictionary.pricing.names[planId]}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{dictionary.pricing.blurbs[planId]}</p>
                  <p className="mt-6 font-display text-5xl">{formatMoney(plan.unitAmount)}</p>
                  <p className="text-sm text-muted-foreground">
                    {plan.mode === "payment" ? dictionary.pricing.oneTime : dictionary.pricing.perMonth}
                  </p>
                  <ul className="mt-6 flex-1 space-y-2 text-sm">
                    <li>
                      {plan.videos === 1
                        ? dictionary.pricing.videoOne
                        : dictionary.pricing.videos.replace("{count}", String(plan.videos))}
                    </li>
                    <li>
                      {plan.languages > 1
                        ? dictionary.pricing.bothLanguages
                        : dictionary.pricing.oneLanguage}
                    </li>
                    <li>{dictionary.pricing.bothFormats}</li>
                    <li>{plan.customLogo ? dictionary.pricing.logo : dictionary.pricing.endCard}</li>
                  </ul>
                  <form action="/api/checkout" method="post" className="mt-6">
                    <input type="hidden" name="planId" value={plan.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <Button type="submit" className="w-full" variant={featured ? "default" : "secondary"}>
                      {dictionary.pricing.cta}
                    </Button>
                  </form>
                </article>
              );
            })}
          </div>
        </section>

        <section id="faq" className="border-t border-border bg-card">
          <div className="mx-auto max-w-3xl px-4 py-16 md:px-6">
            <p className="text-xs font-medium tracking-[0.18em] text-secondary uppercase">
              {dictionary.faq.eyebrow}
            </p>
            <h2 className="mt-3 font-display text-4xl">{dictionary.faq.title}</h2>
            <div className="mt-8 divide-y divide-border">
              {dictionary.faq.items.map((item) => (
                <details key={item.q} className="group py-4">
                  <summary className="cursor-pointer list-none font-medium">
                    <span className="flex items-start justify-between gap-4">
                      {item.q}
                      <span className="text-primary group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="pt-3 text-sm leading-6 text-muted-foreground">{item.a}</p>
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

function FilmCard() {
  return (
    <div className="relative">
      <div className="absolute -left-3 top-6 bottom-6 hidden w-3 flex-col justify-between md:flex" aria-hidden>
        {Array.from({ length: 7 }).map((_, index) => (
          <span key={index} className="h-4 rounded-sm bg-ink" />
        ))}
      </div>
      <div className="rounded-[28px] bg-ink p-3 text-[#f4efe6] shadow-[0_24px_60px_rgba(20,18,15,0.18)]">
        <div className="aspect-video rounded-2xl bg-[#2a241c] p-5">
          <p className="text-[11px] tracking-[0.16em] text-[#f3d48a] uppercase">16:9</p>
          <p className="mt-6 font-display text-3xl leading-tight">Harbor kettle. Four scenes. One URL.</p>
          <div className="mt-6 h-2 w-2/3 rounded-full bg-white/20">
            <div className="h-2 w-1/2 rounded-full bg-primary" />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-3">
          <div className="rounded-2xl bg-[#2a241c] p-4">
            <p className="text-[11px] tracking-[0.16em] text-[#f3d48a] uppercase">Voice</p>
            <p className="mt-2 text-sm">中文 · English</p>
          </div>
          <div className="aspect-[9/16] w-24 rounded-2xl bg-[#e23d2b] p-3">
            <p className="text-[10px] tracking-[0.14em] uppercase">9:16</p>
            <p className="mt-6 font-display text-lg leading-none">Play</p>
          </div>
        </div>
      </div>
    </div>
  );
}
