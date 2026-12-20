import { NextResponse } from "next/server";
import { clientIp, consumeRate, issueAuthToken, sendVerifyLink, SIGNUP_IP_LIMIT, signupIssue, VERIFY_TTL_MS } from "@/lib/account-access";
import { createSession, hashPassword, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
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
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return back("exists");
  const allowed = await consumeRate(`signup:ip:${clientIp((name) => request.headers.get(name))}`, SIGNUP_IP_LIMIT);
  if (!allowed) return back("rate");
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
    return back("exists");
  }
  await rememberGeo(user.id, place);
  await recordEvent({ type: "signup", userId: user.id });
  await recordEvent({ type: "visit", userId: user.id });
  const token = await issueAuthToken({ purpose: "verify", email, userId: user.id, ttlMs: VERIFY_TTL_MS });
  if (token) await sendVerifyLink({ to: email, token, locale });
  const session = await createSession(user.id);
  const response = NextResponse.redirect(absolute(`/${locale}/dashboard?verify=1`), 303);
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
}
