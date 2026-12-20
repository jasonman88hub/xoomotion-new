import { NextResponse } from "next/server";
import { clientIp } from "@/lib/account-access";
import { createSession, SESSION_COOKIE, sessionCookieOptions, verifyPassword } from "@/lib/auth";
import { recordEvent } from "@/lib/events";
import { readVercelGeo, rememberGeo } from "@/lib/geo";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { emailLocale } from "@/lib/email-links";
import { activeRateStore, assessLogin, loginIsLimited } from "@/lib/rate-limit";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm, safePath } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return NextResponse.redirect(absolute("/en/login?error=1"), 303);
  const locale = localeFromForm(form.get("locale"));
  const next = safePath(locale, String(form.get("next") ?? ""));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const prisma = getPrisma();
  const fail = NextResponse.redirect(
    absolute(`/${locale}/login?error=1&next=${encodeURIComponent(next)}`, request),
    303,
  );
  if (!prisma) return fail;
  const store = activeRateStore();
  const ip = clientIp((name) => request.headers.get(name));
  if (store && (await loginIsLimited(store, email, ip))) return loginRateResponse(locale);
  const user = await prisma.user.findUnique({ where: { email } });
  const matched = Boolean(user?.passwordHash && verifyPassword(password, user.passwordHash));
  if (matched && user?.disabled) {
    return NextResponse.redirect(
      absolute(`/${locale}/login?error=disabled&next=${encodeURIComponent(next)}`, request),
      303,
    );
  }
  if (store) {
    const decision = await assessLogin(store, email, ip, matched);
    if (decision === "limited") return loginRateResponse(locale);
    if (decision !== "ok") return fail;
  } else if (!matched) {
    return fail;
  }
  if (!user) return fail;
  await rememberGeo(user.id, readVercelGeo((name) => request.headers.get(name)));
  await recordEvent({ type: "login", userId: user.id });
  await recordEvent({ type: "visit", userId: user.id });
  const session = await createSession(user.id);
  const destination = user.mustChangePassword ? `/${locale}/account/password` : next;
  const response = NextResponse.redirect(absolute(destination, request), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}

export function loginRateResponse(locale: string) {
  const safe = emailLocale(locale);
  const copy = getDictionary(safe).auth;
  const message = escapeHtml(copy.rateLimited);
  const home = escapeHtml(copy.loginCta);
  const html = `<!doctype html><html lang="${safe}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${message}</title><body style="font-family:Arial,sans-serif;margin:48px auto;max-width:32rem;color:#0f172a;padding:0 24px"><p>${message}</p><p><a href="/${safe}/login">${home}</a></p></body></html>`;
  return new Response(html, {
    status: 429,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "retry-after": "900",
    },
  });
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
