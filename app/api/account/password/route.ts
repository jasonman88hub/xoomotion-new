import { NextResponse } from "next/server";
import { currentUser, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { consumeRate, PASSWORD_CHANGE_LIMIT } from "@/lib/account-access";
import { applyPasswordChange, prismaPasswordStore } from "@/lib/password-change";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return NextResponse.redirect(absolute("/en/account/password?error=config"), 303);
  const locale = localeFromForm(form.get("locale"));
  const back = absolute(`/${locale}/account/password`);
  const user = await currentUser();
  if (!user) {
    return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/account/password`), 303);
  }
  const store = prismaPasswordStore();
  if (!store) return NextResponse.redirect(new URL("?error=config", back), 303);
  const allowed = await consumeRate(`password-change:user:${user.id}`, PASSWORD_CHANGE_LIMIT);
  if (!allowed) return NextResponse.redirect(new URL("?error=rate", back), 303);
  const result = await applyPasswordChange(
    {
      userId: user.id,
      passwordHash: user.passwordHash,
      current: String(form.get("current") ?? ""),
      next: String(form.get("next") ?? ""),
      confirm: String(form.get("confirm") ?? ""),
    },
    store,
  );
  if (!result.ok) return NextResponse.redirect(new URL(`?error=${result.issue}`, back), 303);
  const response = NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(result.expiresAt));
  return response;
}
