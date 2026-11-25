import { hashPassword, replaceUserSessions, verifyPassword } from "@/lib/auth";
import { isLocale } from "@/lib/locales";
import { getPrisma } from "@/lib/prisma";

export const PASSWORD_MIN = 10;

export type PasswordChangeIssue = "current" | "short" | "mismatch" | "same";

export function passwordChangeIssue(input: { current: string; next: string; confirm: string }): PasswordChangeIssue | null {
  if (input.next.length < PASSWORD_MIN) return "short";
  if (input.next !== input.confirm) return "mismatch";
  if (input.next === input.current) return "same";
  return null;
}

export function isPasswordChangeExempt(pathname: string, locale: string) {
  if (pathname === `/${locale}/account/password`) return true;
  if (pathname === `/${locale}/forgot` || pathname === `/${locale}/reset`) return true;
  if (pathname === "/api/auth/logout" || pathname.startsWith("/api/auth/logout/")) return true;
  if (pathname === "/api/account/password") return true;
  if (pathname === "/api/auth/forgot" || pathname === "/api/auth/reset") return true;
  return false;
}

/** Where to send a signed-in user who still has to replace an assigned password. */
export function passwordChangeDestination(pathname: string, locale: string, mustChange: boolean) {
  if (!mustChange || !isLocale(locale)) return null;
  if (isPasswordChangeExempt(pathname, locale)) return null;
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
