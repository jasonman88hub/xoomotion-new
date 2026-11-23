import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/lib/locales";

export default async function StartPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const search = new URLSearchParams();
  if (query.url) search.set("url", query.url);
  if (query.mode) search.set("mode", query.mode);
  if (query.error) search.set("error", query.error);
  const suffix = search.size > 0 ? `?${search.toString()}` : "";
  redirect(`/${locale}/dashboard/new${suffix}`);
}
