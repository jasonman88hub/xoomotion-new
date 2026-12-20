import { connection, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { isAdmin } from "@/lib/roles";
import { upsertManagedArticles } from "@/lib/support/store";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  if (!isAdmin(user)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  try {
    await upsertManagedArticles();
  } catch {
    return NextResponse.redirect(new URL("?error=config", absolute(`/${locale}/admin/kb`)), 303);
  }
  return NextResponse.redirect(new URL("?seeded=1", absolute(`/${locale}/admin/kb`)), 303);
}
