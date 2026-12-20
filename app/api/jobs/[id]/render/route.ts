import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { applyJobLanguage, queueRender } from "@/lib/jobs";
import { absolute, localeFromForm } from "@/lib/redirects";
import { isVideoLanguage } from "@/lib/script/types";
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
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`, request), 303);
  const confirm = String(form.get("confirm") ?? "") === "1";
  const language = String(form.get("language") ?? "");
  if (confirm && isVideoLanguage(language)) {
    const saved = await applyJobLanguage(id, user.id, language);
    if (!saved.ok && saved.reason === "language") {
      return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}?error=language`, request), 303);
    }
  }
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
  return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}${suffix}`, request), 303);
}
