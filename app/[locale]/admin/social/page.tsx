import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import {
  ChannelBoard,
  DraftEditor,
  ManualQueue,
  PostList,
  SocialBanner,
  SocialCalendar,
  SocialEmpty,
  SocialFrame,
  SocialNotice,
} from "@/components/social/social-panels";
import { isLocale, type Locale } from "@/lib/locales";
import { requireSuperAdmin } from "@/lib/office";
import { currentMonth, loadSocialPage } from "@/lib/social/page-data";

export default function SocialPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string; month?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Social params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Social({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string; month?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const gate = await requireSuperAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const page = await loadSocialPage();
  const month = /^\d{4}-\d{2}$/.test(query.month ?? "") ? query.month! : currentMonth();
  return (
    <SocialFrame locale={locale} section="schedule">
      <h1 className="font-display text-4xl font-semibold text-slate-900">Social scheduling</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        XOOER is the pilot brand. Drafts can be written here or by a bot token. Scheduling needs a superadmin and a fresh two-factor check. This build never publishes for real.
      </p>
      <SocialNotice code={query.notice} />
      {page.state === "ready" ? (
        <>
          <SocialBanner page={page} />
          <ChannelBoard page={page} />
          <ManualQueue locale={locale} posts={page.posts} channels={page.channels} />
          <SocialCalendar locale={locale} month={month} posts={page.posts} />
          <PostList locale={locale} posts={page.posts} channels={page.channels} />
          <h2 className="mt-8 font-display text-xl font-semibold text-slate-900">New draft</h2>
          <DraftEditor locale={locale} post={null} channels={page.channels} />
        </>
      ) : (
        <SocialEmpty state={page.state} />
      )}
    </SocialFrame>
  );
}
