import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";

export default function GuidePage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Guide params={params} />
    </Suspense>
  );
}

async function Guide({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard/guide`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const studio = dictionary.studio;
  const groups = [
    ["website", studio.sourceWebsite],
    ["ppt", studio.sourcePpt],
    ["doc", studio.sourceDoc],
  ] as const;
  return (
    <AppShell
      locale={locale}
      path="/dashboard/guide"
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={isAdmin(gate.user)}
    >
      <h1 className="font-display text-4xl font-semibold text-slate-900">{studio.guideTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{studio.guideIntro}</p>
      <div className="mt-4 grid gap-3">
        {groups.map(([id, title]) => (
          <section key={id} className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <h2 className="font-display text-xl font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{studio.limits[id]}</p>
            <p className="mt-1 text-sm text-slate-600">{studio.tips[id]}</p>
            <dl className="mt-3 space-y-2">
              {studio.faqs[id].map((item) => (
                <div key={item.q}>
                  <dt className="text-sm font-medium text-slate-900">{item.q}</dt>
                  <dd className="text-sm text-slate-600">{item.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
