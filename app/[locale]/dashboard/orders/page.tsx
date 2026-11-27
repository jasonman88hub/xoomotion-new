import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { orderStatusLabel } from "@/lib/orders";
import { displayName, formatWhen, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { formatMoney, getPlan } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";

export default function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Orders params={params} />
    </Suspense>
  );
}

async function Orders({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard/orders`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const orders = await getPrisma()!.order.findMany({
    where: { userId: gate.user.id },
    orderBy: { createdAt: "desc" },
  });
  return (
    <AppShell
      locale={locale}
      path="/dashboard/orders"
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={isAdmin(gate.user)}
    >
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.office.ordersTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{dictionary.office.ordersIntro}</p>
      {orders.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">
          {dictionary.office.emptyOrders}
        </p>
      ) : (
        <>
        <ul className="mt-4 grid gap-3 md:hidden">
          {orders.map((order) => {
            const plan = getPlan(order.planId);
            const planName = plan ? dictionary.pricing.names[plan.id] : order.planId;
            return (
              <li key={order.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <p className="text-base font-semibold text-slate-900">{planName}</p>
                <p className="mt-1 text-sm text-slate-600">{formatWhen(order.paidAt ?? order.createdAt, locale)}</p>
                <p className="mt-2 text-sm font-medium text-slate-900">{formatMoney(order.amount)}</p>
                <p className="mt-1 text-sm text-slate-600">{orderStatusLabel(order.status, dictionary.office)}</p>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 hidden overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white md:block">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">{dictionary.office.date}</th>
                <th className="px-4 py-3 font-medium">{dictionary.office.pack}</th>
                <th className="px-4 py-3 font-medium">{dictionary.office.amount}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.status}</th>
                <th className="px-4 py-3 font-medium">{dictionary.office.receipt}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const plan = getPlan(order.planId);
                const planName = plan ? dictionary.pricing.names[plan.id] : order.planId;
                return (
                  <tr key={order.id} className="border-b border-[#F1F5F9] last:border-0">
                    <td className="px-4 py-3 text-slate-700">{formatWhen(order.paidAt ?? order.createdAt, locale)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{planName}</td>
                    <td className="px-4 py-3">{formatMoney(order.amount)}</td>
                    <td className="px-4 py-3">{orderStatusLabel(order.status, dictionary.office)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{order.id.slice(0, 10)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </AppShell>
  );
}
