import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { adminSocialResponse, defaultSocialStore, handleAdminSocial, socialContext } from "@/lib/social/api";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  const store = defaultSocialStore();
  if (!store) return new Response("Database is not configured", { status: 503 });
  const ctx = socialContext({
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "",
    userAgent: request.headers.get("user-agent") ?? "",
  });
  return adminSocialResponse(await handleAdminSocial(user, form, store, ctx));
}
