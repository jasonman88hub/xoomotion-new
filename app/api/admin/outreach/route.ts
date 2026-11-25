import { NextResponse } from "next/server";
import { connection } from "next/server";
import {
  createCampaign,
  importOutreachLeads,
  markLead,
  queueCrawl,
  saveCampaign,
  saveOutreachSettings,
  setCampaignSending,
} from "@/lib/outreach/actions";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import type { Locale } from "@/lib/locales";

function nextPath(locale: Locale, form: FormData) {
  const next = String(form.get("next") ?? "");
  const path = next.split("?")[0] ?? "";
  if (!path.startsWith(`/${locale}/admin/outreach`)) return `/${locale}/admin/outreach`;
  return path;
}

function redirectTo(path: string, key: string, value: string) {
  const url = absolute(path);
  url.searchParams.set(key, value);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const next = nextPath(locale, form);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=${encodeURIComponent(next)}`), 303);
  if (user.role !== "admin") return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const action = String(form.get("action") ?? "");

  if (action === "settings") return redirectTo(next, "notice", await saveOutreachSettings(form));
  if (action === "import") {
    const result = await importOutreachLeads(form);
    if (result.error) return redirectTo(next, "notice", result.error);
    return redirectTo(next, "imported", String(result.added));
  }
  if (action === "lead") return redirectTo(next, "notice", await markLead(form));
  if (action === "crawl") return redirectTo(next, "notice", await queueCrawl(form));
  if (action === "create") {
    const result = await createCampaign(form);
    if (result.error || !result.id) return redirectTo(next, "notice", result.error ?? "config");
    return NextResponse.redirect(absolute(`/${locale}/admin/outreach/campaigns/${result.id}`), 303);
  }
  if (action === "save") return redirectTo(next, "notice", await saveCampaign(form));
  if (action === "start") return redirectTo(next, "notice", await setCampaignSending(form, true));
  if (action === "pause") return redirectTo(next, "notice", await setCampaignSending(form, false));
  return redirectTo(next, "notice", "missing");
}
