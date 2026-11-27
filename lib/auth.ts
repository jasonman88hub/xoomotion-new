import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getPrisma } from "@/lib/prisma";
import { hashToken, newToken } from "@/lib/tokens";

export const SESSION_COOKIE = "xoomotion_session";
const SESSION_DAYS = 30;

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

/** Expire the session cookie with the same path and flags it was set with. */
export function expiredSessionCookieOptions() {
  return {
    ...sessionCookieOptions(new Date(0)),
    maxAge: 0,
  };
}

export function hashPassword(password: string) {
  return bcrypt.hashSync(password, 10);
}

/** A password chosen by an admin or the seed, not by the person who will sign in. */
export function assignedPassword(password: string) {
  return { passwordHash: hashPassword(password), mustChangePassword: true as const };
}

export function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compareSync(password, passwordHash);
}

export async function createSession(userId: string) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt },
  });
  return { token, expiresAt };
}

export async function replaceUserSessions(userId: string) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  await prisma.session.deleteMany({ where: { userId } });
  return createSession(userId);
}

/** Drop the server session for this token. No token means there is nothing to delete. */
export async function clearServerSession(token: string | undefined, remove: (tokenHash: string) => Promise<void>) {
  if (!token) return;
  await remove(hashToken(token));
}

export async function destroySession() {
  const jar = await cookies();
  try {
    const token = jar.get(SESSION_COOKIE)?.value;
    const prisma = getPrisma();
    if (prisma) {
      await clearServerSession(token, async (tokenHash) => {
        await prisma.session.deleteMany({ where: { tokenHash } });
      });
    }
  } finally {
    jar.set(SESSION_COOKIE, "", expiredSessionCookieOptions());
  }
}

export async function currentUser() {
  const prisma = getPrisma();
  if (!prisma) return null;
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() < Date.now()) {
    if (session) await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (session.user.disabled) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return session.user;
}
