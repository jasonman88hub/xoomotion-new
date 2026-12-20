import { NextResponse } from "next/server";
import { consumeRate, issueAuthToken, sendVerifyLink, VERIFY_RESEND_LIMIT, VERIFY_TTL_MS } from "@/lib/account-access";
import { notifyAdmins } from "@/lib/alerts";
import { currentUser } from "@/lib/auth";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await readForm(request);
  const locale = localeFromForm(form?.get("locale") ?? "en");
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  const back = NextResponse.redirect(absolute(`/${locale}/dashboard?verify=1&sent=1`), 303);
  if (user.emailVerified) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const allowed = await consumeRate(`verify:user:${user.id}`, VERIFY_RESEND_LIMIT);
  if (!allowed) return back;
  const token = await issueAuthToken({ purpose: "verify", email: user.email, userId: user.id, ttlMs: VERIFY_TTL_MS });
  if (token) {
    const mailed = await sendVerifyLink({ to: user.email, token, locale });
    if (!mailed.sent) await notifyAdmins("XOOMOTION verification mail failed", "A verification email could not be delivered.");
  }
  return back;
}
