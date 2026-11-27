import { NextResponse } from "next/server";
import { destroySession, SESSION_COOKIE } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  await destroySession();
  const response = NextResponse.redirect(absolute(`/${locale}`, request), 303);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
