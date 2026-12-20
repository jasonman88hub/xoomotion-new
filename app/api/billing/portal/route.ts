import { connection, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  // Packs are one-time payments. The Stripe customer portal is for subscriptions.
  return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
}
