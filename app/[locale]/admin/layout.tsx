import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, requireAdmin } from "@/lib/office";
import { isSuperAdmin } from "@/lib/roles";
import { noIndexMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  return noIndexMetadata(locale, "admin");
}

export default function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <AdminFrame params={params}>{children}</AdminFrame>
    </Suspense>
  );
}

async function AdminFrame({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  return (
    <AppShell
      locale={locale}
      section="admin"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin
      superadmin={isSuperAdmin(gate.user)}
    >
      {children}
    </AppShell>
  );
}
