import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { outreachPostResponse, runOutreachPost } from "@/lib/outreach/api";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  return outreachPostResponse(await runOutreachPost(user, form));
}
