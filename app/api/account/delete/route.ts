import { NextResponse } from "next/server";
import { ACCOUNT_DELETE_LIMIT, consumeRate } from "@/lib/account-access";
import { deleteAccount, deleteAccountIssue, passwordMatches } from "@/lib/account-lifecycle";
import { currentUser, expiredSessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { readForm } from "@/lib/forms";
import { assignedPasswordRedirect } from "@/lib/password-change";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return NextResponse.redirect(absolute("/en/dashboard/settings?error=delete"), 303);
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/dashboard/settings`), 303);
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  const back = (code: string) => NextResponse.redirect(absolute(`/${locale}/dashboard/settings?error=${code}`), 303);
  const allowed = await consumeRate(`account-delete:user:${user.id}`, ACCOUNT_DELETE_LIMIT);
  if (!allowed) return back("rate");
  const issue = deleteAccountIssue({
    confirm: String(form.get("confirm") ?? ""),
    email: user.email,
    passwordOk: passwordMatches(String(form.get("password") ?? ""), user.passwordHash),
  });
  if (issue) return back(issue);
  const result = await deleteAccount(user.id);
  if (!result.ok) return back(result.reason === "last" ? "last" : "delete");
  const response = NextResponse.redirect(absolute(`/${locale}?deleted=1`), 303);
  response.cookies.set(SESSION_COOKIE, "", expiredSessionCookieOptions());
  return response;
}
