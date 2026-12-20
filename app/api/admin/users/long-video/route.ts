import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { planLongVideoGrant } from "@/lib/long-video";
import { getPrisma } from "@/lib/prisma";
import { assignedPasswordRedirect } from "@/lib/password-change";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const userId = String(form.get("userId") ?? "");
  const actor = await currentUser();
  const blocked = assignedPasswordRedirect(actor, locale);
  if (blocked) return blocked;
  const plan = planLongVideoGrant({
    actor,
    action: String(form.get("action") ?? ""),
    minutesRaw: String(form.get("minutes") ?? ""),
  });
  if (!plan.ok && plan.reason === "forbidden") return new Response("Forbidden", { status: 403 });
  const back = absolute(`/${locale}/admin/users/${userId}`, request);
  if (!plan.ok || !actor) return NextResponse.redirect(new URL("?error=long", back), 303);
  const prisma = getPrisma();
  if (!prisma || !userId) return NextResponse.redirect(absolute(`/${locale}/admin/users`, request), 303);
  const saved = await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, longVideoMinutes: true },
    });
    if (!target) return false;
    await tx.user.update({ where: { id: target.id }, data: { longVideoMinutes: plan.minutes } });
    await tx.event.create({
      data: {
        userId: target.id,
        type: plan.audit,
        meta: JSON.stringify({
          actorId: actor.id,
          minutes: plan.minutes,
          previous: target.longVideoMinutes,
        }),
      },
    });
    return true;
  });
  if (!saved) return NextResponse.redirect(absolute(`/${locale}/admin/users`, request), 303);
  return NextResponse.redirect(new URL("?saved=long", back), 303);
}
