import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { orderQueryString, orderStatusLabel, orderWhere, pageWindow, parseOrderFilters, parsePage, type OrderQuery } from "@/lib/orders";
import { displayName, formatWhen, requireAdmin } from "@/lib/office";
import { isSuperAdmin } from "@/lib/roles";
import { formatMoney, getPlan, pricing } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";

export default function AdminOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<OrderQuery>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Orders params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Orders({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<OrderQuery>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const filters = parseOrderFilters(query);
  const where = orderWhere(filters);
  const prisma = getPrisma()!;
  const total = await prisma.order.count({ where });
  const window = pageWindow(parsePage(query.page), total);
  const orders = await prisma.order.findMany({
    where,
    include: { user: true },
    orderBy: { createdAt: "desc" },
    skip: window.skip,
    take: window.take,
  });
  const exportHref = `/api/admin/orders/export${orderQueryString(query)}`;
  return (
    <AppShell locale={locale} path="/admin/orders" section="admin" name={displayName(gate.user)} email={gate.user.email} isAdmin superadmin={isSuperAdmin(gate.user)}>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.admin.ordersTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{dictionary.admin.ordersIntro}</p>
      <form method="get" className="mt-6 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 md:grid-cols-6">
        <Input
          name="q"
          defaultValue={query.q ?? ""}
          placeholder={dictionary.admin.searchOrders}
          aria-label={dictionary.admin.searchOrders}
          className="h-10 md:col-span-2"
        />
        <select name="status" defaultValue={query.status ?? ""} aria-label={dictionary.admin.status} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{dictionary.admin.statusAll}</option>
          <option value="paid">{dictionary.office.paid}</option>
          <option value="pending">{dictionary.office.pending}</option>
          <option value="refunded">{dictionary.office.refunded}</option>
          <option value="partially_refunded">{dictionary.office.partialRefund}</option>
          <option value="disputed">{dictionary.office.disputed}</option>
          <option value="failed">{dictionary.office.paymentFailed}</option>
          <option value="expired">{dictionary.office.expired}</option>
        </select>
        <select name="pack" defaultValue={query.pack ?? ""} aria-label={dictionary.office.pack} className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{dictionary.admin.packAll}</option>
          {pricing.plans.map((plan) => (
            <option key={plan.id} value={plan.id}>
              {dictionary.pricing.names[plan.id]}
            </option>
          ))}
        </select>
        <Input name="from" type="date" defaultValue={query.from ?? ""} aria-label={dictionary.admin.from} className="h-10" />
        <Input name="to" type="date" defaultValue={query.to ?? ""} aria-label={dictionary.admin.to} className="h-10" />
        <div className="flex flex-wrap items-center gap-3 md:col-span-6">
          <Button type="submit" size="sm">
            {dictionary.admin.filter}
          </Button>
          <a href={`/${locale}/admin/orders`} className="text-sm font-medium text-[#2563EB]">
            {dictionary.admin.clear}
          </a>
          <a href={exportHref} className="text-sm font-medium text-[#2563EB]">
            {dictionary.admin.exportCsv}
          </a>
          <p className="text-sm text-slate-500">{dictionary.admin.results.replace("{count}", String(total))}</p>
        </div>
      </form>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{dictionary.office.date}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.customer}</th>
              <th className="px-4 py-3 font-medium">{dictionary.office.pack}</th>
              <th className="px-4 py-3 font-medium">{dictionary.office.amount}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.status}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.stripeSession}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.stripePayment}</th>
              <th className="px-4 py-3 font-medium">{dictionary.office.receipt}</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-slate-500">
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
                      {order.user ? (
                        <a className="font-medium text-slate-900 hover:text-[#1D4ED8]" href={`/${locale}/admin/users/${order.user.id}`}>
                          {displayName(order.user)}
                        </a>
                      ) : (
                        <p className="font-medium text-slate-900">{order.email}</p>
                      )}
                      <p className="text-xs text-slate-500">{order.email}</p>
                    </td>
                    <td className="px-4 py-3">{plan ? dictionary.pricing.names[plan.id] : order.planId}</td>
                    <td className="px-4 py-3">{formatMoney(order.amount)}</td>
                    <td className="px-4 py-3">
                      {orderStatusLabel(order.status, dictionary.office)}
                      {order.refundShortfall > 0 ? (
                        <p className="text-xs text-amber-700">
                          {dictionary.admin.refundShortfall.replace("{count}", String(order.refundShortfall))}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs break-all text-slate-500">{order.stripeCheckoutSessionId ?? "—"}</td>
                    <td className="px-4 py-3 font-mono text-xs break-all text-slate-500">{order.stripePaymentIntentId ?? "—"}</td>
                    <td className="px-4 py-3">
                      <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/orders/${order.id}`}>
                        {dictionary.admin.view}
                      </a>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {window.pages > 1 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-slate-500">
            {dictionary.admin.pageLabel.replace("{page}", String(window.page)).replace("{pages}", String(window.pages))}
          </p>
          <div className="flex gap-3">
            {window.page > 1 ? (
              <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/orders${orderQueryString(query, window.page - 1)}`}>
                {dictionary.admin.prev}
              </a>
            ) : null}
            {window.page < window.pages ? (
              <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/orders${orderQueryString(query, window.page + 1)}`}>
                {dictionary.admin.next}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
