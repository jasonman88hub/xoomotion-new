import { currentUser } from "@/lib/auth";
import { ordersCsv, orderWhere, parseOrderFilters, type OrderQuery } from "@/lib/orders";
import { getPrisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/roles";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function GET(request: Request) {
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  if (!user) return new Response("Sign in required", { status: 401 });
  if (!isAdmin(user)) return new Response("Admin only", { status: 403 });
  const prisma = getPrisma();
  if (!prisma) return new Response("Database is not configured", { status: 503 });
  const url = new URL(request.url);
  const query: OrderQuery = {
    status: url.searchParams.get("status") ?? undefined,
    pack: url.searchParams.get("pack") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    q: url.searchParams.get("q") ?? undefined,
  };
  const orders = await prisma.order.findMany({
    where: orderWhere(parseOrderFilters(query)),
    orderBy: { createdAt: "desc" },
  });
  const body = ordersCsv(orders);
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=\"xoomotion-orders.csv\"",
    },
  });
}
