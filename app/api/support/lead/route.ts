import { connection } from "next/server";
import { clientIp, consumeRate } from "@/lib/account-access";
import { sendEmail } from "@/lib/email";
import { acceptLead, LEAD_IP_LIMIT, LEAD_WINDOW_MS, leadNotifyRecipient } from "@/lib/support/lead";
import { createLead } from "@/lib/support/store";

export async function POST(request: Request) {
  await connection();
  const ip = clientIp((name) => request.headers.get(name));
  const allowed = await consumeRate(`support:lead:${ip}`, LEAD_IP_LIMIT, LEAD_WINDOW_MS);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await acceptLead(
    body,
    { ip, userAgent: request.headers.get("user-agent") ?? "", rateOk: allowed },
    {
      save: (row) =>
        createLead(row).then(() => undefined),
      recipient: leadNotifyRecipient,
      notify: async (mail) => {
        const sent = await sendEmail({
          to: mail.to,
          subject: mail.subject,
          text: mail.text,
          replyTo: mail.replyTo,
        });
        if (!sent.sent) throw new Error("Lead notification was not accepted");
      },
    },
  );
  return Response.json(result.body, { status: result.status });
}
