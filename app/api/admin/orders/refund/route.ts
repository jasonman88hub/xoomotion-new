import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { settleOrderRefund } from "@/lib/refunds";
import { getStripe } from "@/lib/stripe";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const orderId = String(form.get("orderId") ?? "");
  const back = absolute(`/${locale}/admin/orders/${orderId}`);
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/admin/orders`), 303);
  if (!isAdmin(user)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const reason = String(form.get("reason") ?? "").trim().slice(0, 500);
  const confirmed = String(form.get("confirm") ?? "") === "yes";
  if (!orderId || !confirmed || reason.length < 3) {
    return NextResponse.redirect(new URL("?error=reason", back), 303);
  }
  const prisma = getPrisma();
  if (!prisma) return NextResponse.redirect(new URL("?error=config", back), 303);
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return NextResponse.redirect(absolute(`/${locale}/admin/orders`), 303);
  if (order.status === "refunded") return NextResponse.redirect(new URL("?refunded=1", back), 303);
  if (order.status !== "paid" && order.status !== "partially_refunded") {
    return NextResponse.redirect(new URL("?error=status", back), 303);
  }
  if (!order.stripePaymentIntentId) return NextResponse.redirect(new URL("?error=nopayment", back), 303);
  const stripe = getStripe();
  if (!stripe) return NextResponse.redirect(new URL("?error=stripe", back), 303);

  let stripeRefundId: string | null = null;
  try {
    const refund = await stripe.refunds.create(
      {
        payment_intent: order.stripePaymentIntentId,
        reason: "requested_by_customer",
        metadata: { orderId: order.id, note: reason.slice(0, 400) },
      },
      { idempotencyKey: `order_refund_${order.id}` },
    );
    stripeRefundId = refund.id;
  } catch (error) {
    const code = stripeErrorCode(error);
    if (code !== "charge_already_refunded") {
      return NextResponse.redirect(new URL("?error=stripe", back), 303);
    }
  }

  await settleOrderRefund(prisma, {
    orderId: order.id,
    stripeRefundId,
    reason,
    actorId: user.id,
  });
  return NextResponse.redirect(new URL("?refunded=1", back), 303);
}

function stripeErrorCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return undefined;
  const code = error.code;
  return typeof code === "string" ? code : undefined;
}
