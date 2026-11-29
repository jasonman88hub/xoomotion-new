import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { NotConfigured } from "@/components/app/not-configured";
import { DraftEditor, PublishPackPanel, SocialEmpty, SocialFrame, SocialNotice } from "@/components/social/social-panels";
import { isLocale, type Locale } from "@/lib/locales";
import { requireSuperAdmin } from "@/lib/office";
import { loadSocialPost } from "@/lib/social/page-data";

export default function SocialPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <PostPage params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PostPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  await connection();
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const gate = await requireSuperAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const loaded = await loadSocialPost(id);
  return (
    <SocialFrame locale={locale} section="schedule">
      <p className="text-sm text-slate-500">
        <Link href={`/${locale}/admin/social`} className="underline">
          Calendar
        </Link>
      </p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-slate-900">Draft</h1>
      <SocialNotice code={query.notice} />
      {loaded.page.state !== "ready" ? <SocialEmpty state={loaded.page.state} /> : null}
      {loaded.page.state === "ready" && !loaded.post ? <p className="mt-4 text-sm text-slate-600">That draft is not in the XOOER calendar.</p> : null}
      {loaded.page.state === "ready" && loaded.post ? (
        <>
          <PublishPackPanel locale={locale} post={loaded.post} approved={loaded.approvals > 0} />
          <DraftEditor locale={locale} post={loaded.post} channels={loaded.page.channels} />
        </>
      ) : null}
    </SocialFrame>
  );
}
