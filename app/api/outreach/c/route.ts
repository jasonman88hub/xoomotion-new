import { NextResponse } from "next/server";
import { connection } from "next/server";
import { demoDestination, homeDestination, isPublicHttpUrl, parseClickKind, tokenMatches } from "@/lib/outreach/message";
import { getPrisma } from "@/lib/prisma";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const leadId = url.searchParams.get("lead") ?? "";
  const sendId = url.searchParams.get("send") ?? "";
  const token = url.searchParams.get("token") ?? "";
  const kind = parseClickKind(url.searchParams.get("kind"));
  const prisma = getPrisma();
  if (!prisma || !kind || !leadId || !sendId || !token) return new Response("Not found", { status: 404 });
  const send = await prisma.outreachSend.findUnique({ where: { id: sendId }, include: { campaign: true } });
  if (!send || send.leadId !== leadId || !tokenMatches(send.token, token)) return new Response("Not found", { status: 404 });
  if (kind === "home") {
    if (!send.clickedAt) await prisma.outreachSend.update({ where: { id: send.id }, data: { clickedAt: new Date() } });
    return NextResponse.redirect(homeDestination(leadId), 302);
  }
  if (!isPublicHttpUrl(send.campaign.demoVideoUrl)) return new Response("Not found", { status: 404 });
  if (!send.demoClickedAt) await prisma.outreachSend.update({ where: { id: send.id }, data: { demoClickedAt: new Date() } });
  return NextResponse.redirect(demoDestination(send.campaign.demoVideoUrl, leadId), 302);
}
