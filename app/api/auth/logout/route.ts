import { NextResponse } from "next/server";
import { destroySession, expiredSessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  await destroySession();
  const response = NextResponse.redirect(absolute(`/${locale}`, request), 303);
  response.cookies.set(SESSION_COOKIE, "", expiredSessionCookieOptions());
  return response;
}
