import { NextResponse } from "next/server";
import { isLocale, LOCALE_COOKIE, type Locale } from "@/lib/locales";
import { absolute } from "@/lib/redirects";

export function GET(request: Request) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("locale") ?? "";
  const locale: Locale = isLocale(requested) ? requested : "en";
  const next = url.searchParams.get("next") ?? "";
  const destination = next.startsWith(`/${locale}`) && !next.startsWith("//") ? next : `/${locale}`;
  const response = NextResponse.redirect(absolute(destination, request), 303);
  response.cookies.set(LOCALE_COOKIE, locale, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
