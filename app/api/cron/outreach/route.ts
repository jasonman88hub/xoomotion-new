import { connection } from "next/server";
import { pruneRateHits } from "@/lib/account-access";
import { tokenMatches } from "@/lib/outreach/message";
import { processOutreachTick } from "@/lib/outreach/process";
import { readEnv } from "@/lib/env";

function authorized(request: Request) {
  const secret = readEnv("CRON_SECRET");
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const alternate = request.headers.get("x-cron-secret") ?? "";
  return tokenMatches(secret, bearer) || tokenMatches(secret, alternate);
}

async function run(request: Request) {
  await connection();
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const rateHitsRemoved = await pruneRateHits();
  const result = await processOutreachTick(undefined, { domains: 3, sends: 5 });
  return Response.json({ ...result, rateHitsRemoved });
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
