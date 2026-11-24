import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { MusicPicker } from "@/components/app/music-picker";
import { musicCatalog } from "@/lib/music";
import { displayName, requireCustomer } from "@/lib/office";
import { getCreditAccess } from "@/lib/tiers";
import { voiceOptions } from "@/lib/voices";

const languageOptions = [
  { value: "en", label: "English" },
  { value: "zh-CN", label: "简体中文" },
  { value: "zh-TW", label: "繁體中文" },
] as const;

export default function NewVideoPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <NewVideo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function NewVideo({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const next = `/${locale}/dashboard/new${query.url ? `?url=${encodeURIComponent(query.url)}` : query.mode === "upload" ? "?mode=upload" : ""}`;
  const gate = await requireCustomer(locale, next);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const access = await getCreditAccess(gate.user.id, gate.user.credits);
  const uploadFirst = query.mode === "upload";
  return (
    <AppShell
      locale={locale}
      path="/dashboard/new"
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={gate.user.role === "admin"}
    >
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.office.newTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.office.newIntro}</p>
      <p className="mt-2 text-sm text-slate-500">{dictionary.start.languageHint}</p>
      {query.error ? <p className="mt-4 text-sm text-rose-600">{query.error}</p> : null}
      <MusicPicker
        labels={{
          title: dictionary.office.musicTitle,
          intro: dictionary.office.musicIntro,
          names: {
            tech: dictionary.office.musicTech,
            warm: dictionary.office.musicWarm,
            corporate: dictionary.office.musicCorporate,
            none: dictionary.office.musicNone,
          },
          bodies: {
            tech: dictionary.office.musicTechBody,
            warm: dictionary.office.musicWarmBody,
            corporate: dictionary.office.musicCorporateBody,
            none: dictionary.office.musicNoneBody,
          },
          play: dictionary.office.musicPlay,
          stop: dictionary.office.musicStop,
          missing: dictionary.office.musicMissing,
          upgrade: dictionary.office.upgrade,
        }}
        locked={!access.music}
        upgradeHref={`/${locale}#pricing`}
        previews={{
          tech: musicCatalog.find((track) => track.choice === "tech")!.previewPath,
          warm: musicCatalog.find((track) => track.choice === "warm")!.previewPath,
          corporate: musicCatalog.find((track) => track.choice === "corporate")!.previewPath,
        }}
      />
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <form
          action="/api/jobs"
          method="post"
          className={uploadFirst ? "order-2 grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5" : "order-1 grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5"}
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="sourceType" value="url" />
          <input type="hidden" name="music" value="tech" />
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.office.urlTitle}</h2>
          <Label htmlFor="url">{dictionary.start.urlLabel}</Label>
          <Input id="url" name="url" type="url" required defaultValue={query.url ?? ""} placeholder="https://" />
          <Choices dictionary={dictionary} locale={locale} />
          <Button type="submit">{dictionary.office.draftCta}</Button>
        </form>
        <form
          action="/api/jobs"
          method="post"
          encType="multipart/form-data"
          className={uploadFirst ? "order-1 grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5" : "order-2 grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5"}
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="sourceType" value="upload" />
          <input type="hidden" name="music" value="tech" />
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.office.uploadTitle}</h2>
          <Label htmlFor="file">{dictionary.start.fileLabel}</Label>
          <Input id="file" name="file" type="file" required accept=".ppt,.pptx,.pdf,application/pdf" />
          <Choices dictionary={dictionary} locale={locale} />
          <Button type="submit" variant="outline">
            {dictionary.office.draftCta}
          </Button>
        </form>
      </div>
    </AppShell>
  );
}

function Choices({
  dictionary,
  locale,
}: {
  dictionary: ReturnType<typeof getDictionary>;
  locale: Locale;
}) {
  const voiceDefault = locale === "en" ? "avery" : "lin";
  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">{dictionary.start.languages}</legend>
        {languageOptions.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm text-slate-700">
            <input type="radio" name="languages" value={option.value} defaultChecked={option.value === locale} />
            {option.label}
          </label>
        ))}
      </fieldset>
      <Label htmlFor="voice">{dictionary.office.voiceLabel}</Label>
      <select
        id="voice"
        name="voice"
        defaultValue={voiceDefault}
        className="h-11 rounded-full border border-[#E2E8F0] bg-white px-4 text-sm"
      >
        <optgroup label="English">
          {voiceOptions
            .filter((voice) => voice.group === "en")
            .map((voice) => (
              <option key={voice.id} value={voice.id}>
                {dictionary.office.voices[voice.id]}
              </option>
            ))}
        </optgroup>
        <optgroup label="中文">
          {voiceOptions
            .filter((voice) => voice.group === "zh")
            .map((voice) => (
              <option key={voice.id} value={voice.id}>
                {dictionary.office.voices[voice.id]}
              </option>
            ))}
        </optgroup>
      </select>
    </>
  );
}
