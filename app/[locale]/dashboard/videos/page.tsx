import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { VideoCard } from "@/components/app/video-card";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";

export default function VideosPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Videos params={params} />
    </Suspense>
  );
}

async function Videos({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard/videos`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const jobs = await getPrisma()!.job.findMany({
    where: { userId: gate.user.id },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <AppShell
      locale={locale}
      path="/dashboard/videos"
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={isAdmin(gate.user)}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.office.videosTitle}</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.office.videosIntro}</p>
        </div>
        <Button asChild className="h-12">
          <a href={`/${locale}/dashboard/new`}>{dictionary.office.newVideo}</a>
        </Button>
      </div>
      {jobs.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">
          {dictionary.office.emptyVideos}
        </p>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {jobs.map((job) => (
            <VideoCard key={job.id} locale={locale} dictionary={dictionary} job={job} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
