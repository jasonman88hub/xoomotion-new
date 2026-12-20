import { connection } from "next/server";
import { clientIp, consumeRate } from "@/lib/account-access";
import { INQUIRY_IP_LIMIT, INQUIRY_WINDOW_MS } from "@/lib/support/inquiry";
import { acceptInquiry } from "@/lib/support/inquiry-submit";
import { createInquiry } from "@/lib/support/store";

export async function POST(request: Request) {
  await connection();
  const allowed = await consumeRate(`support:inquiry:${clientIp((name) => request.headers.get(name))}`, INQUIRY_IP_LIMIT, INQUIRY_WINDOW_MS);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await acceptInquiry(body, { rateOk: allowed }, {
    save: async (row) => {
      const saved = await createInquiry(row);
      return {
        id: saved.id,
        reference: saved.reference,
        createdAt: saved.createdAt,
        name: saved.name,
        email: saved.email,
        company: saved.company,
        topic: saved.topic,
        message: saved.message,
        locale: saved.locale,
        page: saved.page,
        conversationId: saved.conversationId,
      };
    },
  });
  return Response.json(result.body, { status: result.status });
}
