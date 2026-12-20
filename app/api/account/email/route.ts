import { NextResponse } from "next/server";
import {
  CHANGE_EMAIL_LIMIT,
  consumeRate,
  deliverAccountLink,
  issueAuthToken,
  VERIFY_TTL_MS,
} from "@/lib/account-access";
import { changeEmailIssue, passwordMatches } from "@/lib/account-lifecycle";
import { notifyAdmins } from "@/lib/alerts";
import { currentUser } from "@/lib/auth";
import { emailOrigin } from "@/lib/email-links";
import { readForm } from "@/lib/forms";
import { assignedPasswordRedirect } from "@/lib/password-change";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return NextResponse.redirect(absolute("/en/dashboard/settings?error=email"), 303);
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/dashboard/settings`), 303);
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  const back = (code: string) => NextResponse.redirect(absolute(`/${locale}/dashboard/settings?error=${code}`), 303);
  const allowed = await consumeRate(`email-change:user:${user.id}`, CHANGE_EMAIL_LIMIT);
  if (!allowed) return back("rate");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const issue = changeEmailIssue({
    email,
    currentEmail: user.email,
    passwordOk: passwordMatches(String(form.get("password") ?? ""), user.passwordHash),
  });
  if (issue) return back(issue);
  const prisma = getPrisma();
  if (!prisma) return back("config");
  const taken = await prisma.user.findFirst({
    where: { OR: [{ email }, { pendingEmail: email }] },
  });
  if (taken && taken.id !== user.id) {
    return NextResponse.redirect(absolute(`/${locale}/dashboard/settings?email=sent`), 303);
  }
  await prisma.user.update({ where: { id: user.id }, data: { pendingEmail: email } });
  const token = await issueAuthToken({ purpose: "change-email", email, userId: user.id, ttlMs: VERIFY_TTL_MS });
  if (token) {
    const link = `${emailOrigin()}/${locale}/account/email?token=${encodeURIComponent(token)}`;
    const mailed = await deliverAccountLink({
      to: email,
      subject: "Confirm your new XOOMOTION email",
      text: `Confirm this new email for XOOMOTION. The link expires in 24 hours.\n${link}`,
      link,
    });
    if (!mailed.sent) await notifyAdmins("XOOMOTION email-change mail failed", "An email-change message could not be delivered.");
  }
  return NextResponse.redirect(absolute(`/${locale}/dashboard/settings?email=sent`), 303);
}
