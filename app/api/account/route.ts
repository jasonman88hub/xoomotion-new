import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`, request), 303);
  const prisma = getPrisma();
  if (!prisma) return NextResponse.redirect(absolute(`/${locale}/dashboard/settings`, request), 303);
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) return NextResponse.redirect(absolute(`/${locale}/dashboard/settings`, request), 303);
  await prisma.user.update({ where: { id: user.id }, data: { name } });
  return NextResponse.redirect(absolute(`/${locale}/dashboard/settings?saved=1`, request), 303);
}
