import { Button } from "@/components/ui/button";
import { signInToBuyPath } from "@/lib/checkout";
import type { Locale } from "@/lib/locales";

export function PurchaseAction({
  locale,
  planId,
  tone,
  paymentsOpen,
  signedIn,
  buyLabel,
  signInLabel,
  soonLabel,
  soonBody,
  className,
  locked = false,
}: {
  locale: Locale;
  planId: string;
  tone: "default" | "inverse";
  paymentsOpen: boolean;
  signedIn: boolean;
  buyLabel: string;
  signInLabel: string;
  soonLabel: string;
  soonBody: string;
  className?: string;
  locked?: boolean;
}) {
  const buttonClass = tone === "inverse" ? "w-full bg-white text-[#1E3A8A] hover:bg-[#F8FAFF]" : "w-full";
  if (locked) {
    return (
      <Button type="button" disabled className={`${buttonClass} ${className ?? ""}`}>
        {soonLabel}
      </Button>
    );
  }
  if (!paymentsOpen) {
    return (
      <div
        className={
          tone === "inverse"
            ? `rounded-2xl bg-white/15 px-4 py-3 text-center text-white ${className ?? ""}`
            : `rounded-2xl border border-[#BFDBFE] bg-[#F8FAFF] px-4 py-3 text-center text-[#1D4ED8] ${className ?? ""}`
        }
      >
        <p className="text-sm font-medium">{soonLabel}</p>
        <p className={tone === "inverse" ? "mt-1 text-xs text-white/80" : "mt-1 text-xs text-[#1E3A8A]/80"}>{soonBody}</p>
      </div>
    );
  }
  if (!signedIn) {
    return (
      <Button asChild className={`${buttonClass} ${className ?? ""}`}>
        <a href={signInToBuyPath(locale, planId)}>{signInLabel}</a>
      </Button>
    );
  }
  return (
    <form action="/api/checkout" method="post" className={className}>
      <input type="hidden" name="planId" value={planId} />
      <input type="hidden" name="locale" value={locale} />
      <Button type="submit" className={buttonClass}>
        {buyLabel}
      </Button>
    </form>
  );
}
