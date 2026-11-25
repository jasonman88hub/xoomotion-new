import type { Dictionary } from "@/lib/i18n/types";

export function VerifyBanner({
  locale,
  copy,
  sent,
}: {
  locale: string;
  copy: Dictionary["auth"];
  sent: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-sm text-slate-700">
      <p>{copy.verifyBanner}</p>
      {sent ? <p className="mt-1 text-[#1D4ED8]">{copy.verifySent}</p> : null}
      <form action="/api/auth/verify/resend" method="post" className="mt-2">
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="font-medium text-[#1D4ED8] underline">
          {copy.verifyResend}
        </button>
      </form>
    </div>
  );
}
