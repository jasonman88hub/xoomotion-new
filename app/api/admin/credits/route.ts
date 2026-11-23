import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { adjustCredits } from "@/lib/office";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/admin/users`), 303);
  if (user.role !== "admin") return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const userId = String(form.get("userId") ?? "");
  const delta = Number(form.get("delta"));
  const note = String(form.get("note") ?? "").trim().slice(0, 180);
  if (!userId || !Number.isInteger(delta) || delta === 0 || delta < -100 || delta > 100 || note.length < 3) {
    return NextResponse.redirect(absolute(`/${locale}/admin/users`), 303);
  }
  await adjustCredits({ actorId: user.id, userId, delta, note });
  return NextResponse.redirect(absolute(`/${locale}/admin/users?saved=1`), 303);
}
