import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { OutreachFrame, OutreachNotice } from "@/components/app/outreach-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { ensureOutreachSettings } from "@/lib/outreach/actions";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function OutreachStatsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Stats params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Stats({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const copy = dictionary.outreach;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const prisma = getPrisma()!;
  const [sent, clicked, unsubscribed, bounced, settings] = await Promise.all([
    prisma.outreachSend.count({ where: { sentAt: { not: null } } }),
    prisma.outreachSend.count({ where: { OR: [{ clickedAt: { not: null } }, { demoClickedAt: { not: null } }] } }),
    prisma.outreachSuppression.count({ where: { reason: "unsubscribed" } }),
    prisma.outreachSuppression.count({ where: { reason: "bounced" } }),
    ensureOutreachSettings(),
  ]);
  const cards = [
    [copy.sent, sent],
    [copy.clicked, clicked],
    [copy.unsubscribed, unsubscribed],
    [copy.bounced, bounced],
  ] as const;
  return (
    <OutreachFrame locale={locale} path="/admin/outreach" user={gate.user} copy={copy}>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.statsTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{copy.statsIntro}</p>
      <OutreachNotice code={query.notice} copy={copy} />
      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-slate-900">{value}</p>
          </article>
        ))}
      </div>
      <form method="post" action="/api/admin/outreach" className="mt-8 grid max-w-2xl gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={`/${locale}/admin/outreach`} />
        <input type="hidden" name="action" value="settings" />
        <div>
          <Label htmlFor="physicalAddress">{copy.address}</Label>
          <Textarea id="physicalAddress" name="physicalAddress" defaultValue={settings?.physicalAddress ?? ""} className="mt-2 min-h-24" />
          <p className="mt-2 text-xs text-slate-500">{copy.addressHint}</p>
        </div>
        <div>
          <Label htmlFor="demoVideoUrl">{copy.demoUrl}</Label>
          <Input id="demoVideoUrl" name="demoVideoUrl" type="url" defaultValue={settings?.demoVideoUrl ?? ""} className="mt-2" />
          <p className="mt-2 text-xs text-slate-500">{copy.demoHint}</p>
        </div>
        <div>
          <Label htmlFor="dailyCap">{copy.dailyCap}</Label>
          <Input id="dailyCap" name="dailyCap" type="number" min={1} max={2000} defaultValue={settings?.dailyCap ?? 50} className="mt-2 max-w-40" />
        </div>
        <Button type="submit" size="sm" className="w-fit">
          {copy.save}
        </Button>
      </form>
    </OutreachFrame>
  );
}
