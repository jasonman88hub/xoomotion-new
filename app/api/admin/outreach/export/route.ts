import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { outreachExportResponse } from "@/lib/outreach/api";

export async function GET(request: Request) {
  await connection();
  const user = await currentUser();
  return outreachExportResponse(user, request);
}
