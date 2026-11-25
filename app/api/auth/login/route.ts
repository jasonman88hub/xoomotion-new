import { NextResponse } from "next/server";
import { createSession, SESSION_COOKIE, sessionCookieOptions, verifyPassword } from "@/lib/auth";
import { recordEvent } from "@/lib/events";
import { readVercelGeo, rememberGeo } from "@/lib/geo";
import { absolute, localeFromForm, safePath } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const next = safePath(locale, String(form.get("next") ?? ""));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const prisma = getPrisma();
  const fail = NextResponse.redirect(
    absolute(`/${locale}/login?error=1&next=${encodeURIComponent(next)}`),
    303,
  );
  if (!prisma) return fail;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.passwordHash || !verifyPassword(password, user.passwordHash)) return fail;
  if (user.disabled) {
    return NextResponse.redirect(
      absolute(`/${locale}/login?error=disabled&next=${encodeURIComponent(next)}`),
      303,
    );
  }
  await rememberGeo(user.id, readVercelGeo((name) => request.headers.get(name)));
  await recordEvent({ type: "login", userId: user.id });
  await recordEvent({ type: "visit", userId: user.id });
  const session = await createSession(user.id);
  const destination = user.mustChangePassword ? `/${locale}/account/password` : next;
  const response = NextResponse.redirect(absolute(destination), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
