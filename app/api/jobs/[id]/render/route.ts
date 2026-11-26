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
  const confirm = String(form.get("confirm") ?? "") === "1";
  const result = await queueRender(
    id,
    user.id,
    confirm
      ? {
          music: String(form.get("music") ?? "random"),
          voice: String(form.get("voice") ?? ""),
          burnCaptions: String(form.get("captions") ?? "") === "1",
        }
      : undefined,
  );
  const suffix = result.ok ? "" : `?error=${result.reason}`;
  return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}${suffix}`), 303);
}
