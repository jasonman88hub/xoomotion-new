import type { Prisma, PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

export const APP_ROLES = ["customer", "admin", "superadmin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

const ADMIN_NAV = ["overview", "orders", "users", "jobs", "music", "insights", "kb", "inquiries", "leads"] as const;
export const ADMIN_NAV_IDS = [...ADMIN_NAV, "outreach", "social"] as const;
export type AdminNavId = (typeof ADMIN_NAV_IDS)[number];

export function isAppRole(value: string): value is AppRole {
  return value === "customer" || value === "admin" || value === "superadmin";
}

export function isAdmin<T extends { role: string }>(user: T | null | undefined): user is T {
  return user?.role === "admin" || user?.role === "superadmin";
}

export function isSuperAdmin<T extends { role: string }>(user: T | null | undefined): user is T {
  return user?.role === "superadmin";
}

export function adminNavIds(superadmin: boolean): AdminNavId[] {
  if (superadmin) return [...ADMIN_NAV_IDS];
  return [...ADMIN_NAV];
}

/** Where a page should send someone who is not allowed in. `null` means they may stay. */
export function adminDenial(user: { role: string } | null | undefined): "login" | "dashboard" | null {
  if (!user) return "login";
  if (!isAdmin(user)) return "dashboard";
  return null;
}

export function superAdminDenial(user: { role: string } | null | undefined): "login" | "dashboard" | "admin" | null {
  if (!user) return "login";
  if (isSuperAdmin(user)) return null;
  if (isAdmin(user)) return "admin";
  return "dashboard";
}

export function requireAdminApi(user: { role: string } | null | undefined): Response | null {
  if (isAdmin(user)) return null;
  return new Response("Forbidden", { status: 403 });
}

export function requireSuperAdminApi(user: { role: string } | null | undefined): Response | null {
  if (isSuperAdmin(user)) return null;
  return new Response("Forbidden", { status: 403 });
}

export function roleLabel(
  role: string,
  copy: { roleCustomer: string; roleAdmin: string; roleSuperAdmin: string },
) {
  if (!isAppRole(role)) return role;
  switch (role) {
    case "customer":
      return copy.roleCustomer;
    case "admin":
      return copy.roleAdmin;
    case "superadmin":
      return copy.roleSuperAdmin;
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

export type RoleChangeResult =
  | { status: 403 }
  | { status: 200 }
  | { status: 400; reason: "invalid" | "missing" | "last" | "config" };

type RoleActor = { id: string; role: string };

export function decideRoleChange(input: {
  actor: RoleActor | null;
  target: RoleActor | null;
  nextRole: string;
  otherSuperadmins: number;
}): { ok: true; role: AppRole } | { ok: false; reason: "forbidden" | "invalid" | "missing" | "last" } {
  if (!isSuperAdmin(input.actor)) return { ok: false, reason: "forbidden" };
  if (!isAppRole(input.nextRole)) return { ok: false, reason: "invalid" };
  if (!input.target) return { ok: false, reason: "missing" };
  const demotingSelf =
    input.actor.id === input.target.id && input.target.role === "superadmin" && input.nextRole !== "superadmin";
  if (demotingSelf && input.otherSuperadmins < 1) return { ok: false, reason: "last" };
  return { ok: true, role: input.nextRole };
}

export type RoleStore = {
  findUser(id: string): Promise<RoleActor | null>;
  countOtherSuperadmins(userId: string): Promise<number>;
  setRole(id: string, role: AppRole): Promise<void>;
};

type RoleDb = PrismaClient | Prisma.TransactionClient;

function roleStore(db: RoleDb): RoleStore {
  return {
    findUser(id) {
      return db.user.findUnique({ where: { id }, select: { id: true, role: true } });
    },
    countOtherSuperadmins(userId) {
      return db.user.count({ where: { role: "superadmin", id: { not: userId } } });
    },
    async setRole(id, role) {
      await db.user.update({ where: { id }, data: { role } });
    },
  };
}

export async function changeUserRole(
  input: { actor: RoleActor | null; userId: string; role: string },
  store?: RoleStore,
): Promise<RoleChangeResult> {
  if (store) return applyRoleChange(input, store);
  const prisma = getPrisma();
  if (!prisma) return { status: 400, reason: "config" };
  return prisma.$transaction(async (tx) => {
    const actor = input.actor
      ? await tx.user.findUnique({ where: { id: input.actor.id }, select: { id: true, role: true } })
      : null;
    return applyRoleChange({ actor, userId: input.userId, role: input.role }, roleStore(tx));
  });
}

async function applyRoleChange(
  input: { actor: RoleActor | null; userId: string; role: string },
  store: RoleStore,
): Promise<RoleChangeResult> {
  if (!isSuperAdmin(input.actor)) return { status: 403 };
  if (!isAppRole(input.role)) return { status: 400, reason: "invalid" };
  const target = await store.findUser(input.userId);
  const otherSuperadmins = target ? await store.countOtherSuperadmins(target.id) : 0;
  const decision = decideRoleChange({
    actor: input.actor,
    target,
    nextRole: input.role,
    otherSuperadmins,
  });
  if (!decision.ok) {
    if (decision.reason === "forbidden") return { status: 403 };
    return { status: 400, reason: decision.reason };
  }
  if (target && target.role !== decision.role) await store.setRole(target.id, decision.role);
  return { status: 200 };
}

export function roleChangeResponse(result: RoleChangeResult, form: FormData) {
  const locale = localeFromForm(form.get("locale"));
  const userId = String(form.get("userId") ?? "");
  const back = absolute(`/${locale}/admin/users/${userId}`);
  if (result.status === 403) return new Response("Forbidden", { status: 403 });
  if (result.status === 400 && result.reason === "last") {
    return NextResponse.redirect(new URL("?error=last", back), 303);
  }
  if (result.status === 400 && result.reason === "invalid") {
    return NextResponse.redirect(new URL("?error=role", back), 303);
  }
  if (result.status !== 200) return NextResponse.redirect(absolute(`/${locale}/admin/users`), 303);
  return NextResponse.redirect(new URL("?saved=role", back), 303);
}
