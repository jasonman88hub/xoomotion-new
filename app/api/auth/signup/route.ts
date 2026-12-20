import { NextResponse } from "next/server";
import {
  clientIp,
  consumeRateSlots,
  issueAuthToken,
  RATE_WINDOW_MS,
  sendAccountExistsNotice,
  sendVerifyLink,
  SIGNUP_EMAIL_LIMIT,
  SIGNUP_IP_LIMIT,
  signupIssue,
  VERIFY_TTL_MS,
} from "@/lib/account-access";
import { notifyAdmins } from "@/lib/alerts";
import { hashPassword } from "@/lib/auth";
import { recordEvent } from "@/lib/events";
import { isShowcaseMode } from "@/lib/env";
import { readVercelGeo, rememberGeo } from "@/lib/geo";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm, safePath } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return NextResponse.redirect(absolute("/en/signup?error=invalid"), 303);
  const locale = localeFromForm(form.get("locale"));
  const next = safePath(locale, String(form.get("next") ?? ""));
  const back = (code: string) =>
    NextResponse.redirect(absolute(`/${locale}/signup?error=${code}&next=${encodeURIComponent(next)}`), 303);
  const sent = NextResponse.redirect(absolute(`/${locale}/signup?sent=1&next=${encodeURIComponent(next)}`), 303);
  if (isShowcaseMode()) return NextResponse.json({ error: "coming_soon" }, { status: 503 });
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const issue = signupIssue({ email, password, confirm, terms: form.get("terms") === "yes" });
  if (issue === "terms") return back("terms");
  if (issue === "mismatch") return back("mismatch");
  if (issue) return back("invalid");
  const prisma = getPrisma();
  if (!prisma) return back("config");
  const ip = clientIp((header) => request.headers.get(header));
  const allowed = await consumeRateSlots([
    { bucket: `signup:ip:${ip}`, limit: SIGNUP_IP_LIMIT, windowMs: RATE_WINDOW_MS },
    { bucket: `signup:email:${email}`, limit: SIGNUP_EMAIL_LIMIT, windowMs: RATE_WINDOW_MS },
  ]);
  if (!allowed) return back("rate");
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const notice = await sendAccountExistsNotice(email);
    if (!notice.sent) await notifyAdmins("XOOMOTION signup mail failed", "A signup notice could not be delivered.");
    return sent;
  }
  const place = readVercelGeo((header) => request.headers.get(header));
  let user;
  try {
    user = await prisma.user.create({
      data: {
        email,
        passwordHash: hashPassword(password),
        name: name || null,
        emailVerified: false,
        mustChangePassword: false,
        country: place.country,
        region: place.region,
        city: place.city,
      },
    });
  } catch {
    const notice = await sendAccountExistsNotice(email);
    if (!notice.sent) await notifyAdmins("XOOMOTION signup mail failed", "A signup notice could not be delivered.");
    return sent;
  }
  await rememberGeo(user.id, place);
  await recordEvent({ type: "signup", userId: user.id });
  const token = await issueAuthToken({ purpose: "verify", email, userId: user.id, ttlMs: VERIFY_TTL_MS });
  if (token) {
    const mailed = await sendVerifyLink({ to: email, token, locale });
    if (!mailed.sent) await notifyAdmins("XOOMOTION verification mail failed", "A verification email could not be delivered.");
  }
  return sent;
}
