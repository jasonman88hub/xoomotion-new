import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { setAccountDisabled } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { absolute, localeFromForm } from "@/lib/redirects";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const userId = String(form.get("userId") ?? "");
  const back = absolute(`/${locale}/admin/users/${userId}`);
  const actor = await currentUser();
  const blocked = assignedPasswordRedirect(actor, locale);
  if (blocked) return blocked;
  if (!actor) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/admin/users`), 303);
  if (!isAdmin(actor)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const disabled = String(form.get("disabled") ?? "") === "1";
  const confirmed = String(form.get("confirm") ?? "") === "yes";
  if (!userId || !confirmed) return NextResponse.redirect(new URL("?error=confirm", back), 303);
  const result = await setAccountDisabled({ actorId: actor.id, userId, disabled });
  if (!result.ok && result.reason === "self") {
    return NextResponse.redirect(new URL("?error=self", back), 303);
  }
  if (!result.ok) return NextResponse.redirect(absolute(`/${locale}/admin/users`), 303);
  return NextResponse.redirect(new URL("?saved=account", back), 303);
}
