import { sendAdminFailureEmail, sendVideoFailedEmail } from "@/lib/email";
import { readEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";

/** Sends the failure email once per job. A worker retry finds the flag already set. */
export async function notifyJobFailed(jobId: string, creditRefunded: boolean) {
  try {
    const prisma = getPrisma();
    if (!prisma) return;
    const claimed = await prisma.job.updateMany({
      where: { id: jobId, failureEmailSent: false },
      data: { failureEmailSent: true },
    });
    if (claimed.count !== 1) return;
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: { user: { select: { email: true } } },
    });
    if (job?.user.email) {
      const sent = await sendVideoFailedEmail({
        to: job.user.email,
        title: job.title,
        jobId: job.id,
        locale: job.uiLocale,
        creditRefunded,
      }).catch(() => ({ sent: false as const }));
      if (!sent.sent) {
        await prisma.job.updateMany({ where: { id: jobId }, data: { failureEmailSent: false } }).catch(() => undefined);
      }
    }
    if (job) {
      const reason = job.error ?? "";
      for (const to of await adminAlertRecipients()) {
        await sendAdminFailureEmail({
          to,
          title: job.title,
          jobId: job.id,
          reason,
          creditRefunded,
        }).catch(() => undefined);
      }
    }
  } catch {
    // A missing column or a mail outage must not replace the render error.
  }
}

async function adminAlertRecipients() {
  const recipients = new Set<string>();
  const extra = readEnv("ADMIN_ALERT_EMAIL");
  if (extra) {
    for (const part of extra.split(",")) {
      const email = part.trim();
      if (email.includes("@")) recipients.add(email);
    }
  }
  const prisma = getPrisma();
  if (!prisma) return [...recipients];
  const admins = await prisma.user.findMany({
    where: { role: { in: ["admin", "superadmin"] }, disabled: false },
    select: { email: true },
  });
  for (const admin of admins) {
    if (admin.email.includes("@")) recipients.add(admin.email);
  }
  return [...recipients];
}
