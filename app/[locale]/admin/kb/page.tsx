import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { KB_GAPS } from "@/lib/support/gaps";
import { isLocale, LOCALES, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function AdminKbPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; locale?: string; published?: string; seeded?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Kb params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Kb({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; locale?: string; published?: string; seeded?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const where = {
    ...(query.q ? { OR: [{ title: { contains: query.q, mode: "insensitive" as const } }, { tags: { contains: query.q, mode: "insensitive" as const } }] } : {}),
    ...(query.locale && isLocale(query.locale) ? { locale: query.locale } : {}),
    ...(query.published === "yes" ? { published: true } : query.published === "no" ? { published: false } : {}),
  };
  const articles = await getPrisma()!.kbArticle.findMany({ where, orderBy: { updatedAt: "desc" }, take: 200 });
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.kbTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{copy.kbIntro}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={`/${locale}/admin/kb/new`} className="rounded-full bg-[#2563EB] px-4 py-2 text-sm font-medium text-white">
          {copy.create}
        </a>
        <form action="/api/admin/kb/seed" method="post">
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" size="sm" variant="outline">
            {copy.seed}
          </Button>
        </form>
      </div>
      <p className="mt-2 text-sm text-slate-500">{copy.seedHint}</p>
      {query.seeded ? <p className="mt-2 text-sm text-emerald-700">{copy.saved}</p> : null}
      <form method="get" className="mt-4 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 md:grid-cols-4">
        <input name="q" defaultValue={query.q ?? ""} placeholder={copy.search} aria-label={copy.search} className="h-10 rounded-full border border-[#E2E8F0] px-3 text-sm md:col-span-2" />
        <select name="locale" defaultValue={query.locale ?? ""} aria-label={copy.localeLabel} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{copy.all}</option>
          {LOCALES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select name="published" defaultValue={query.published ?? ""} aria-label={copy.published} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{copy.all}</option>
          <option value="yes">{copy.published}</option>
          <option value="no">{copy.unpublished}</option>
        </select>
        <Button type="submit" size="sm">
          {copy.search}
        </Button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white" data-testid="admin-kb-table">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{copy.body}</th>
              <th className="px-4 py-3 font-medium">{copy.localeLabel}</th>
              <th className="px-4 py-3 font-medium">{copy.published}</th>
              <th className="px-4 py-3 font-medium">{copy.view}</th>
            </tr>
          </thead>
          <tbody>
            {articles.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-slate-500">
                  {copy.empty}
                </td>
              </tr>
            ) : (
              articles.map((article) => (
                <tr key={article.id} className="border-b border-[#F1F5F9] last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{article.title}</p>
                    <p className="text-xs text-slate-500">{article.slug}</p>
                  </td>
                  <td className="px-4 py-3">{article.locale}</td>
                  <td className="px-4 py-3">{article.published ? copy.published : copy.unpublished}</td>
                  <td className="px-4 py-3">
                    <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/kb/${article.id}`}>
                      {copy.view}
                    </a>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <section className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <h2 className="font-display text-xl font-semibold text-slate-900">{copy.gapsTitle}</h2>
        <ul className="mt-3 grid gap-2 text-sm text-slate-600">
          {KB_GAPS.map((gap) => (
            <li key={gap.id}>{gap.text}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
