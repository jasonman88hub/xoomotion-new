import { hashPassword, replaceUserSessions } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { readEnv } from "@/lib/env";
import { fill } from "@/lib/i18n/fill";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/site";
import { hashToken, newToken } from "@/lib/tokens";

/**
 * An unverified account can draft a video. Buying credits and starting a
 * render stay closed until the person opens the verification link. A banner
 * on the dashboard explains that. Existing rows default to verified.
 */
export const PASSWORD_MIN = 10;
export const RESET_TTL_MS = 60 * 60 * 1000;
export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const RATE_WINDOW_MS = 60 * 60 * 1000;
export const SIGNUP_IP_LIMIT = 8;
export const FORGOT_EMAIL_LIMIT = 5;
export const FORGOT_IP_LIMIT = 20;
export const RESET_IP_LIMIT = 20;
export const VERIFY_RESEND_LIMIT = 5;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SignupIssue = "email" | "short" | "mismatch" | "terms";

export function signupIssue(input: { email: string; password: string; confirm: string; terms: boolean }): SignupIssue | null {
  if (!EMAIL.test(input.email)) return "email";
  if (input.password.length < PASSWORD_MIN) return "short";
  if (input.password !== input.confirm) return "mismatch";
  if (!input.terms) return "terms";
  return null;
}

export function resetIssue(input: { password: string; confirm: string }): "short" | "mismatch" | null {
  if (input.password.length < PASSWORD_MIN) return "short";
  if (input.password !== input.confirm) return "mismatch";
  return null;
}

export function canPurchaseOrRender(user: { emailVerified: boolean; disabled?: boolean }) {
  return user.emailVerified && !user.disabled;
}

export function allowHit(recentCount: number, limit: number) {
  return recentCount < limit;
}

/** The forgot-password page always says the same thing, whether or not the email exists. */
export function forgotPublicResult() {
  return { code: "sent" as const };
}

export function clientIp(header: (name: string) => string | null) {
  const real = header("x-real-ip")?.trim();
  const forwarded = header("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = real || forwarded || "unknown";
  return ip.slice(0, 80);
}

export async function consumeRate(bucket: string, limit: number, windowMs = RATE_WINDOW_MS) {
  const prisma = getPrisma();
  if (!prisma) return true;
  const since = new Date(Date.now() - windowMs);
  const recent = await prisma.rateHit.count({ where: { bucket, createdAt: { gte: since } } });
  if (!allowHit(recent, limit)) return false;
  await prisma.rateHit.create({ data: { bucket } });
  return true;
}

export async function issueAuthToken(input: { purpose: "verify" | "reset"; email: string; userId?: string | null; ttlMs: number }) {
  const prisma = getPrisma();
  if (!prisma) return null;
  const token = newToken();
  const now = new Date();
  await prisma.authToken.updateMany({
    where: { email: input.email, purpose: input.purpose, usedAt: null },
    data: { usedAt: now },
  });
  await prisma.authToken.create({
    data: {
      purpose: input.purpose,
      email: input.email,
      userId: input.userId ?? null,
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + input.ttlMs),
    },
  });
  return token;
}

export async function claimAuthToken(purpose: "verify" | "reset", raw: string) {
  const prisma = getPrisma();
  if (!prisma || !raw) return null;
  const row = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;
  const claimed = await prisma.authToken.updateMany({
    where: { id: row.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return null;
  return row;
}

type ResetStore = {
  save(passwordHash: string): Promise<void>;
  replaceSessions(): Promise<{ token: string; expiresAt: Date }>;
};

export async function applyPasswordReset(
  input: { password: string; confirm: string },
  store: ResetStore,
  hash: (password: string) => string = hashPassword,
) {
  const issue = resetIssue(input);
  if (issue) return { ok: false as const, issue };
  await store.save(hash(input.password));
  const session = await store.replaceSessions();
  return { ok: true as const, token: session.token, expiresAt: session.expiresAt };
}

export function prismaResetStore(userId: string): ResetStore | null {
  const prisma = getPrisma();
  if (!prisma) return null;
  return {
    async save(passwordHash) {
      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false, emailVerified: true },
      });
    },
    replaceSessions() {
      return replaceUserSessions(userId);
    },
  };
}

function asLocale(locale: string): Locale {
  return isLocale(locale) ? locale : "en";
}

/**
 * Sends through Resend when RESEND_API_KEY is set. A missing key is logged
 * and the caller still shows a generic message. Outside production the link
 * is printed to the server log and never returned to the page.
 */
export async function deliverAccountLink(input: { to: string; subject: string; text: string; link: string }) {
  const key = readEnv("RESEND_API_KEY");
  if (!key || process.env.NODE_ENV !== "production") {
    console.info(`[auth-email] ${input.to} ${input.link}`);
  }
  if (!key) return { sent: false as const };
  return sendEmail({ to: input.to, subject: input.subject, text: input.text });
}

export async function sendVerifyLink(input: { to: string; token: string; locale: string }) {
  const locale = asLocale(input.locale);
  const email = getDictionary(locale).email;
  const link = `${siteUrl()}/api/auth/verify?token=${encodeURIComponent(input.token)}&locale=${locale}`;
  return deliverAccountLink({
    to: input.to,
    subject: email.verifySubject,
    text: fill(email.verifyBody, { link }),
    link,
  });
}

export async function sendResetLink(input: { to: string; token: string; locale: string }) {
  const locale = asLocale(input.locale);
  const email = getDictionary(locale).email;
  const link = `${siteUrl()}/${locale}/reset?token=${encodeURIComponent(input.token)}`;
  return deliverAccountLink({
    to: input.to,
    subject: email.resetSubject,
    text: fill(email.resetBody, { link }),
    link,
  });
}
