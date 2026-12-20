import { NextResponse } from "next/server";
import { clientIp, consumeRateSlots, FORGOT_EMAIL_LIMIT, FORGOT_IP_LIMIT, RATE_WINDOW_MS } from "@/lib/account-access";
import { notifyAdmins } from "@/lib/alerts";
import { sendMagicLinkEmail } from "@/lib/email";
import { readEnv } from "@/lib/env";
import { allowOnScreenMagicLink } from "@/lib/magic-link";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm, safePath } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { hashToken, newToken } from "@/lib/tokens";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return NextResponse.redirect(absolute("/en/login?error=1"), 303);
  const locale = localeFromForm(form.get("locale"));
  const next = safePath(locale, String(form.get("next") ?? ""));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const generic = NextResponse.redirect(absolute(`/${locale}/login?magic=sent&next=${encodeURIComponent(next)}`), 303);
  const prisma = getPrisma();
  if (!prisma || !emailPattern.test(email)) {
    return NextResponse.redirect(absolute(`/${locale}/login?error=1`), 303);
  }
  const ip = clientIp((name) => request.headers.get(name));
  const allowed = await consumeRateSlots([
    { bucket: `magic:email:${email}`, limit: FORGOT_EMAIL_LIMIT, windowMs: RATE_WINDOW_MS },
    { bucket: `magic:ip:${ip}`, limit: FORGOT_IP_LIMIT, windowMs: RATE_WINDOW_MS },
  ]);
  if (!allowed) return generic;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.disabled) return generic;
  const token = newToken();
  await prisma.magicLink.updateMany({
    where: { email, usedAt: null },
    data: { usedAt: new Date() },
  });
  await prisma.magicLink.create({
    data: {
      email,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });
  const verifyPath = `/${locale}/magic?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`;
  const resend = readEnv("RESEND_API_KEY");
  if (resend) {
    const sent = await sendMagicLinkEmail({ to: email, token, nextPath: next, locale });
    if (sent.sent) return generic;
  }
  if (allowOnScreenMagicLink()) {
    return NextResponse.redirect(absolute(verifyPath), 303);
  }
  await prisma.magicLink.updateMany({ where: { tokenHash: hashToken(token) }, data: { usedAt: new Date() } });
  await notifyAdmins("XOOMOTION sign-in mail failed", "A magic-link email could not be delivered.");
  return generic;
}
