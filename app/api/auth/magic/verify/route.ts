import { NextResponse } from "next/server";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { readForm } from "@/lib/forms";
import { absolute, safePath } from "@/lib/redirects";
import { isLocale, type Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { hashToken } from "@/lib/tokens";

function localeOf(raw: string | null): Locale {
  return raw && isLocale(raw) ? raw : "en";
}

/** A GET must not consume the sign-in token. Mail scanners open links. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = localeOf(url.searchParams.get("locale"));
  const token = url.searchParams.get("token") ?? "";
  const next = safePath(locale, url.searchParams.get("next"));
  if (!token) return NextResponse.redirect(absolute(`/${locale}/login?error=magic`), 303);
  return NextResponse.redirect(
    absolute(`/${locale}/magic?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`),
    303,
  );
}

export async function POST(request: Request) {
  const form = await readForm(request);
  const locale = localeOf(form ? String(form.get("locale") ?? "en") : "en");
  const token = form ? String(form.get("token") ?? "") : "";
  const next = safePath(locale, form ? String(form.get("next") ?? "") : "");
  const fail = NextResponse.redirect(absolute(`/${locale}/login?error=magic`), 303);
  const prisma = getPrisma();
  if (!prisma || !token) return fail;
  const link = await prisma.magicLink.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!link || link.usedAt || link.expiresAt.getTime() < Date.now()) return fail;
  const consumed = await prisma.magicLink.updateMany({
    where: { id: link.id, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (consumed.count !== 1) return fail;
  const user = await prisma.user.findUnique({ where: { email: link.email } });
  if (!user) return fail;
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  if (user.disabled) {
    return NextResponse.redirect(absolute(`/${locale}/login?error=disabled&next=${encodeURIComponent(next)}`), 303);
  }
  const session = await createSession(user.id);
  const response = NextResponse.redirect(absolute(next), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
