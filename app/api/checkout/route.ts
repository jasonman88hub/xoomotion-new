import { connection, NextResponse } from "next/server";
import { canPurchaseOrRender } from "@/lib/account-access";
import { currentUser } from "@/lib/auth";
import { buyResumePath, startCheckout } from "@/lib/checkout";
import { safeJobReturn } from "@/lib/publish-flow";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPlan } from "@/lib/pricing";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  await connection();
  const form = await readForm(request);
  if (!form) return NextResponse.redirect(absolute("/en/checkout/cancel?error=session"), 303);
  const locale = localeFromForm(form.get("locale"));
  const plan = getPlan(String(form.get("planId") ?? ""));
  if (!plan) return NextResponse.redirect(absolute(`/${locale}#pricing`), 303);
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) {
    const next = buyResumePath(locale, plan.id);
    return NextResponse.redirect(absolute(`/${locale}/login?next=${encodeURIComponent(next)}`), 303);
  }
  if (user.mustChangePassword) {
    return NextResponse.redirect(absolute(`/${locale}/account/password`), 303);
  }
  if (!canPurchaseOrRender(user)) {
    return NextResponse.redirect(absolute(`/${locale}/dashboard?verify=1`), 303);
  }
  const result = await startCheckout({
    userId: user.id,
    email: user.email,
    planId: plan.id,
    locale,
    customerId: user.stripeCustomerId,
    returnTo: safeJobReturn(locale, String(form.get("returnTo") ?? "")),
  });
  if (!result.ok) {
    return NextResponse.redirect(absolute(`/${locale}/checkout/cancel?error=${result.error}`), 303);
  }
  return NextResponse.redirect(result.url, 303);
}
