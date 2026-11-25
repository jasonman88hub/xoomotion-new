import { NextResponse } from "next/server";
import type { Locale } from "@/lib/locales";
import {
  createCampaign,
  importOutreachLeads,
  markLead,
  queueCrawl,
  saveCampaign,
  saveOutreachSettings,
  setCampaignSending,
} from "@/lib/outreach/actions";
import { leadsToCsv } from "@/lib/outreach/csv";
import { leadFilters, leadWhere } from "@/lib/outreach/filters";
import { getPrisma } from "@/lib/prisma";
import { requireSuperAdminApi } from "@/lib/roles";
import { absolute, localeFromForm } from "@/lib/redirects";

export type OutreachOps = {
  saveOutreachSettings: typeof saveOutreachSettings;
  importOutreachLeads: typeof importOutreachLeads;
  markLead: typeof markLead;
  queueCrawl: typeof queueCrawl;
  createCampaign: typeof createCampaign;
  saveCampaign: typeof saveCampaign;
  setCampaignSending: typeof setCampaignSending;
};

const defaultOps: OutreachOps = {
  saveOutreachSettings,
  importOutreachLeads,
  markLead,
  queueCrawl,
  createCampaign,
  saveCampaign,
  setCampaignSending,
};

export type OutreachPostResult = { status: 403 } | { status: 200; redirect: string };

function nextPath(locale: Locale, form: FormData) {
  const next = String(form.get("next") ?? "");
  const path = next.split("?")[0] ?? "";
  if (!path.startsWith(`/${locale}/admin/outreach`)) return `/${locale}/admin/outreach`;
  return path;
}

function withQuery(path: string, key: string, value: string) {
  const url = absolute(path);
  url.searchParams.set(key, value);
  return url.toString();
}

export async function runOutreachPost(
  user: { role: string } | null,
  form: FormData,
  ops: OutreachOps = defaultOps,
): Promise<OutreachPostResult> {
  if (requireSuperAdminApi(user)) return { status: 403 };
  const locale = localeFromForm(form.get("locale"));
  const next = nextPath(locale, form);
  const action = String(form.get("action") ?? "");

  if (action === "settings") {
    return { status: 200, redirect: withQuery(next, "notice", await ops.saveOutreachSettings(form)) };
  }
  if (action === "import") {
    const result = await ops.importOutreachLeads(form);
    if (result.error) return { status: 200, redirect: withQuery(next, "notice", result.error) };
    return { status: 200, redirect: withQuery(next, "imported", String(result.added)) };
  }
  if (action === "lead") return { status: 200, redirect: withQuery(next, "notice", await ops.markLead(form)) };
  if (action === "crawl") return { status: 200, redirect: withQuery(next, "notice", await ops.queueCrawl(form)) };
  if (action === "create") {
    const result = await ops.createCampaign(form);
    if (result.error || !result.id) {
      return { status: 200, redirect: withQuery(next, "notice", result.error ?? "config") };
    }
    return { status: 200, redirect: absolute(`/${locale}/admin/outreach/campaigns/${result.id}`).toString() };
  }
  if (action === "save") return { status: 200, redirect: withQuery(next, "notice", await ops.saveCampaign(form)) };
  if (action === "start") {
    return { status: 200, redirect: withQuery(next, "notice", await ops.setCampaignSending(form, true)) };
  }
  if (action === "pause") {
    return { status: 200, redirect: withQuery(next, "notice", await ops.setCampaignSending(form, false)) };
  }
  return { status: 200, redirect: withQuery(next, "notice", "missing") };
}

export function outreachPostResponse(result: OutreachPostResult) {
  if (result.status === 403) return new Response("Forbidden", { status: 403 });
  return NextResponse.redirect(result.redirect, 303);
}

type LeadRow = Parameters<typeof leadsToCsv>[0][number];

async function loadLeadsFromDb(request: Request): Promise<LeadRow[] | null> {
  const prisma = getPrisma();
  if (!prisma) return null;
  const url = new URL(request.url);
  const filters = leadFilters({
    q: url.searchParams.get("q") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  });
  return prisma.outreachLead.findMany({
    where: leadWhere(filters),
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
}

export async function outreachExportResponse(
  user: { role: string } | null,
  request: Request,
  loadLeads?: (request: Request) => Promise<LeadRow[] | null>,
) {
  const denied = requireSuperAdminApi(user);
  if (denied) return denied;
  const leads = await (loadLeads ?? loadLeadsFromDb)(request);
  if (!leads) return new Response("Database is not configured", { status: 503 });
  return new Response(leadsToCsv(leads), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=outreach-leads.csv",
    },
  });
}
