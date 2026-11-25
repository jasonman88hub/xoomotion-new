import { connection } from "next/server";
import { PurchaseAction } from "@/components/marketing/purchase-action";
import { currentUser } from "@/lib/auth";
import { isShowcaseMode, isStripeConfigured } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";

export async function BuyControl({
  locale,
  planId,
  tone,
  className,
}: {
  locale: Locale;
  planId: string;
  tone: "default" | "inverse";
  className?: string;
}) {
  await connection();
  const dictionary = getDictionary(locale);
  const showcase = isShowcaseMode();
  const user = showcase ? null : await currentUser();
  return (
    <PurchaseAction
      locale={locale}
      planId={planId}
      tone={tone}
      paymentsOpen={isStripeConfigured() && !showcase}
      signedIn={Boolean(user)}
      locked={showcase}
      buyLabel={dictionary.pricing.cta}
      signInLabel={dictionary.checkout.signInToBuy}
      soonLabel={showcase ? dictionary.common.comingSoon : dictionary.checkout.paymentsSoon}
      soonBody={dictionary.checkout.paymentsSoonBody}
      className={className}
    />
  );
}
