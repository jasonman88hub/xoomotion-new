import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AuditTable, SocialEmpty, SocialFrame } from "@/components/social/social-panels";
import { isLocale, type Locale } from "@/lib/locales";
import { requireSuperAdmin } from "@/lib/office";
import { loadSocialPage } from "@/lib/social/page-data";

export default function SocialAuditPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Audit params={params} />
    </Suspense>
  );
}

async function Audit({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const gate = await requireSuperAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const page = await loadSocialPage();
  return (
    <SocialFrame locale={locale} section="audit">
      <h1 className="font-display text-4xl font-semibold text-slate-900">Audit log</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Approval and audit rows are append-only. The application has no update or delete for them, and the database triggers reject both.
      </p>
      {page.state === "ready" ? <AuditTable audits={page.audits} /> : <SocialEmpty state={page.state} />}
    </SocialFrame>
  );
}
