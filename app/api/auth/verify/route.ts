import { NextResponse } from "next/server";
import { claimAuthToken } from "@/lib/account-access";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { absolute } from "@/lib/redirects";
import { isLocale, type Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawLocale = url.searchParams.get("locale") ?? "en";
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "en";
  const token = url.searchParams.get("token") ?? "";
  const claimed = await claimAuthToken("verify", token);
  const prisma = getPrisma();
  if (!claimed || !prisma) return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  const user = await prisma.user.findUnique({ where: { email: claimed.email } });
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  const next = `/${locale}/dashboard`;
  if (user.disabled) {
    return NextResponse.redirect(absolute(`/${locale}/login?error=disabled&next=${encodeURIComponent(next)}`), 303);
  }
  const session = await createSession(user.id);
  const destination = user.mustChangePassword ? `/${locale}/account/password` : next;
  const response = NextResponse.redirect(absolute(destination), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
