import { NextResponse } from "next/server";
import { applyPasswordReset, claimAuthToken, clientIp, consumeRate, prismaResetStore, RESET_IP_LIMIT, resetIssue } from "@/lib/account-access";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const fail = (code: string) =>
    NextResponse.redirect(absolute(`/${locale}/reset?token=${encodeURIComponent(token)}&error=${code}`), 303);
  const allowed = await consumeRate(`reset:ip:${clientIp((name) => request.headers.get(name))}`, RESET_IP_LIMIT);
  if (!allowed) return fail("rate");
  const issue = resetIssue({ password, confirm });
  if (issue) return fail(issue);
  const claimed = await claimAuthToken("reset", token);
  if (!claimed) return fail("invalid");
  const prisma = getPrisma();
  const user = prisma ? await prisma.user.findUnique({ where: { email: claimed.email } }) : null;
  if (!user || user.disabled) return fail("invalid");
  const store = prismaResetStore(user.id);
  if (!store) return fail("invalid");
  const result = await applyPasswordReset({ password, confirm }, store);
  if (!result.ok) return fail(result.issue);
  const response = NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(result.expiresAt));
  return response;
}
