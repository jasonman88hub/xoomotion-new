import { emailOrigin } from "@/lib/email-links";
import { readEnv } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/locales";

export function localeFromForm(value: FormDataEntryValue | null): Locale {
  const raw = String(value ?? "en");
  return isLocale(raw) ? raw : "en";
}

export function safePath(locale: Locale, next: string | null | undefined) {
  if (!next) return `/${locale}/dashboard`;
  if (!next.startsWith("/") || next.startsWith("//")) return `/${locale}/dashboard`;
  if (!next.startsWith(`/${locale}`)) return `/${locale}/dashboard`;
  return next;
}

/**
 * Browser redirects on a preview stay on the host the person opened
 * (the branch alias). Mail still uses emailOrigin(), which is the deployment URL.
 */
export function absolute(pathname: string, request?: Request) {
  return new URL(pathname, request ? redirectOrigin(request) : emailOrigin());
}

export function redirectOrigin(request: Request) {
  if (readEnv("VERCEL_ENV") === "preview") {
    const rawHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
    const host = rawHost.split(",")[0]?.trim() ?? "";
    const proto = (request.headers.get("x-forwarded-proto") ?? "https").split(",")[0]?.trim() || "https";
    if (/^[a-z0-9.-]+\.vercel\.app(?::\d+)?$/i.test(host)) return `${proto}://${host}`;
  }
  return emailOrigin();
}
