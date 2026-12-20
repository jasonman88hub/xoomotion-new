import { NextResponse, type NextRequest } from "next/server";
import { hideMobilePreview, isShowcaseMode } from "@/lib/env";
import { isLocale, LOCALE_COOKIE, pickLocale } from "@/lib/locales";
import { showcaseBlocksApi } from "@/lib/showcase-api";

/** First path segments that exist under /[locale]. /admin, /api, /preview, and assets stay put. */
const LOCALE_ROUTE_ROOTS = new Set([
  "account",
  "checkout",
  "dashboard",
  "faq",
  "forgot",
  "how",
  "login",
  "magic",
  "pricing",
  "privacy",
  "reset",
  "signup",
  "start",
  "terms",
  "verify",
]);

function isPreviewPath(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "preview") return true;
  return parts.length >= 2 && isLocale(parts[0] ?? "") && parts[1] === "preview";
}

function preferredLocale(request: NextRequest) {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  return saved && isLocale(saved) ? saved : pickLocale(request.headers.get("accept-language"));
}

function redirectToLocale(request: NextRequest) {
  const url = request.nextUrl.clone();
  const { pathname } = url;
  url.pathname = pathname === "/" ? `/${preferredLocale(request)}` : `/${preferredLocale(request)}${pathname}`;
  return NextResponse.redirect(url);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (showcaseBlocksApi(pathname, isShowcaseMode())) {
    return NextResponse.json({ error: "coming_soon" }, { status: 503 });
  }
  if (hideMobilePreview() && isPreviewPath(pathname)) {
    return new NextResponse(null, { status: 404 });
  }
  if (pathname === "/") return redirectToLocale(request);
  const root = pathname.split("/").filter(Boolean)[0] ?? "";
  if (LOCALE_ROUTE_ROOTS.has(root)) return redirectToLocale(request);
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
