import { NextResponse } from "next/server";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { absolute, safePath } from "@/lib/redirects";
import { isLocale, type Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { hashToken } from "@/lib/tokens";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const rawLocale = url.searchParams.get("locale") ?? "en";
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "en";
  const next = safePath(locale, url.searchParams.get("next"));
  const prisma = getPrisma();
  if (!prisma || !token) return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  const link = await prisma.magicLink.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!link || link.usedAt || link.expiresAt.getTime() < Date.now()) {
    return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  }
  // Consume the link atomically so two parallel clicks cannot both get a session.
  const consumed = await prisma.magicLink.updateMany({
    where: { id: link.id, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (consumed.count !== 1) {
    return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  }
  const user = await prisma.user.upsert({
    where: { email: link.email },
    update: { emailVerified: true },
    create: { email: link.email, emailVerified: true },
  });
  if (user.disabled) {
    return NextResponse.redirect(absolute(`/${locale}/login?error=disabled&next=${encodeURIComponent(next)}`), 303);
  }
  const session = await createSession(user.id);
  const response = NextResponse.redirect(absolute(next), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
