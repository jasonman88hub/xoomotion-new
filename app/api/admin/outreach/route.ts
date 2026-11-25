import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { outreachPostResponse, runOutreachPost } from "@/lib/outreach/api";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const user = await currentUser();
  return outreachPostResponse(await runOutreachPost(user, form));
}
