import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, formatWhen, requireAdmin } from "@/lib/office";
import { formatMoney, getPlan } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";

export default function AdminOrdersPage({ params }: { params: Promise<{ locale: string }> }) {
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
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const orders = await getPrisma()!.order.findMany({
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return (
    <AppShell locale={locale} path="/admin/orders" section="admin" name={displayName(gate.user)} email={gate.user.email} isAdmin>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.admin.ordersTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{dictionary.admin.ordersIntro}</p>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{dictionary.office.date}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.customer}</th>
              <th className="px-4 py-3 font-medium">{dictionary.office.pack}</th>
              <th className="px-4 py-3 font-medium">{dictionary.office.amount}</th>
              <th className="px-4 py-3 font-medium">{dictionary.admin.status}</th>
              <th className="px-4 py-3 font-medium">{dictionary.office.receipt}</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-slate-500">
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
                      <p className="font-medium text-slate-900">{order.user ? displayName(order.user) : order.email}</p>
                      <p className="text-xs text-slate-500">{order.email}</p>
                    </td>
                    <td className="px-4 py-3">{plan ? dictionary.pricing.names[plan.id] : order.planId}</td>
                    <td className="px-4 py-3">{formatMoney(order.amount)}</td>
                    <td className="px-4 py-3">{order.status === "paid" ? dictionary.office.paid : dictionary.office.pending}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{order.id.slice(0, 10)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
