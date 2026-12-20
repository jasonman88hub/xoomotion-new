import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { isCreditTier } from "@/lib/tiers";
import { adjustCredits } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { absolute, localeFromForm } from "@/lib/redirects";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/admin/users`), 303);
  if (!isAdmin(user)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const userId = String(form.get("userId") ?? "");
  const delta = Number(form.get("delta"));
  const note = String(form.get("note") ?? "").trim().slice(0, 180);
  const tier = String(form.get("tier") ?? "pack1");
  if (!userId || !isCreditTier(tier) || !Number.isInteger(delta) || delta === 0 || delta < -100 || delta > 100 || note.length < 3) {
    return NextResponse.redirect(absolute(`/${locale}/admin/users`), 303);
  }
  await adjustCredits({ actorId: user.id, userId, delta, note, tier });
  const next = String(form.get("next") ?? "");
  if (next === "user") {
    return NextResponse.redirect(absolute(`/${locale}/admin/users/${userId}?saved=1`), 303);
  }
  return NextResponse.redirect(absolute(`/${locale}/admin/users?saved=1`), 303);
}
