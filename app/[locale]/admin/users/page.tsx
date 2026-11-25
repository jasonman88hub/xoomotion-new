import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { pageWindow, parsePage, userWhere } from "@/lib/orders";
import { displayName, formatWhen, requireAdmin } from "@/lib/office";
import { isSuperAdmin, roleLabel } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";

export default function AdminUsersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string; q?: string; page?: string }>;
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
  searchParams: Promise<{ saved?: string; q?: string; page?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const prisma = getPrisma()!;
  const where = userWhere(query.q);
  const total = await prisma.user.count({ where });
  const window = pageWindow(parsePage(query.page), total);
  const [users, notes] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: window.skip,
      take: window.take,
    }),
    prisma.creditLedger.findMany({
      where: { reason: "admin_adjust" },
      include: { user: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const q = query.q?.trim() ?? "";
  return (
    <AppShell
      locale={locale}
      path="/admin/users"
      section="admin"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin
      superadmin={isSuperAdmin(gate.user)}
    >
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.admin.usersTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.admin.usersIntro}</p>
      {query.saved ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.admin.saved}</p> : null}
      <form method="get" className="mt-6 flex flex-wrap items-center gap-2">
        <Input
          name="q"
          defaultValue={q}
          placeholder={dictionary.admin.searchUsers}
          aria-label={dictionary.admin.searchUsers}
          className="h-10 max-w-sm"
        />
        <Button type="submit" size="sm">
          {dictionary.admin.search}
        </Button>
        {q ? (
          <a href={`/${locale}/admin/users`} className="text-sm font-medium text-[#2563EB]">
            {dictionary.admin.clear}
          </a>
        ) : null}
      </form>
      <div className="mt-6 grid gap-3">
        {users.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">{dictionary.admin.empty}</p>
        ) : (
          users.map((user) => (
            <article key={user.id} className="grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <a href={`/${locale}/admin/users/${user.id}`} className="font-medium text-slate-900 hover:text-[#1D4ED8]">
                    {displayName(user)}
                  </a>
                  <span
                    className={
                      user.disabled
                        ? "rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700"
                        : "rounded-full bg-[#EFF6FF] px-2 py-0.5 text-xs font-medium text-[#1D4ED8]"
                    }
                  >
                    {user.disabled ? dictionary.admin.accountOff : dictionary.admin.accountOn}
                  </span>
                </div>
                <p className="text-sm text-slate-500">{user.email}</p>
                <p className="mt-2 text-sm text-slate-600">
                  {dictionary.admin.credits}: <span className="font-semibold text-slate-900">{user.credits}</span>
                  {" · "}
                  {roleLabel(user.role, dictionary.admin)}
                  {" · "}
                  {formatWhen(user.createdAt, locale)}
                </p>
                <a href={`/${locale}/admin/users/${user.id}`} className="mt-2 inline-block text-sm font-medium text-[#2563EB]">
                  {dictionary.admin.view}
                </a>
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
          ))
        )}
      </div>
      <Pager locale={locale} base="/admin/users" q={q} window={window} dictionary={dictionary} />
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

function Pager({
  locale,
  base,
  q,
  window,
  dictionary,
}: {
  locale: Locale;
  base: string;
  q: string;
  window: { page: number; pages: number };
  dictionary: ReturnType<typeof getDictionary>;
}) {
  if (window.pages < 2) return null;
  const href = (page: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return `/${locale}${base}${query ? `?${query}` : ""}`;
  };
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-slate-500">{dictionary.admin.pageLabel.replace("{page}", String(window.page)).replace("{pages}", String(window.pages))}</p>
      <div className="flex gap-3">
        {window.page > 1 ? (
          <a className="font-medium text-[#2563EB]" href={href(window.page - 1)}>
            {dictionary.admin.prev}
          </a>
        ) : null}
        {window.page < window.pages ? (
          <a className="font-medium text-[#2563EB]" href={href(window.page + 1)}>
            {dictionary.admin.next}
          </a>
        ) : null}
      </div>
    </div>
  );
}
