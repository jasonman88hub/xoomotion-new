import { NextResponse } from "next/server";
import { sendMagicLinkEmail } from "@/lib/email";
import { readEnv } from "@/lib/env";
import { allowOnScreenMagicLink } from "@/lib/magic-link";
import { absolute, localeFromForm, safePath } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/site";
import { hashToken, newToken } from "@/lib/tokens";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const next = safePath(locale, String(form.get("next") ?? ""));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const prisma = getPrisma();
  if (!prisma || !emailPattern.test(email)) {
    return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  }
  const token = newToken();
  await prisma.magicLink.create({
    data: {
      email,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });
  const verifyPath = `/${locale}/magic?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`;
  const link = `${siteUrl()}${verifyPath}`;
  const resend = readEnv("RESEND_API_KEY");
  if (resend) {
    const sent = await sendMagicLinkEmail({ to: email, link, locale });
    if (sent.sent) {
      return NextResponse.redirect(absolute(`/${locale}/login?next=${encodeURIComponent(next)}`), 303);
    }
  }
  if (allowOnScreenMagicLink()) {
    return NextResponse.redirect(absolute(verifyPath), 303);
  }
  // The email did not go out. Burn the token: it must never reach the browser that asked for it.
  await prisma.magicLink.updateMany({ where: { tokenHash: hashToken(token) }, data: { usedAt: new Date() } });
  return NextResponse.redirect(absolute(`/${locale}/login?error=magic&next=${encodeURIComponent(next)}`), 303);
}
