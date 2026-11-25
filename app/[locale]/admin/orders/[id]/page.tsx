import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { orderStatusLabel } from "@/lib/orders";
import { displayName, formatWhen, requireAdmin } from "@/lib/office";
import { isSuperAdmin } from "@/lib/roles";
import { formatMoney, getPlan } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";

export default function AdminOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ confirm?: string; refunded?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <OrderDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderDetail({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ confirm?: string; refunded?: string; error?: string }>;
}) {
  await connection();
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const order = await getPrisma()!.order.findUnique({ where: { id }, include: { user: true } });
  if (!order) notFound();
  const plan = getPlan(order.planId);
  const statusLabel = orderStatusLabel(order.status, dictionary.office);
  const clawed = Math.max(0, order.videosGranted - order.refundShortfall);
  const error =
    query.error === "stripe"
      ? dictionary.admin.refundFailed
      : query.error === "nopayment"
        ? dictionary.admin.refundNoPayment
        : query.error === "status"
          ? dictionary.admin.refundNotPaid
          : query.error === "reason"
            ? dictionary.admin.confirmRequired
            : null;
  return (
    <AppShell
      locale={locale}
      path={`/admin/orders/${order.id}`}
      section="admin"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin
      superadmin={isSuperAdmin(gate.user)}
    >
      <a href={`/${locale}/admin/orders`} className="text-sm font-medium text-[#2563EB]">
        {dictionary.admin.backOrders}
      </a>
      <h1 className="mt-3 font-display text-4xl font-semibold text-slate-900">{dictionary.admin.orderTitle}</h1>
      <p className="mt-2 font-mono text-xs break-all text-slate-500">{order.id}</p>
      {query.refunded ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.admin.refundedOk}</p> : null}
      {error ? <p className="mt-4 text-sm text-rose-700">{error}</p> : null}
      {order.status === "disputed" ? (
        <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {dictionary.admin.disputeFlag}
        </p>
      ) : null}
      {order.status === "refunded" && order.refundShortfall > 0 ? (
        <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {dictionary.admin.refundShortfall.replace("{count}", String(order.refundShortfall))}
        </p>
      ) : null}
      {order.status === "refunded" ? (
        <p className="mt-3 text-sm text-slate-600">{dictionary.admin.refundClawed.replace("{count}", String(clawed))}</p>
      ) : null}

      <dl className="mt-6 grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:grid-cols-2">
        <Field label={dictionary.admin.customer}>
          {order.user ? (
            <a className="font-medium text-[#1D4ED8]" href={`/${locale}/admin/users/${order.user.id}`}>
              {displayName(order.user)}
            </a>
          ) : (
            order.email
          )}
          <p className="text-xs text-slate-500">{order.email}</p>
        </Field>
        <Field label={dictionary.office.pack}>{plan ? dictionary.pricing.names[plan.id] : order.planId}</Field>
        <Field label={dictionary.office.amount}>{formatMoney(order.amount)}</Field>
        <Field label={dictionary.admin.status}>{statusLabel}</Field>
        <Field label={dictionary.office.date}>{formatWhen(order.paidAt ?? order.createdAt, locale)}</Field>
        <Field label={dictionary.admin.granted}>{String(order.videosGranted)}</Field>
        <Field label={dictionary.admin.stripeSession}>{order.stripeCheckoutSessionId ?? "—"}</Field>
        <Field label={dictionary.admin.stripePayment}>{order.stripePaymentIntentId ?? "—"}</Field>
        <Field label={dictionary.admin.stripeRefund}>{order.stripeRefundId ?? "—"}</Field>
        <Field label={dictionary.admin.refundReason}>{order.refundReason ?? "—"}</Field>
      </dl>

      {order.status === "paid" ? (
        <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.admin.refundTitle}</h2>
          {!order.stripePaymentIntentId ? (
            <p className="mt-3 text-sm text-slate-600">{dictionary.admin.refundNoPayment}</p>
          ) : query.confirm === "refund" ? (
            <>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.admin.refundBody}</p>
              <form action="/api/admin/orders/refund" method="post" className="mt-4 grid max-w-xl gap-3">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="confirm" value="yes" />
                <label className="text-sm font-medium text-slate-700" htmlFor="refund-reason">
                  {dictionary.admin.refundReason}
                </label>
                <Textarea
                  id="refund-reason"
                  name="reason"
                  required
                  minLength={3}
                  maxLength={500}
                  placeholder={dictionary.admin.refundReasonPlaceholder}
                />
                <div className="flex flex-wrap gap-3">
                  <Button type="submit">{dictionary.admin.refundConfirm}</Button>
                  <a href={`/${locale}/admin/orders/${order.id}`} className="inline-flex h-11 items-center text-sm font-medium text-[#2563EB]">
                    {dictionary.admin.cancel}
                  </a>
                </div>
              </form>
            </>
          ) : (
            <a
              href={`/${locale}/admin/orders/${order.id}?confirm=refund`}
              className="mt-4 inline-flex h-11 items-center rounded-full bg-[#2563EB] px-5 text-sm font-medium text-white"
            >
              {dictionary.admin.refundAction}
            </a>
          )}
        </section>
      ) : null}
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm break-all text-slate-900">{children}</dd>
    </div>
  );
}
