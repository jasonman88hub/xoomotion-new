import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { currentUser } from "@/lib/auth";
import { estimateScriptSeconds } from "@/lib/duration";
import { MAX_VIDEO_SECONDS } from "@/lib/pricing";
import { isDatabaseConfigured } from "@/lib/env";
import { NotConfigured } from "@/components/app/not-configured";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { readStoredScript } from "@/lib/jobs";
import { isLocale, type Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";

export default function JobPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <Job params={params} />
    </Suspense>
  );
}

async function Job({ params }: { params: Promise<{ locale: string; id: string }> }) {
  await connection();
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  if (!isDatabaseConfigured()) return <NotConfigured locale={locale} />;
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login?next=/${locale}/dashboard/jobs/${id}`);
  const job = await getPrisma()!.job.findFirst({ where: { id, userId: user.id } });
  if (!job) notFound();
  const script = readStoredScript(job.scriptJson);
  const estimated = script ? Math.ceil(estimateScriptSeconds(script)) : 0;
  const tooLong = estimated > MAX_VIDEO_SECONDS;
  const outputs = parseOutputs(job.outputJson);
  const refreshing = job.status === "queued" || job.status === "rendering";
  return (
    <>
      {refreshing ? <meta httpEquiv="refresh" content="4" /> : null}
      <SiteHeader locale={locale} path={`/dashboard/jobs/${id}`} />
      <main className="mx-auto w-full max-w-3xl px-4 py-10">
        <a className="text-sm text-muted-foreground underline" href={`/${locale}/dashboard`}>
          {dictionary.job.back}
        </a>
        <h1 className="mt-3 font-display text-4xl">{job.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {dictionary.app.status[job.status] ?? job.status} · {job.progress}%
          {job.ttsProvider ? ` · ${job.ttsProvider}` : ""}
        </p>
        {script?.provider ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {dictionary.job.provider}: {script.provider}
            {script.warning ? ` (${script.warning})` : ""}
          </p>
        ) : null}
        {script ? (
          <p className={tooLong ? "mt-3 text-sm text-primary" : "mt-3 text-sm text-muted-foreground"}>
            {tooLong
              ? dictionary.job.tooLong.replace("{seconds}", String(estimated))
              : dictionary.job.duration.replace("{seconds}", String(estimated))}
          </p>
        ) : null}
        {job.error ? (
          <p className="mt-4 rounded-2xl bg-[#fde8e4] px-4 py-3 text-sm text-primary">
            {dictionary.job.failed} {job.error}
          </p>
        ) : null}
        {refreshing ? <p className="mt-4 text-sm">{dictionary.job.rendering}</p> : null}
        {outputs.length > 0 ? (
          <section className="mt-8 grid gap-4">
            <h2 className="font-display text-2xl">{dictionary.job.download}</h2>
            {outputs.map((file) => (
              <article key={file.name} className="rounded-3xl border border-border bg-card p-4">
                <p className="text-sm font-medium">
                  {file.format === "16:9" ? dictionary.job.landscape : dictionary.job.portrait} · {file.language}
                </p>
                <video
                  className="mt-3 w-full rounded-2xl bg-ink"
                  controls
                  src={`/api/jobs/${job.id}/download?file=${encodeURIComponent(file.name)}`}
                />
                <a
                  className="mt-3 inline-block text-sm text-primary underline"
                  href={`/api/jobs/${job.id}/download?file=${encodeURIComponent(file.name)}&download=1`}
                >
                  {dictionary.job.download}
                </a>
              </article>
            ))}
          </section>
        ) : null}
        {script ? (
          <form action={`/api/jobs/${job.id}/script`} method="post" className="mt-8 grid gap-6">
            <input type="hidden" name="locale" value={locale} />
            {script.versions.map((version) => (
              <section key={version.language} className="grid gap-4">
                <h2 className="font-display text-2xl">
                  {dictionary.job.scriptTitle} · {version.language}
                </h2>
                {version.scenes.map((scene, index) => (
                  <div key={scene.id} className="grid gap-3 rounded-3xl border border-border bg-card p-4">
                    <p className="text-xs text-muted-foreground">{index + 1}</p>
                    <Label htmlFor={`${version.language}-${index}-narration`}>{dictionary.job.narration}</Label>
                    <Textarea
                      id={`${version.language}-${index}-narration`}
                      name={`narration__${version.language}__${index}`}
                      defaultValue={scene.narration}
                      required
                    />
                    <Label htmlFor={`${version.language}-${index}-caption`}>{dictionary.job.caption}</Label>
                    <Input
                      id={`${version.language}-${index}-caption`}
                      name={`caption__${version.language}__${index}`}
                      defaultValue={scene.caption}
                      required
                    />
                    <Label htmlFor={`${version.language}-${index}-focus`}>{dictionary.job.focus}</Label>
                    <Input
                      id={`${version.language}-${index}-focus`}
                      name={`focus__${version.language}__${index}`}
                      defaultValue={scene.focusText ?? ""}
                    />
                  </div>
                ))}
                <Label htmlFor={`headline-${version.language}`}>{dictionary.job.headline}</Label>
                <Input
                  id={`headline-${version.language}`}
                  name={`headline__${version.language}`}
                  defaultValue={version.endCard.headline}
                />
              </section>
            ))}
            <section className="grid gap-3 rounded-3xl border border-border p-4">
              <h2 className="font-display text-2xl">{dictionary.job.endCard}</h2>
              <Label htmlFor="end-url">{dictionary.job.url}</Label>
              <Input id="end-url" name="endUrl" defaultValue={script.versions[0]?.endCard.url ?? ""} />
              <Label htmlFor="end-contact">{dictionary.job.contact}</Label>
              <Input id="end-contact" name="endContact" defaultValue={script.versions[0]?.endCard.contact ?? ""} />
            </section>
            <Button type="submit">{dictionary.job.save}</Button>
          </form>
        ) : null}
        <form action={`/api/jobs/${job.id}/render`} method="post" className="mt-4">
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="secondary">
            {job.status === "failed" ? dictionary.job.retry : dictionary.job.render}
          </Button>
          {user.credits < 1 && job.status !== "queued" && job.status !== "rendering" ? (
            <p className="mt-3 text-sm text-primary">{dictionary.job.noCredits}</p>
          ) : null}
        </form>
      </main>
    </>
  );
}

function parseOutputs(raw: string | null) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as {
      files?: { name: string; language: string; format: string }[];
    };
    return parsed.files ?? [];
  } catch {
    return [];
  }
}
