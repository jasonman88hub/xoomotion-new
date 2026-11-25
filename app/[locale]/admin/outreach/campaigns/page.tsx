import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { OutreachFrame, OutreachNotice, outreachStatusLabel } from "@/components/app/outreach-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { formatWhen, requireSuperAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function OutreachCampaignsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Campaigns params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Campaigns({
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
  const gate = await requireSuperAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const campaigns = await getPrisma()!.outreachCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 40 });
  return (
    <OutreachFrame locale={locale} path="/admin/outreach/campaigns" user={gate.user} copy={copy}>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.campaignsTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{copy.campaignsIntro}</p>
      <OutreachNotice code={query.notice} copy={copy} />
      <form method="post" action="/api/admin/outreach" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={`/${locale}/admin/outreach/campaigns`} />
        <input type="hidden" name="action" value="create" />
        <div className="min-w-64 flex-1">
          <Label htmlFor="name">{copy.newCampaign}</Label>
          <Input id="name" name="name" className="mt-2" placeholder="Homepage ideas" />
        </div>
        <Button type="submit" size="sm">
          {copy.create}
        </Button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{copy.newCampaign}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.status}</th>
              <th className="px-4 py-3 font-medium">{copy.dailyCap}</th>
              <th className="px-4 py-3 font-medium">{dictionary.office.date}</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {campaigns.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-slate-500">
                  {dictionary.admin.empty}
                </td>
              </tr>
            ) : (
              campaigns.map((campaign) => (
                <tr key={campaign.id} className="border-b border-[#F1F5F9] last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-900">{campaign.name}</td>
                  <td className="px-4 py-3">{outreachStatusLabel(campaign.status, copy)}</td>
                  <td className="px-4 py-3">{campaign.dailyCap}</td>
                  <td className="px-4 py-3">{formatWhen(campaign.createdAt, locale)}</td>
                  <td className="px-4 py-3">
                    <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/outreach/campaigns/${campaign.id}`}>
                      {copy.open}
                    </a>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </OutreachFrame>
  );
}
