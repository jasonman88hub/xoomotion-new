import { NextResponse } from "next/server";
import { readEnv } from "@/lib/env";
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
    const from = readEnv("RESEND_FROM") ?? "XOOMOTION <hello@xoomotion.com>";
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${resend}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Your XOOMOTION sign-in link",
        text: `Sign in to XOOMOTION: ${link}\nThis link expires in 30 minutes.`,
      }),
    });
    if (sent.ok) {
      return NextResponse.redirect(absolute(`/${locale}/login?next=${encodeURIComponent(next)}`), 303);
    }
  }
  return NextResponse.redirect(absolute(verifyPath), 303);
}
