import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { scriptFitsLimit } from "@/lib/duration";
import { readStoredScript, saveScript } from "@/lib/jobs";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { storedScriptSchema, type VideoLanguage } from "@/lib/script/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  const prisma = getPrisma();
  if (!prisma) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const job = await prisma.job.findFirst({ where: { id, userId: user.id } });
  const stored = job ? readStoredScript(job.scriptJson) : null;
  if (!job || !stored) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);

  const endUrl = String(form.get("endUrl") ?? "").trim();
  const endContact = String(form.get("endContact") ?? "").trim();
  const versions = stored.versions.map((version) => {
    const language = version.language as VideoLanguage;
    return {
      ...version,
      endCard: {
        ...version.endCard,
        headline: String(form.get(`headline__${language}`) ?? version.endCard.headline),
        url: endUrl || version.endCard.url,
        contact: endContact || version.endCard.contact,
      },
      scenes: version.scenes.map((scene, index) => ({
        ...scene,
        narration: String(form.get(`narration__${language}__${index}`) ?? scene.narration).trim() || scene.narration,
        caption: String(form.get(`caption__${language}__${index}`) ?? scene.caption).trim() || scene.caption,
        focusText: String(form.get(`focus__${language}__${index}`) ?? scene.focusText ?? "").trim() || undefined,
      })),
    };
  });
  const parsed = storedScriptSchema.safeParse({ ...stored, versions });
  if (!parsed.success) {
    return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}?error=script`), 303);
  }
  const fit = scriptFitsLimit(parsed.data);
  if (!fit.ok) {
    return NextResponse.redirect(
      absolute(`/${locale}/dashboard/jobs/${id}?error=length&seconds=${Math.ceil(fit.seconds)}`),
      303,
    );
  }
  await saveScript(id, user.id, parsed.data);
  return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${id}`), 303);
}
