import { NextResponse } from "next/server";
import { createSession, hashPassword, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { recordEvent } from "@/lib/events";
import { readVercelGeo, rememberGeo } from "@/lib/geo";
import { absolute, localeFromForm, safePath } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const next = safePath(locale, String(form.get("next") ?? ""));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const prisma = getPrisma();
  if (!prisma) {
    return NextResponse.redirect(absolute(`/${locale}/signup?error=config`), 303);
  }
  if (!emailPattern.test(email) || password.length < 8) {
    return NextResponse.redirect(absolute(`/${locale}/signup?error=invalid&next=${encodeURIComponent(next)}`), 303);
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.redirect(absolute(`/${locale}/signup?error=exists&next=${encodeURIComponent(next)}`), 303);
  }
  const place = readVercelGeo((name) => request.headers.get(name));
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hashPassword(password),
      name: name || null,
      country: place.country,
      region: place.region,
      city: place.city,
    },
  });
  await rememberGeo(user.id, place);
  await recordEvent({ type: "signup", userId: user.id });
  await recordEvent({ type: "visit", userId: user.id });
  const session = await createSession(user.id);
  const response = NextResponse.redirect(absolute(next), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
