import { connection } from "next/server";
import { botDraftResponse, defaultSocialStore, handleBotDrafts, socialContext } from "@/lib/social/api";

export async function POST(request: Request) {
  await connection();
  const store = defaultSocialStore();
  if (!store) return new Response("Database is not configured", { status: 503 });
  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    payload = null;
  }
  const result = await handleBotDrafts(
    {
      authorization: request.headers.get("authorization"),
      payload,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "",
      userAgent: request.headers.get("user-agent") ?? "",
    },
    store,
    socialContext(),
  );
  return botDraftResponse(result);
}
