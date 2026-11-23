import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isDatabaseConfigured } from "@/lib/env";
import { currentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { isLocale, type Locale } from "@/lib/locales";
import { redirect } from "next/navigation";

export default function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  if (!isDatabaseConfigured()) return <NotConfigured locale={locale} />;
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login?next=/${locale}/dashboard`);
  const jobs = await getPrisma()!.job.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return (
    <>
      <SiteHeader locale={locale} path="/dashboard" />
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-5xl">{dictionary.app.jobs}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {dictionary.app.credits}: {user.credits} · {dictionary.app.tier}: {user.tier}
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild>
              <a href={`/${locale}/start`}>{dictionary.app.newVideo}</a>
            </Button>
            <form action="/api/auth/logout" method="post">
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" variant="outline">
                {dictionary.app.logout}
              </Button>
            </form>
          </div>
        </div>
        {user.stripeCustomerId ? (
          <form action="/api/billing/portal" method="post" className="mt-4">
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit" variant="ghost" size="sm">
              {dictionary.app.billing}
            </Button>
          </form>
        ) : null}
        {jobs.length === 0 ? (
          <p className="mt-10 rounded-3xl border border-dashed border-border p-8 text-muted-foreground">
            {dictionary.app.empty}
          </p>
        ) : (
          <ul className="mt-8 divide-y divide-border rounded-3xl border border-border bg-card">
            {jobs.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <a className="font-medium underline" href={`/${locale}/dashboard/jobs/${job.id}`}>
                    {job.title}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {dictionary.app.status[job.status] ?? job.status} · {job.progress}%
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">{job.sourceType}</p>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
