import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  const prisma = getPrisma();
  if (!prisma) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const job = await prisma.job.findFirst({ where: { id, userId: user.id } });
  if (!job?.scriptJson) return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}`), 303);
  await prisma.job.update({ where: { id: job.id }, data: { status: "choosing" } });
  return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}`), 303);
}
