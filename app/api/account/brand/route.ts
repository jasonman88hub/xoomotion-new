import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { brandColorOrNull, logoContentType, logoIssue } from "@/lib/brand-kit";
import { prepareLogo } from "@/worker/logo";
import { readBrandLogo, writeBrandLogo } from "@/lib/brand-store";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";
import { getCreditAccess, highestTier } from "@/lib/tiers";
import { brandKitTier } from "@/lib/perks";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function GET() {
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  if (!user?.logoKey) return new Response("No logo", { status: 404 });
  const bytes = await readBrandLogo(user.logoKey);
  if (!bytes?.byteLength) return new Response("No logo", { status: 404 });
  const type = logoContentType(bytes, user.logoKey);
  return new Response(new Uint8Array(bytes), { headers: { "content-type": type, "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  const back = absolute(`/${locale}/dashboard/settings`);
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  const prisma = getPrisma();
  if (!prisma) return NextResponse.redirect(back, 303);
  const access = await getCreditAccess(user.id, user.credits);
  if (!brandKitTier(highestTier(access.balances))) {
    return NextResponse.redirect(absolute(`/${locale}#pricing`), 303);
  }
  if (String(form.get("remove") ?? "") === "1") {
    await prisma.user.update({ where: { id: user.id }, data: { logoKey: null } });
    return NextResponse.redirect(absolute(`/${locale}/dashboard/settings?saved=1`), 303);
  }
  const color = brandColorOrNull(String(form.get("brandColor") ?? ""));
  const file = form.get("logo");
  let logoKey = user.logoKey;
  if (file instanceof File && file.size > 0) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const issue = logoIssue(bytes, file.name || "logo");
    if (issue) return NextResponse.redirect(absolute(`/${locale}/dashboard/settings?error=${issue}`), 303);
    const prepared = await prepareLogo(bytes);
    logoKey = await writeBrandLogo(user.id, prepared, "image/png");
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { ...(logoKey ? { logoKey } : {}), ...(color ? { brandColor: color } : {}) },
  });
  const next = String(form.get("next") ?? "");
  const safe = next.startsWith(`/${locale}/`) ? next : `/${locale}/dashboard/settings?saved=1`;
  return NextResponse.redirect(absolute(safe), 303);
}
