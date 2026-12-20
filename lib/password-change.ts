import { NextResponse } from "next/server";
import { hashPassword, replaceUserSessions, verifyPassword } from "@/lib/auth";
import { isLocale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { absolute } from "@/lib/redirects";

export const PASSWORD_MIN = 10;

export type PasswordChangeIssue = "current" | "short" | "mismatch" | "same";

export function passwordChangeIssue(input: { current: string; next: string; confirm: string }): PasswordChangeIssue | null {
  if (input.next.length < PASSWORD_MIN) return "short";
  if (input.next !== input.confirm) return "mismatch";
  if (input.next === input.current) return "same";
  return null;
}

function normalizePath(pathname: string) {
  const bare = pathname.split("?")[0]?.split("#")[0] ?? "";
  if (bare.length > 1 && bare.endsWith("/")) return bare.slice(0, -1);
  return bare;
}

function matchesPath(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** Customer dashboard, account, and admin. Public pages are not in this list. */
const GATED_SECTIONS = ["dashboard", "admin", "account"] as const;

export function isPasswordChangeExempt(pathname: string, locale: string) {
  const path = normalizePath(pathname);
  if (path === `/${locale}/account/password`) return true;
  if (matchesPath(path, `/${locale}/forgot`) || matchesPath(path, `/${locale}/reset`)) return true;
  if (matchesPath(path, "/api/auth/logout")) return true;
  if (matchesPath(path, "/api/account/password")) return true;
  if (matchesPath(path, "/api/auth/forgot") || matchesPath(path, "/api/auth/reset")) return true;
  return false;
}

function isGatedPath(pathname: string, locale: string) {
  const path = normalizePath(pathname);
  return GATED_SECTIONS.some((section) => matchesPath(path, `/${locale}/${section}`));
}

/**
 * Where to send a signed-in user who still has to replace an assigned password.
 * Public pages stay where they are. Only the dashboard, account, and admin are gated.
 */
/** API calls from an assigned-password session must finish the password change first. */
export function assignedPasswordRedirect(user: { mustChangePassword: boolean } | null, locale: string) {
  if (!user?.mustChangePassword) return null;
  return NextResponse.redirect(absolute(`/${locale}/account/password`), 303);
}

export function passwordChangeDestination(pathname: string, locale: string, mustChange: boolean) {
  if (!mustChange || !isLocale(locale)) return null;
  const path = normalizePath(pathname);
  if (isPasswordChangeExempt(path, locale) || !isGatedPath(path, locale)) return null;
  return `/${locale}/account/password`;
}

export type PasswordChangeResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; issue: PasswordChangeIssue };

type PasswordStore = {
  save(userId: string, passwordHash: string): Promise<void>;
  replaceSessions(userId: string): Promise<{ token: string; expiresAt: Date }>;
};

export async function applyPasswordChange(
  input: { userId: string; passwordHash: string | null; current: string; next: string; confirm: string },
  store: PasswordStore,
  check: (password: string, hash: string) => boolean = verifyPassword,
  hash: (password: string) => string = hashPassword,
): Promise<PasswordChangeResult> {
  if (!input.passwordHash || !check(input.current, input.passwordHash)) return { ok: false, issue: "current" };
  const issue = passwordChangeIssue(input);
  if (issue) return { ok: false, issue };
  await store.save(input.userId, hash(input.next));
  const session = await store.replaceSessions(input.userId);
  return { ok: true, token: session.token, expiresAt: session.expiresAt };
}

export function prismaPasswordStore(): PasswordStore | null {
  const prisma = getPrisma();
  if (!prisma) return null;
  return {
    async save(userId, passwordHash) {
      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false },
      });
    },
    replaceSessions(userId) {
      return replaceUserSessions(userId);
    },
  };
}
