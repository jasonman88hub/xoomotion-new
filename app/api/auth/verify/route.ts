import { NextResponse } from "next/server";
import { claimAuthToken } from "@/lib/account-access";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { readForm } from "@/lib/forms";
import { absolute } from "@/lib/redirects";
import { isLocale, type Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";

function localeOf(raw: string | null): Locale {
  return raw && isLocale(raw) ? raw : "en";
}

/** Old mail still points here. Opening the link must not consume the token. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = localeOf(url.searchParams.get("locale"));
  const token = url.searchParams.get("token") ?? "";
  const next = token ? `/${locale}/verify?token=${encodeURIComponent(token)}` : `/${locale}/login?error=verify`;
  return NextResponse.redirect(absolute(next), 303);
}

export async function POST(request: Request) {
  const form = await readForm(request);
  const locale = localeOf(form ? String(form.get("locale") ?? "en") : "en");
  const token = form ? String(form.get("token") ?? "") : "";
  const invalid = NextResponse.redirect(absolute(`/${locale}/verify?error=invalid`), 303);
  if (!form || !token) return invalid;
  const claimed = await claimAuthToken("verify", token);
  const prisma = getPrisma();
  if (!claimed || !prisma) return invalid;
  const user = await prisma.user.findUnique({ where: { email: claimed.email } });
  if (!user) return invalid;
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
