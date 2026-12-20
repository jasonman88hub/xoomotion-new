import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { outreachExportResponse } from "@/lib/outreach/api";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function GET(request: Request) {
  await connection();
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  return outreachExportResponse(user, request);
}
