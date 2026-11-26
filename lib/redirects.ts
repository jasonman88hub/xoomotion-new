import { emailOrigin } from "@/lib/email-links";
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

export function absolute(pathname: string) {
  return new URL(pathname, emailOrigin());
}
