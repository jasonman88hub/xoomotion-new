import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { adjustCredits } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { absolute, localeFromForm } from "@/lib/redirects";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const actor = await currentUser();
  const blocked = assignedPasswordRedirect(actor, locale);
  if (blocked) return blocked;
  if (!actor) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  if (!isAdmin(actor)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const delta = Number(form.get("delta"));
  const note = String(form.get("note") ?? "").trim().slice(0, 180);
  const ids = form.getAll("userId").map(String).filter(Boolean);
  if (Number.isInteger(delta) && delta !== 0 && delta >= -100 && delta <= 100 && note.length >= 3) {
    for (const userId of ids) {
      await adjustCredits({ actorId: actor.id, userId, delta, note, tier: "pack1" });
    }
  }
  return NextResponse.redirect(absolute(`/${locale}/admin/users?saved=1`), 303);
}
