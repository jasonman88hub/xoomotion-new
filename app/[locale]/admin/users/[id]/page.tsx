import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { StatusPill } from "@/components/app/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatLocation } from "@/lib/geo";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { activityTimeline, type TimelineKind } from "@/lib/insights";
import { isLocale, type Locale } from "@/lib/locales";
import { orderStatusLabel } from "@/lib/orders";
import { displayName, formatJobLanguages, formatWhen, requireAdmin } from "@/lib/office";
import { longVideoCopy } from "@/lib/long-video-copy";
import { APP_ROLES, isAppRole, isSuperAdmin, roleLabel } from "@/lib/roles";
import { formatMoney, getPlan } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";
import { accountUsage, usageTotal } from "@/lib/usage";

export default function AdminUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string; error?: string; confirm?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <UserDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function UserDetail({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string; error?: string; confirm?: string }>;
}) {
  await connection();
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const prisma = getPrisma()!;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) notFound();
  const [orders, ledger, jobs, events, usageLedger, longAudits] = await Promise.all([
    prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    prisma.creditLedger.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.job.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } }),
    prisma.event.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, take: 80 }),
    prisma.creditLedger.findMany({ where: { userId: user.id }, select: { delta: true, reason: true } }),
    prisma.event.findMany({
      where: { userId: user.id, type: { in: ["long_video_grant", "long_video_revoke"] } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);
  const usage = accountUsage({ credits: user.credits, orders, jobs, ledger: usageLedger });
  const total = usageTotal(usage);
  const usedWidth = total === 0 ? 0 : Math.min(100, Math.round((usage.used / total) * 100));
  const location = formatLocation(
    {
      country: user.country,
      region: user.region,
      city: user.city,
      billingCountry: orders.find((order) => order.billingCountry)?.billingCountry,
    },
    dictionary.admin.locationUnknown,
  );
  const timeline = activityTimeline({
    signup: user.createdAt,
    events,
    jobs,
    orders,
  });
  const timelineLabel: Record<TimelineKind, string> = {
    signup: dictionary.admin.funnelSignup,
    login: dictionary.auth.loginTitle,
    draft: dictionary.admin.funnelDraft,
    purchase: dictionary.admin.funnelPurchase,
    render: dictionary.admin.funnelRender,
    download: dictionary.admin.funnelDownload,
    refund: dictionary.admin.markRefunded,
  };
  const self = gate.user.id === user.id;
  const superadmin = isSuperAdmin(gate.user);
  const superadminCount = superadmin ? await prisma.user.count({ where: { role: "superadmin" } }) : 0;
  const lastSelf = superadmin && self && user.role === "superadmin" && superadminCount <= 1;
  const roleChoices = lastSelf ? (["superadmin"] as const) : APP_ROLES;
  return (
    <>
      <a href={`/${locale}/admin/users`} className="text-sm font-medium text-[#2563EB]">
        {dictionary.admin.backUsers}
      </a>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{displayName(user)}</h1>
        <span
          className={
            user.disabled
              ? "rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700"
              : "rounded-full bg-[#EFF6FF] px-2.5 py-1 text-xs font-medium text-[#1D4ED8]"
          }
        >
          {user.disabled ? dictionary.admin.accountOff : dictionary.admin.accountOn}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-600">
        {user.email} · {location}
        {user.adminTag ? ` · ${user.adminTag}` : ""}
      </p>
      <section className="mt-3 rounded-xl border border-[#E2E8F0] bg-white p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <p className="text-sm text-slate-600">
            {dictionary.admin.colBought} <span className="font-semibold text-slate-900">{usage.bought}</span>
          </p>
          <p className="text-sm text-slate-600">
            {dictionary.admin.colUsed} <span className="font-semibold text-slate-900">{usage.used}</span>
          </p>
          <p className="text-sm text-slate-600">
            {dictionary.admin.colRemaining} <span className="font-semibold text-slate-900">{usage.remaining}</span>
          </p>
          <p className="text-sm text-slate-600">
            {dictionary.admin.colRendered} <span className="font-semibold text-slate-900">{usage.rendered}</span>
          </p>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EFF6FF]">
          <div className="h-full bg-[#2563EB]" style={{ width: `${usedWidth}%` }} />
        </div>
      </section>
      <form action="/api/admin/users/note" method="post" className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="userId" value={user.id} />
        <Input name="tag" defaultValue={user.adminTag ?? ""} placeholder={dictionary.admin.tagLabel} aria-label={dictionary.admin.tagLabel} className="h-9 max-w-[8rem]" />
        <Input name="note" defaultValue={user.adminNote ?? ""} placeholder={dictionary.admin.noteLabel} aria-label={dictionary.admin.noteLabel} className="h-9 max-w-md" />
        <Button type="submit" size="sm" variant="outline">
          {dictionary.admin.saveMeta}
        </Button>
      </form>
      {user.adminNote ? <p className="mt-2 text-sm text-slate-600">{user.adminNote}</p> : null}
      <p className="mt-2 text-sm text-slate-600">
        {dictionary.admin.credits}: <span className="font-semibold text-slate-900">{user.credits}</span>
        {" · "}
        {roleLabel(user.role, dictionary.admin)}
        {" · "}
        {formatWhen(user.createdAt, locale)}
      </p>
      {query.saved === "1" ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.admin.saved}</p> : null}
      {query.saved === "account" ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.admin.savedAccount}</p> : null}
      {query.error === "self" ? <p className="mt-4 text-sm text-rose-700">{dictionary.admin.cannotDisableSelf}</p> : null}
      {query.error === "confirm" ? <p className="mt-4 text-sm text-rose-700">{dictionary.admin.confirmRequired}</p> : null}

      <section className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.adjust}</h2>
        <form action="/api/admin/credits" method="post" className="mt-4 grid gap-2 sm:grid-cols-[88px_160px_1fr_auto] sm:items-center">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="userId" value={user.id} />
          <input type="hidden" name="next" value="user" />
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
      </section>

      <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="font-display text-2xl font-semibold text-slate-900">
          {user.disabled ? dictionary.admin.enable : dictionary.admin.disable}
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.admin.disableIntro}</p>
        {self && !user.disabled ? (
          <p className="mt-3 text-sm text-slate-500">{dictionary.admin.cannotDisableSelf}</p>
        ) : query.confirm === "account" || user.disabled ? (
          <form action="/api/admin/users/status" method="post" className="mt-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="userId" value={user.id} />
            <input type="hidden" name="disabled" value={user.disabled ? "0" : "1"} />
            <input type="hidden" name="confirm" value="yes" />
            <Button type="submit" variant={user.disabled ? "default" : "outline"}>
              {user.disabled ? dictionary.admin.enableConfirm : dictionary.admin.disableConfirm}
            </Button>
          </form>
        ) : (
          <a
            href={`/${locale}/admin/users/${user.id}?confirm=account`}
            className="mt-4 inline-flex h-9 items-center rounded-full border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-slate-800"
          >
            {dictionary.admin.disable}
          </a>
        )}
      </section>

      {superadmin ? (
        <LongVideoGrant locale={locale} userId={user.id} minutes={user.longVideoMinutes} saved={query.saved === "long"} invalid={query.error === "long"} audits={longAudits} />
      ) : null}

      {superadmin ? (
        <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.roleChangeTitle}</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.admin.roleChangeIntro}</p>
          {query.saved === "role" ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.admin.roleSaved}</p> : null}
          {query.error === "last" ? <p className="mt-4 text-sm text-rose-700">{dictionary.admin.roleLastSuperAdmin}</p> : null}
          {query.error === "role" ? <p className="mt-4 text-sm text-rose-700">{dictionary.admin.roleInvalid}</p> : null}
          {lastSelf ? <p className="mt-3 text-sm text-slate-500">{dictionary.admin.roleLastSuperAdmin}</p> : null}
          <form action="/api/admin/users/role" method="post" className="mt-4 flex flex-wrap items-center gap-2">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="userId" value={user.id} />
            <select
              name="role"
              defaultValue={isAppRole(user.role) ? user.role : "customer"}
              aria-label={dictionary.admin.role}
              disabled={lastSelf}
              className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm disabled:text-slate-500"
            >
              {roleChoices.map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role, dictionary.admin)}
                </option>
              ))}
            </select>
            {lastSelf ? null : (
              <Button type="submit" size="sm">
                {dictionary.admin.roleSave}
              </Button>
            )}
          </form>
        </section>
      ) : null}

      <section className="mt-6">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.userOrders}</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">{dictionary.office.date}</th>
                <th className="px-4 py-3 font-medium">{dictionary.office.pack}</th>
                <th className="px-4 py-3 font-medium">{dictionary.office.amount}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.status}</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-slate-500">
                    {dictionary.admin.empty}
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const plan = getPlan(order.planId);
                  return (
                    <tr key={order.id} className="border-b border-[#F1F5F9] last:border-0">
                      <td className="px-4 py-3">{formatWhen(order.paidAt ?? order.createdAt, locale)}</td>
                      <td className="px-4 py-3">
                        <a className="font-medium text-[#1D4ED8]" href={`/${locale}/admin/orders/${order.id}`}>
                          {plan ? dictionary.pricing.names[plan.id] : order.planId}
                        </a>
                      </td>
                      <td className="px-4 py-3">{formatMoney(order.amount)}</td>
                      <td className="px-4 py-3">{orderStatusLabel(order.status, dictionary.office)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.timeline}</h2>
        <ol className="mt-3 space-y-1 rounded-xl border border-[#E2E8F0] bg-white p-3 text-sm">
          {timeline.map((item, index) => {
            const title = jobs.find((job) => job.id === item.detail)?.title;
            return (
              <li key={`${item.type}-${item.at.toISOString()}-${index}`} className="flex flex-wrap gap-2">
                <span className="w-28 text-slate-500">{formatWhen(item.at, locale)}</span>
                <span className="font-medium text-slate-900">{timelineLabel[item.type]}</span>
                {title || item.detail ? <span className="text-slate-500">{title ?? item.detail}</span> : null}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mt-6">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.ledger}</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">{dictionary.office.date}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.delta}</th>
                <th className="px-4 py-3 font-medium">{dictionary.office.pack}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.refundReason}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.note}</th>
              </tr>
            </thead>
            <tbody>
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-slate-500">
                    {dictionary.admin.empty}
                  </td>
                </tr>
              ) : (
                ledger.map((row) => (
                  <tr key={row.id} className="border-b border-[#F1F5F9] last:border-0">
                    <td className="px-4 py-3">{formatWhen(row.createdAt, locale)}</td>
                    <td className="px-4 py-3 font-medium">{row.delta > 0 ? `+${row.delta}` : row.delta}</td>
                    <td className="px-4 py-3">{row.tier ?? "—"}</td>
                    <td className="px-4 py-3">{row.reason}</td>
                    <td className="px-4 py-3 text-slate-600">{row.note ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.userJobs}</h2>
        <div className="mt-3 grid gap-3">
          {jobs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">{dictionary.admin.empty}</p>
          ) : (
            jobs.map((job) => (
              <article key={job.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <div>
                  <a className="font-medium text-[#1D4ED8]" href={`/${locale}/admin/jobs/${job.id}`}>
                    {job.title}
                  </a>
                  <p className="text-xs text-slate-500">
                    {dictionary.office.language}: {formatJobLanguages(job.languages, dictionary.start.videoLanguageNames)} · {formatWhen(job.updatedAt, locale)}
                  </p>
                </div>
                <StatusPill status={job.status} label={dictionary.app.status[job.status] ?? job.status} />
              </article>
            ))
          )}
        </div>
      </section>
    </>
  );
}

function LongVideoGrant({
  locale,
  userId,
  minutes,
  saved,
  invalid,
  audits,
}: {
  locale: Locale;
  userId: string;
  minutes: number | null;
  saved: boolean;
  invalid: boolean;
  audits: { id: string; type: string; meta: string; createdAt: Date }[];
}) {
  const copy = longVideoCopy(locale);
  return (
    <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <h2 className="font-display text-2xl font-semibold text-slate-900">{copy.title}</h2>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{copy.intro}</p>
      <p className="mt-3 text-sm text-slate-700">{minutes ? copy.on.replace("{minutes}", String(minutes)) : copy.off}</p>
      {saved ? <p className="mt-3 text-sm text-[#1D4ED8]">{copy.saved}</p> : null}
      {invalid ? <p className="mt-3 text-sm text-rose-700">{copy.invalid}</p> : null}
      <form action="/api/admin/users/long-video" method="post" className="mt-4 flex flex-wrap items-center gap-2">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="userId" value={userId} />
        <Input
          name="minutes"
          type="number"
          min={1}
          max={15}
          step={1}
          defaultValue={minutes ?? 15}
          aria-label={copy.minutes}
          className="h-10 w-28"
        />
        <Button type="submit" name="action" value="grant" size="sm">
          {copy.save}
        </Button>
        <Button type="submit" name="action" value="revoke" size="sm" variant="outline">
          {copy.remove}
        </Button>
      </form>
      {audits.length > 0 ? (
        <ul className="mt-4 grid gap-1 text-sm text-slate-600">
          {audits.map((row) => (
            <li key={row.id}>
              {row.type === "long_video_revoke" ? copy.remove : copy.save}
              {" · "}
              {formatWhen(row.createdAt, locale)}
              {" · "}
              {auditChange(row.meta)}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function auditChange(meta: string) {
  try {
    const parsed = JSON.parse(meta) as { minutes?: number | null; previous?: number | null };
    const next = parsed.minutes == null ? "0" : String(parsed.minutes);
    const previous = parsed.previous == null ? "0" : String(parsed.previous);
    return `${previous} -> ${next}`;
  } catch {
    return "";
  }
}
