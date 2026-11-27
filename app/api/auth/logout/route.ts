import { NextResponse } from "next/server";
import { destroySession, expiredSessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import type { Locale } from "@/lib/locales";
import { absolute, localeFromForm } from "@/lib/redirects";

function isFormContentType(type: string) {
  const mime = type.split(";")[0]?.trim().toLowerCase() ?? "";
  return mime === "application/x-www-form-urlencoded" || mime === "multipart/form-data";
}

/** Locale from a form body. A POST that is not a form still logs out. */
export async function readLogoutLocale(request: Request): Promise<Locale> {
  const type = request.headers.get("content-type") ?? "";
  if (!isFormContentType(type)) return "en";
  try {
    const form = await request.formData();
    return localeFromForm(form.get("locale"));
  } catch {
    return "en";
  }
}

export async function logoutResponse(request: Request, endSession: () => Promise<void>) {
  const locale = await readLogoutLocale(request);
  try {
    await endSession();
  } catch {
    // A missing cookie store or a database error still ends the browser session.
  }
  const response = NextResponse.redirect(absolute(`/${locale}`, request), 303);
  response.cookies.set(SESSION_COOKIE, "", expiredSessionCookieOptions());
  return response;
}

export async function POST(request: Request) {
  return logoutResponse(request, destroySession);
}
