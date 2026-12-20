import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { purchaseStyles } from "@/lib/jobs";
import { absolute, localeFromForm } from "@/lib/redirects";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  const styles = form.getAll("styles").map(String);
  const result = await purchaseStyles(id, user.id, styles);
  if (!result.ok) {
    return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}?error=${result.reason}`), 303);
  }
  return NextResponse.redirect(absolute(`/${locale}/dashboard/videos`), 303);
}
