import { NextResponse } from "next/server";
import { applyPasswordReset, claimAuthToken, clientIp, consumeRate, peekAuthToken, prismaResetStore, rateHasRoom, RESET_IP_LIMIT, resetIssue } from "@/lib/account-access";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { readForm } from "@/lib/forms";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) {
    return NextResponse.redirect(absolute("/en/reset?error=invalid"), 303);
  }
  const locale = localeFromForm(form.get("locale"));
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const fail = (code: string) =>
    NextResponse.redirect(absolute(`/${locale}/reset?token=${encodeURIComponent(token)}&error=${code}`), 303);
  const bucket = `reset:ip:${clientIp((name) => request.headers.get(name))}`;
  if (!(await rateHasRoom(bucket, RESET_IP_LIMIT))) return fail("rate");
  const failed = async (code: string) => {
    const allowed = await consumeRate(bucket, RESET_IP_LIMIT);
    return fail(allowed ? code : "rate");
  };
  const issue = resetIssue({ password, confirm });
  if (issue) return failed(issue);
  const pending = await peekAuthToken("reset", token);
  const prisma = getPrisma();
  const user = pending && prisma ? await prisma.user.findUnique({ where: { email: pending.email } }) : null;
  if (!pending || !user || user.disabled) return failed("invalid");
  const claimed = await claimAuthToken("reset", token);
  if (!claimed) return failed("invalid");
  const store = prismaResetStore(user.id);
  if (!store) return fail("invalid");
  const result = await applyPasswordReset({ password, confirm }, store);
  if (!result.ok) return fail(result.issue);
  const response = NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(result.expiresAt));
  return response;
}
