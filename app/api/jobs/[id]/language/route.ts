import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { applyJobLanguage } from "@/lib/jobs";
import { isVideoLanguage } from "@/lib/script/types";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  if (!user) return NextResponse.json({ error: "login" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { language?: unknown } | null;
  const language = typeof body?.language === "string" ? body.language : "";
  if (!isVideoLanguage(language)) return NextResponse.json({ error: "language" }, { status: 400 });
  const saved = await applyJobLanguage(id, user.id, language);
  if (!saved.ok) return NextResponse.json({ error: saved.reason }, { status: saved.reason === "language" ? 403 : 404 });
  return NextResponse.json({ narration: saved.narration, language });
}
