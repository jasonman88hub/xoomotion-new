import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { refundRenderCredit } from "@/lib/jobs";
import { adminJobAction } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { absolute, localeFromForm } from "@/lib/redirects";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/admin/jobs`), 303);
  if (!isAdmin(user)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const jobId = String(form.get("jobId") ?? "");
  const action = String(form.get("action") ?? "");
  const next = String(form.get("next") ?? "");
  if (jobId && (action === "retry" || action === "cancel")) {
    await adminJobAction(jobId, action);
  }
  if (jobId && action === "refund") await refundRenderCredit(jobId);
  const back = next.startsWith(`/${locale}/admin/jobs`) ? next : `/${locale}/admin/jobs`;
  return NextResponse.redirect(absolute(back), 303);
}
