import { NextResponse } from "next/server";
import { claimAuthToken } from "@/lib/account-access";
import { absolute } from "@/lib/redirects";
import { isLocale, type Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawLocale = url.searchParams.get("locale") ?? "en";
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "en";
  const token = url.searchParams.get("token") ?? "";
  const claimed = await claimAuthToken("verify", token);
  const prisma = getPrisma();
  if (!claimed || !prisma) return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  const user = await prisma.user.findUnique({ where: { email: claimed.email } });
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
}
