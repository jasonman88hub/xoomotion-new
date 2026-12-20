import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/roles";
import { absolute, localeFromForm } from "@/lib/redirects";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const userId = String(form.get("userId") ?? "");
  const actor = await currentUser();
  const blocked = assignedPasswordRedirect(actor, locale);
  if (blocked) return blocked;
  if (!actor) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  if (!isAdmin(actor)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const prisma = getPrisma();
  if (prisma && userId) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        adminNote: String(form.get("note") ?? "").trim().slice(0, 500) || null,
        adminTag: String(form.get("tag") ?? "").trim().slice(0, 40) || null,
      },
    });
  }
  return NextResponse.redirect(absolute(`/${locale}/admin/users/${userId}?saved=note`), 303);
}
