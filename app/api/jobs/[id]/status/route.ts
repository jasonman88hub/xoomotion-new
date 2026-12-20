import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await currentUser();
  if (!user) return Response.json({ error: "signin" }, { status: 401 });
  const prisma = getPrisma();
  if (!prisma) return Response.json({ error: "config" }, { status: 503 });
  const { id } = await context.params;
  const job = await prisma.job.findFirst({
    where: { id, userId: user.id },
    select: { status: true, progress: true },
  });
  if (!job) return Response.json({ error: "missing" }, { status: 404 });
  return Response.json({ status: job.status, progress: job.progress });
}
