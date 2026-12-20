import { NextResponse } from "next/server";
import {
  clientIp,
  consumeRateSlots,
  FORGOT_EMAIL_LIMIT,
  FORGOT_IP_LIMIT,
  issueAuthToken,
  RATE_WINDOW_MS,
  RESET_TTL_MS,
  sendResetLink,
} from "@/lib/account-access";
import { notifyAdmins } from "@/lib/alerts";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const form = await readForm(request);
  const locale = localeFromForm(form?.get("locale") ?? "en");
  const sent = NextResponse.redirect(absolute(`/${locale}/forgot?sent=1`), 303);
  if (!form) return sent;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return sent;
  const ip = clientIp((name) => request.headers.get(name));
  const prisma = getPrisma();
  if (!prisma) return sent;
  const allowed = await consumeRateSlots([
    { bucket: `forgot:email:${email}`, limit: FORGOT_EMAIL_LIMIT, windowMs: RATE_WINDOW_MS },
    { bucket: `forgot:ip:${ip}`, limit: FORGOT_IP_LIMIT, windowMs: RATE_WINDOW_MS },
  ]);
  if (!allowed) return sent;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.disabled) return sent;
  const token = await issueAuthToken({ purpose: "reset", email, userId: user.id, ttlMs: RESET_TTL_MS });
  if (token) {
    const mailed = await sendResetLink({ to: email, token, locale });
    if (!mailed.sent) await notifyAdmins("XOOMOTION reset mail failed", "A password reset email could not be delivered.");
  }
  return sent;
}
