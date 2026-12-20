import type { PrismaClient } from "@prisma/client";
import { adminNotifyRecipient, DEFAULT_ADMIN_NOTIFY_EMAIL } from "@/lib/admin-recipient";
import { sendEmail } from "@/lib/email";
import { getPlan } from "@/lib/pricing";
import { submittedStamp } from "@/lib/support/lead-mail";

export { adminNotifyRecipient, DEFAULT_ADMIN_NOTIFY_EMAIL };

export type AdminMail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
};

export type AdminMailSender = (mail: AdminMail) => Promise<boolean>;

export type PaidNotifyOrder = {
  id: string;
  email: string;
  planId: string;
  amount: number;
  currency: string;
  videosGranted: number;
  userId: string | null;
  status: string;
  paidAt: Date | null;
  stripeCheckoutSessionId: string | null;
};

export type InquiryNotifyFields = {
  source: "inquiry" | "lead";
  name: string;
  email: string;
  message: string;
  createdAt: Date;
  company?: string;
  phone?: string;
  topic?: string;
  cooperation?: string[];
  locale?: string;
  page?: string;
  reference?: string;
  conversationId?: string;
};

export function renderPaidCheckoutAdminMail(order: PaidNotifyOrder): { subject: string; text: string; html: string } {
  const creditsAdded = Boolean(order.userId);
  const pack = packLabel(order.planId);
  const amount = `${order.amount} ${order.currency.toUpperCase()} (${formatPaidAmount(order.amount, order.currency)})`;
  const when = submittedStamp(order.paidAt ?? new Date());
  const creditLine = creditsAdded
    ? String(order.videosGranted)
    : "0 — credits were not added because no matching account was found";
  const rows = [
    { label: "Buyer email", value: order.email },
    { label: "Pack", value: pack },
    { label: "Amount", value: amount },
    { label: "Currency", value: order.currency.toUpperCase() },
    { label: "Credits added", value: creditLine },
    { label: "Order id", value: order.id },
    { label: "Checkout session", value: order.stripeCheckoutSessionId || "—" },
    { label: "Time", value: when },
  ];
  const intro = creditsAdded
    ? "A visitor paid successfully and credits were added."
    : "A paid checkout arrived, but credits were not added because no matching account was found.";
  return layout({
    subject: creditsAdded
      ? `[XOOMOTION] Payment received — ${pack} — ${order.email}`
      : `[XOOMOTION] Payment recorded, credits not added — ${order.email}`,
    heading: creditsAdded ? "Payment received" : "Payment recorded without credits",
    intro,
    rows,
  });
}

export function renderInquiryAdminMail(input: InquiryNotifyFields): { subject: string; text: string; html: string } {
  const sourceLabel = input.source === "lead" ? "Contact / lead form" : "Support inquiry form";
  const rows = [
    { label: "Form", value: sourceLabel },
    { label: "Name", value: input.name },
    { label: "Email", value: input.email },
    { label: "Message", value: input.message },
    { label: "Company", value: input.company?.trim() || "—" },
    { label: "Phone", value: input.phone?.trim() || "—" },
    { label: "Topic", value: topicLabel(input.topic) },
    { label: "Cooperation", value: input.cooperation?.length ? input.cooperation.join("; ") : "—" },
    { label: "Locale", value: input.locale || "—" },
    { label: "Page", value: input.page || "—" },
    { label: "Reference", value: input.reference || "—" },
    { label: "Conversation", value: input.conversationId || "—" },
    { label: "Time", value: submittedStamp(input.createdAt) },
  ];
  return layout({
    subject: `[XOOMOTION] Inquiry from ${oneLine(input.name)} — ${input.email}`,
    heading: "New inquiry",
    intro: "A visitor submitted an inquiry form on XOOMOTION.",
    rows,
  });
}

export async function sendAdminMail(mail: AdminMail, send: AdminMailSender = defaultSend) {
  try {
    return await send(mail);
  } catch (error) {
    console.error("admin mail failed", error instanceof Error ? error.message : "error");
    return false;
  }
}

export async function notifyAdminInquiry(
  input: InquiryNotifyFields,
  deps: { send?: AdminMailSender; recipient?: () => string } = {},
) {
  const rendered = renderInquiryAdminMail(input);
  return sendAdminMail(
    {
      to: (deps.recipient ?? adminNotifyRecipient)(),
      replyTo: input.email,
      ...rendered,
    },
    deps.send ?? defaultSend,
  );
}

export async function notifyAdminPaidOrder(
  prisma: PrismaClient,
  orderId: string,
  deps: { send?: AdminMailSender; recipient?: () => string } = {},
) {
  try {
    const claimed = await prisma.order.updateMany({
      where: { id: orderId, status: "paid", adminPaidNotifiedAt: null },
      data: { adminPaidNotifiedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.status !== "paid") {
      await releasePaidNotifyClaim(prisma, orderId);
      return false;
    }
    const rendered = renderPaidCheckoutAdminMail(order);
    const sent = await sendAdminMail(
      {
        to: (deps.recipient ?? adminNotifyRecipient)(),
        replyTo: order.email,
        ...rendered,
      },
      deps.send ?? defaultSend,
    );
    if (!sent) await releasePaidNotifyClaim(prisma, orderId);
    return sent;
  } catch (error) {
    console.error("admin payment notify failed", error instanceof Error ? error.message : "error");
    await releasePaidNotifyClaim(prisma, orderId).catch(() => undefined);
    return false;
  }
}

export const UNMATCHED_ACCOUNT_ERROR = "Paid checkout has no matching account";

export async function notifyAdminUnmatchedCheckout(
  prisma: PrismaClient,
  input: {
    sessionId: string;
    email: string;
    planId: string;
    amount: number;
    currency: string;
    videos: number;
  },
  deps: { send?: AdminMailSender; recipient?: () => string } = {},
) {
  const claimId = `admin-unmatched:${input.sessionId}`;
  try {
    try {
      await prisma.stripeEvent.create({ data: { id: claimId, type: "admin.unmatched.notify" } });
    } catch {
      return false;
    }
    const rendered = renderPaidCheckoutAdminMail({
      id: "—",
      email: input.email,
      planId: input.planId,
      amount: input.amount,
      currency: input.currency,
      videosGranted: input.videos,
      userId: null,
      status: "paid",
      paidAt: new Date(),
      stripeCheckoutSessionId: input.sessionId,
    });
    const sent = await sendAdminMail(
      {
        to: (deps.recipient ?? adminNotifyRecipient)(),
        replyTo: input.email,
        ...rendered,
      },
      deps.send ?? defaultSend,
    );
    if (!sent) await prisma.stripeEvent.delete({ where: { id: claimId } }).catch(() => undefined);
    return sent;
  } catch (error) {
    console.error("admin unmatched payment notify failed", error instanceof Error ? error.message : "error");
    await prisma.stripeEvent.delete({ where: { id: claimId } }).catch(() => undefined);
    return false;
  }
}

export async function notifyAdminPaidCheckout(
  order: PaidNotifyOrder,
  deps: {
    claim: (orderId: string) => Promise<boolean>;
    release: (orderId: string) => Promise<void>;
    send?: AdminMailSender;
    recipient?: () => string;
  },
) {
  if (order.status !== "paid") return false;
  let claimed = false;
  try {
    claimed = await deps.claim(order.id);
    if (!claimed) return false;
    const rendered = renderPaidCheckoutAdminMail(order);
    const sent = await sendAdminMail(
      {
        to: (deps.recipient ?? adminNotifyRecipient)(),
        replyTo: order.email,
        ...rendered,
      },
      deps.send ?? defaultSend,
    );
    if (!sent) {
      await deps.release(order.id);
      return false;
    }
    return true;
  } catch (error) {
    console.error("admin payment notify failed", error instanceof Error ? error.message : "error");
    if (claimed) await deps.release(order.id).catch(() => undefined);
    return false;
  }
}

async function defaultSend(mail: AdminMail) {
  const result = await sendEmail({
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    replyTo: mail.replyTo,
  });
  return result.sent;
}

async function releasePaidNotifyClaim(prisma: PrismaClient, orderId: string) {
  await prisma.order.updateMany({
    where: { id: orderId, adminPaidNotifiedAt: { not: null } },
    data: { adminPaidNotifiedAt: null },
  });
}

function formatPaidAmount(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      currencyDisplay: "narrowSymbol",
    }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

function packLabel(planId: string) {
  const plan = getPlan(planId);
  return plan ? `${plan.id} (${plan.videos} videos)` : planId;
}

function topicLabel(topic: string | undefined) {
  switch (topic) {
    case "pricing":
      return "Pricing";
    case "product":
      return "Product";
    case "account":
      return "Account";
    case "other":
      return "Something else";
    case undefined:
    case "":
      return "—";
    default:
      return topic;
  }
}

function layout(input: { subject: string; heading: string; intro: string; rows: { label: string; value: string }[] }) {
  const table = input.rows
    .map(
      (row) => `<tr>
        <td valign="top" width="148" style="padding:8px 12px 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45;color:#64748b;">${esc(row.label)}</td>
        <td valign="top" style="padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;color:#0f172a;white-space:pre-wrap;">${esc(row.value)}</td>
      </tr>`,
    )
    .join("");
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${esc(input.subject)}</title></head>
<body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <h1 style="margin:0 0 12px;font-size:22px;">${esc(input.heading)}</h1>
  <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">${esc(input.intro)}</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${table}</table>
</body>
</html>`;
  const text = [input.heading, input.intro, "", ...input.rows.map((row) => `${row.label}: ${row.value}`)].join("\n");
  return { subject: input.subject, text, html };
}

function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function oneLine(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}
