import { connection, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { isLocale } from "@/lib/locales";
import { absolute, localeFromForm } from "@/lib/redirects";
import { isAdmin } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";
import { articleSlugIssue, clip, sourcePathIssue } from "@/lib/support/inquiry";
import { buildSearchText } from "@/lib/support/text";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  if (!isAdmin(user)) return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  const prisma = getPrisma();
  const back = absolute(`/${locale}/admin/kb`);
  if (!prisma) return NextResponse.redirect(new URL("?error=config", back), 303);
  const articleLocale = String(form.get("articleLocale") ?? "");
  const slug = String(form.get("slug") ?? "").trim();
  const title = clip(String(form.get("title") ?? ""), 200);
  const body = String(form.get("body") ?? "").trim();
  const tags = clip(String(form.get("tags") ?? ""), 200);
  const sourcePath = String(form.get("sourcePath") ?? "").trim();
  const published = form.get("published") === "yes";
  const id = String(form.get("id") ?? "");
  if (!isLocale(articleLocale) || articleSlugIssue(slug) || !title || !body || body.length > 20000 || sourcePathIssue(sourcePath)) {
    return NextResponse.redirect(new URL("?error=invalid", back), 303);
  }
  const searchText = buildSearchText([title, body, tags]);
  const data = { slug, locale: articleLocale, title, body, tags, sourcePath, published, searchText, customized: true };
  if (id) {
    await prisma.kbArticle.update({ where: { id }, data });
    return NextResponse.redirect(absolute(`/${locale}/admin/kb/${id}?saved=1`), 303);
  }
  const created = await prisma.kbArticle.create({ data: { ...data, managed: false } });
  return NextResponse.redirect(absolute(`/${locale}/admin/kb/${created.id}?saved=1`), 303);
}
