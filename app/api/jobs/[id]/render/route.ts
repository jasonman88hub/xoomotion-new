import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { queueRender } from "@/lib/jobs";
import { absolute, localeFromForm } from "@/lib/redirects";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  const result = await queueRender(id, user.id);
  const suffix = result.ok ? "" : `?error=${result.reason}`;
  return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}${suffix}`), 303);
}
