import { NextResponse, type NextRequest } from "next/server";
import { isShowcaseMode } from "@/lib/env";
import { isLocale, LOCALE_COOKIE, pickLocale } from "@/lib/locales";
import { showcaseBlocksApi } from "@/lib/showcase-api";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (showcaseBlocksApi(pathname, isShowcaseMode())) {
    return NextResponse.json({ error: "coming_soon" }, { status: 503 });
  }
  if (pathname === "/") {
    const saved = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale = saved && isLocale(saved) ? saved : pickLocale(request.headers.get("accept-language"));
    return NextResponse.redirect(new URL(`/${locale}`, request.url));
  }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  const segment = pathname.split("/")[1] ?? "";
  if (isLocale(segment)) requestHeaders.set("x-locale", segment);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (isLocale(segment)) response.headers.set("Content-Language", segment);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
