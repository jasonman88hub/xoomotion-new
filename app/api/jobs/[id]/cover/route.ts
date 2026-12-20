import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { writeCoverMeta } from "@/lib/cover";
import { dominantColor, normalizeLogo } from "@/lib/cover-png";
import { rebuildCovers } from "@/lib/cover-job";
import { logoIssue } from "@/lib/brand-kit";
import { absolute, localeFromForm } from "@/lib/redirects";
import { isAdmin } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";
import { outputObjectKey, putStoredObject } from "@/lib/storage";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`, request), 303);
  const userId = user.id;
  const requested = String(form.get("next") ?? "");
  const next = requested.startsWith(`/${locale}/`) ? requested : `/${locale}/dashboard/jobs/${id}`;
  const back = (error?: string) => NextResponse.redirect(absolute(`${next}${error ? `?error=${error}` : ""}`, request), 303);
  const prisma = getPrisma();
  if (!prisma) return back("cover");
  const job = await prisma.job.findFirst({ where: isAdmin(user) ? { id } : { id, userId } });
  if (!job) return back("cover");
  if (job.status === "queued" || job.status === "rendering" || job.status === "reading" || job.status === "browsing") {
    return back("cover");
  }
  const logo = await storedImage(form.get("logo"), job.id, "cover-logo.png");
  const cover = await storedImage(form.get("cover"), job.id, "cover-image.png");
  if (logo === "invalid" || cover === "invalid") return back("cover");
  if (!logo && !cover) return back("cover");
  const patch = {
    ...(logo ? { coverLogo: logo.key, ...(logo.color ? { brandColor: logo.color } : {}) } : {}),
    ...(cover ? { coverImage: cover.key } : { coverImage: "" }),
  };
  await prisma.job.update({
    where: { id: job.id },
    data: { previewJson: writeCoverMeta(job.previewJson, patch) },
  });
  if (job.status === "done" && job.outputJson) {
    try {
      const rebuilt = await rebuildCovers(job.id);
      if (!rebuilt.ok) return back("cover");
    } catch {
      return back("cover");
    }
  }
  return back();
}

async function storedImage(value: FormDataEntryValue | null, jobId: string, name: string) {
  if (!(value instanceof File) || value.size === 0) return null;
  const bytes = Buffer.from(await value.arrayBuffer());
  const issue = logoIssue(bytes, value.name || name);
  if (issue) return "invalid" as const;
  const png = await normalizeLogo(bytes);
  if (!png) return "invalid" as const;
  const key = outputObjectKey(jobId, name);
  await putStoredObject(key, png, "image/png");
  return { key, color: await dominantColor(png) };
}
