import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, formatWhen, requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function AdminUsersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Users params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Users({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const prisma = getPrisma()!;
  const [users, notes] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.creditLedger.findMany({
      where: { reason: "admin_adjust" },
      include: { user: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  return (
    <AppShell locale={locale} path="/admin/users" section="admin" name={displayName(gate.user)} email={gate.user.email} isAdmin>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.admin.usersTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.admin.usersIntro}</p>
      {query.saved ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.admin.saved}</p> : null}
      <div className="mt-6 grid gap-3">
        {users.map((user) => (
          <article key={user.id} className="grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)]">
            <div>
              <p className="font-medium text-slate-900">{displayName(user)}</p>
              <p className="text-sm text-slate-500">{user.email}</p>
              <p className="mt-2 text-sm text-slate-600">
                {dictionary.admin.credits}: <span className="font-semibold text-slate-900">{user.credits}</span>
                {" · "}
                {user.role === "admin" ? dictionary.admin.roleAdmin : dictionary.admin.roleCustomer}
                {" · "}
                {formatWhen(user.createdAt, locale)}
              </p>
            </div>
            <form action="/api/admin/credits" method="post" className="grid gap-2 sm:grid-cols-[88px_1fr_auto] sm:items-center">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="userId" value={user.id} />
              <Input name="delta" type="number" required defaultValue={1} aria-label={dictionary.admin.delta} className="h-10" />
              <select name="tier" defaultValue="pack1" aria-label={dictionary.admin.role} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
                <option value="pack1">{dictionary.pricing.names.pack1}</option>
                <option value="pack3">{dictionary.pricing.names.pack3}</option>
                <option value="pack6">{dictionary.pricing.names.pack6}</option>
              </select>
              <Input name="note" required minLength={3} maxLength={180} placeholder={dictionary.admin.notePlaceholder} aria-label={dictionary.admin.note} className="h-10" />
              <Button type="submit" size="sm">
                {dictionary.admin.apply}
              </Button>
            </form>
          </article>
        ))}
      </div>
      <section className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.audit}</h2>
        {notes.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{dictionary.admin.empty}</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#F1F5F9]">
            {notes.map((note) => (
              <li key={note.id} className="py-3 text-sm">
                <p className="font-medium text-slate-900">
                  {displayName(note.user)} · {note.delta > 0 ? `+${note.delta}` : note.delta}
                </p>
                <p className="text-slate-600">{note.note}</p>
                <p className="text-xs text-slate-400">{formatWhen(note.createdAt, locale)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
