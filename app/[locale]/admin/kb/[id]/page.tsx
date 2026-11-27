import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, LOCALES, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function EditKbPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Edit params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Edit({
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
  const article = id === "new" ? null : await getPrisma()!.kbArticle.findUnique({ where: { id } });
  if (id !== "new" && !article) notFound();
  return (
    <>
      <a href={`/${locale}/admin/kb`} className="text-sm font-medium text-[#2563EB]">
        {copy.back}
      </a>
      <h1 className="mt-3 font-display text-4xl font-semibold text-slate-900">{article ? article.title : copy.create}</h1>
      {query.saved ? <p className="mt-2 text-sm text-emerald-700">{copy.saved}</p> : null}
      <form action="/api/admin/kb" method="post" className="mt-6 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        {article ? <input type="hidden" name="id" value={article.id} /> : null}
        <label className="grid gap-1 text-sm">
          {copy.localeLabel}
          <select name="articleLocale" defaultValue={article?.locale ?? "en"} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3">
            {LOCALES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          {copy.slug}
          <input name="slug" required defaultValue={article?.slug ?? ""} className="h-10 rounded-full border border-[#E2E8F0] px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          {copy.body}
          <input name="title" required defaultValue={article?.title ?? ""} aria-label={copy.body} className="h-10 rounded-full border border-[#E2E8F0] px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          {copy.tags}
          <input name="tags" defaultValue={article?.tags ?? ""} className="h-10 rounded-full border border-[#E2E8F0] px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          {copy.sourcePath}
          <input name="sourcePath" defaultValue={article?.sourcePath ?? ""} className="h-10 rounded-full border border-[#E2E8F0] px-3" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="published" value="yes" defaultChecked={article?.published ?? false} />
          {copy.published}
        </label>
        <label className="grid gap-1 text-sm">
          {copy.body}
          <textarea name="body" required rows={16} defaultValue={article?.body ?? ""} className="rounded-2xl border border-[#E2E8F0] px-3 py-2 font-mono text-sm" />
        </label>
        <Button type="submit" size="sm">
          {copy.save}
        </Button>
      </form>
    </>
  );
}
