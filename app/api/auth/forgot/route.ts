import { NextResponse } from "next/server";
import {
  clientIp,
  consumeRate,
  FORGOT_EMAIL_LIMIT,
  FORGOT_IP_LIMIT,
  issueAuthToken,
  RESET_TTL_MS,
  sendResetLink,
} from "@/lib/account-access";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const sent = NextResponse.redirect(absolute(`/${locale}/forgot?sent=1`), 303);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return sent;
  const ip = clientIp((name) => request.headers.get(name));
  const [byEmail, byIp] = await Promise.all([
    consumeRate(`forgot:email:${email}`, FORGOT_EMAIL_LIMIT),
    consumeRate(`forgot:ip:${ip}`, FORGOT_IP_LIMIT),
  ]);
  if (!byEmail || !byIp) return sent;
  const prisma = getPrisma();
  if (!prisma) return sent;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.disabled) return sent;
  const token = await issueAuthToken({ purpose: "reset", email, userId: user.id, ttlMs: RESET_TTL_MS });
  if (token) await sendResetLink({ to: email, token, locale });
  return sent;
}
