import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { OutreachFrame, OutreachNotice, outreachStatusLabel } from "@/components/app/outreach-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { ensureOutreachSettings } from "@/lib/outreach/actions";
import { outgoingMessage } from "@/lib/outreach/message";
import { requireSuperAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/site";

export default function OutreachCampaignPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Campaign params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Campaign({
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
  const dictionary = getDictionary(locale);
  const copy = dictionary.outreach;
  const gate = await requireSuperAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const prisma = getPrisma()!;
  const campaign = await prisma.outreachCampaign.findUnique({ where: { id } });
  if (!campaign) notFound();
  const [settings, sample, sent] = await Promise.all([
    ensureOutreachSettings(),
    prisma.outreachLead.findFirst({ where: { status: "new" }, orderBy: { createdAt: "asc" } }),
    prisma.outreachSend.count({ where: { campaignId: campaign.id, sentAt: { not: null } } }),
  ]);
  const preview = outgoingMessage({
    subject: campaign.subject,
    body: campaign.body,
    demoUrl: campaign.demoVideoUrl,
    locationLine: settings?.locationLine ?? "",
    site: siteUrl(),
    leadId: sample?.id ?? "lead",
    sendId: "preview",
    token: "preview-token-not-live",
  });
  const next = `/${locale}/admin/outreach/campaigns/${campaign.id}`;
  return (
    <OutreachFrame locale={locale} path="/admin/outreach/campaigns" user={gate.user} copy={copy}>
      <a href={`/${locale}/admin/outreach/campaigns`} className="text-sm font-medium text-[#2563EB]">
        {copy.back}
      </a>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{campaign.name}</h1>
        <p className="text-sm text-slate-500">
          {outreachStatusLabel(campaign.status, copy)} · {copy.sent} {sent}
        </p>
      </div>
      <OutreachNotice code={query.notice} copy={copy} />
      <form method="post" action="/api/admin/outreach" className="mt-6 grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="action" value="save" />
        <input type="hidden" name="campaignId" value={campaign.id} />
        <div>
          <Label htmlFor="name">{copy.newCampaign}</Label>
          <Input id="name" name="name" defaultValue={campaign.name} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="subject">{copy.subject}</Label>
          <Input id="subject" name="subject" defaultValue={campaign.subject} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="body">{copy.body}</Label>
          <Textarea id="body" name="body" defaultValue={campaign.body} className="mt-2 min-h-80 font-mono text-sm" />
          <p className="mt-2 text-xs text-slate-500">{copy.fixedCopy}</p>
        </div>
        <div>
          <Label htmlFor="demoVideoUrl">{copy.demoUrl}</Label>
          <Input id="demoVideoUrl" name="demoVideoUrl" type="url" defaultValue={campaign.demoVideoUrl} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="dailyCap">{copy.campaignCap}</Label>
          <Input id="dailyCap" name="dailyCap" type="number" min={1} max={2000} defaultValue={campaign.dailyCap} className="mt-2 max-w-40" />
        </div>
        <Button type="submit" size="sm" className="w-fit">
          {copy.save}
        </Button>
      </form>
      <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{copy.preview}</h2>
        <p className="mt-2 text-xs text-slate-500">{copy.previewHint}</p>
        <p className="mt-4 text-sm font-medium text-slate-900">{preview.subject}</p>
        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-4 text-sm text-slate-700">{preview.body}</pre>
      </section>
      <div className="mt-6 flex flex-wrap items-start gap-3">
        {campaign.status !== "sending" ? (
          <form method="post" action="/api/admin/outreach" className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="action" value="start" />
            <input type="hidden" name="campaignId" value={campaign.id} />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="confirm" value="yes" required />
              {copy.startConfirm}
            </label>
            <p className="mt-2 max-w-md text-xs text-slate-500">{copy.startHint}</p>
            <Button type="submit" size="sm" className="mt-3">
              {copy.start}
            </Button>
          </form>
        ) : (
          <form method="post" action="/api/admin/outreach">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="action" value="pause" />
            <input type="hidden" name="campaignId" value={campaign.id} />
            <Button type="submit" size="sm" variant="outline">
              {copy.pause}
            </Button>
          </form>
        )}
      </div>
    </OutreachFrame>
  );
}
