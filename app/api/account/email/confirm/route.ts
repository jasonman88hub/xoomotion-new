import { NextResponse } from "next/server";
import { claimAuthToken, peekAuthToken } from "@/lib/account-access";
import { applyEmailChange } from "@/lib/account-lifecycle";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { readForm } from "@/lib/forms";
import { absolute } from "@/lib/redirects";
import { isLocale, type Locale } from "@/lib/locales";

function localeOf(raw: string | null): Locale {
  return raw && isLocale(raw) ? raw : "en";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = localeOf(url.searchParams.get("locale"));
  const token = url.searchParams.get("token") ?? "";
  const next = token ? `/${locale}/account/email?token=${encodeURIComponent(token)}` : `/${locale}/login`;
  return NextResponse.redirect(absolute(next), 303);
}

export async function POST(request: Request) {
  const form = await readForm(request);
  const locale = localeOf(form ? String(form.get("locale") ?? "en") : "en");
  const token = form ? String(form.get("token") ?? "") : "";
  const invalid = NextResponse.redirect(absolute(`/${locale}/account/email?error=invalid`), 303);
  if (!form || !token) return invalid;
  const pending = await peekAuthToken("change-email", token);
  if (!pending?.userId) return invalid;
  const claimed = await claimAuthToken("change-email", token);
  if (!claimed?.userId) return invalid;
  const result = await applyEmailChange(claimed.userId, claimed.email);
  if (!result.ok) return invalid;
  const session = await createSession(claimed.userId);
  const response = NextResponse.redirect(absolute(`/${locale}/dashboard/settings?email=changed`), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
