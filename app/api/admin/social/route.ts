import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { adminSocialResponse, defaultSocialStore, handleAdminSocial, socialContext } from "@/lib/social/api";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const user = await currentUser();
  const store = defaultSocialStore();
  if (!store) return new Response("Database is not configured", { status: 503 });
  const ctx = socialContext({
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "",
    userAgent: request.headers.get("user-agent") ?? "",
  });
  return adminSocialResponse(await handleAdminSocial(user, form, store, ctx));
}
