import { connection } from "next/server";
import { clientIp, consumeRate } from "@/lib/account-access";
import { sendEmail } from "@/lib/email";
import { emailOrigin } from "@/lib/email-links";
import { acceptLead, LEAD_IP_LIMIT, LEAD_WINDOW_MS, leadNotifyRecipient } from "@/lib/support/lead";
import { createLead, markLeadMail } from "@/lib/support/store";

export async function POST(request: Request) {
  await connection();
  const ip = clientIp((name) => request.headers.get(name));
  const allowed = await consumeRate(`support:lead:${ip}`, LEAD_IP_LIMIT, LEAD_WINDOW_MS);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await acceptLead(
    body,
    { ip, userAgent: request.headers.get("user-agent") ?? "", rateOk: allowed },
    {
      origin: emailOrigin(),
      recipient: leadNotifyRecipient,
      save: async (row) => {
        const saved = await createLead(row);
        return { id: saved.id, createdAt: saved.createdAt, reference: saved.reference ?? "" };
      },
      deliver: async (mail) => {
        const sent = await sendEmail({
          to: mail.to,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
          replyTo: mail.replyTo,
        });
        return sent.sent;
      },
      record: (id, flags) => markLeadMail(id, flags).then(() => undefined),
    },
  );
  return Response.json(result.body, { status: result.status });
}
