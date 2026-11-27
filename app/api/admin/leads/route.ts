import { connection, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/roles";
import { clip } from "@/lib/support/inquiry";
import { isLeadStatus } from "@/lib/support/lead";
import { updateLead } from "@/lib/support/store";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  if (!isAdmin(user)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  const back = absolute(`/${locale}/admin/leads/${id}`);
  if (!id || !isLeadStatus(status) || !getPrisma()) return NextResponse.redirect(new URL("?error=invalid", back), 303);
  await updateLead(id, { status, internalNote: clip(String(form.get("note") ?? ""), 2000) });
  return NextResponse.redirect(new URL("?saved=1", back), 303);
}
