import { verifyPassword } from "@/lib/auth";
import { removeBrandLogo } from "@/lib/brand-store";
import { getPrisma } from "@/lib/prisma";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function changeEmailIssue(input: { email: string; currentEmail: string; passwordOk: boolean }) {
  if (!input.passwordOk) return "current" as const;
  if (!EMAIL.test(input.email)) return "email" as const;
  if (input.email === input.currentEmail) return "same" as const;
  return null;
}

export function deleteAccountIssue(input: { confirm: string; email: string; passwordOk: boolean }) {
  if (!input.passwordOk) return "current" as const;
  const typed = input.confirm.trim().toLowerCase();
  if (typed !== "delete" && typed !== input.email) return "confirm" as const;
  return null;
}

export function passwordMatches(password: string, passwordHash: string | null) {
  if (!passwordHash) return false;
  return verifyPassword(password, passwordHash);
}

export async function applyEmailChange(userId: string, nextEmail: string) {
  const prisma = getPrisma();
  if (!prisma) return { ok: false as const, reason: "config" as const };
  const taken = await prisma.user.findUnique({ where: { email: nextEmail } });
  if (taken && taken.id !== userId) return { ok: false as const, reason: "taken" as const };
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { email: nextEmail, pendingEmail: null, emailVerified: true },
    });
    await tx.session.deleteMany({ where: { userId } });
  });
  return { ok: true as const };
}

export async function deleteAccount(userId: string) {
  const prisma = getPrisma();
  if (!prisma) return { ok: false as const, reason: "config" as const };
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { ok: false as const, reason: "missing" as const };
  if (user.role === "superadmin") {
    const others = await prisma.user.count({ where: { role: "superadmin", id: { not: userId }, disabled: false } });
    if (others < 1) return { ok: false as const, reason: "last" as const };
  }
  const tombstone = `deleted-${user.id}@invalid.local`;
  await prisma.$transaction(async (tx) => {
    await tx.order.updateMany({
      where: { OR: [{ userId: user.id }, { email: user.email }] },
      data: { userId: null, email: tombstone, billingCountry: null },
    });
    await tx.event.updateMany({ where: { userId: user.id }, data: { userId: null } });
    await tx.authToken.deleteMany({
      where: { OR: [{ userId: user.id }, { email: user.email }, ...(user.pendingEmail ? [{ email: user.pendingEmail }] : [])] },
    });
    await tx.magicLink.deleteMany({ where: { email: user.email } });
    await tx.user.delete({ where: { id: user.id } });
  });
  await removeBrandLogo(user.logoKey);
  return { ok: true as const };
}
