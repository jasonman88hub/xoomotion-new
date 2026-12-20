import { sendEmail } from "@/lib/email";
import { readEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { CONTACT_EMAIL } from "@/lib/site";

/** Admin inboxes for operational alerts. Never include reset or verify links. */
export async function adminAlertRecipients() {
  const recipients = new Set<string>();
  const extra = readEnv("ADMIN_ALERT_EMAIL");
  if (extra) {
    for (const part of extra.split(",")) {
      const email = part.trim().toLowerCase();
      if (email.includes("@")) recipients.add(email);
    }
  }
  const prisma = getPrisma();
  if (prisma) {
    const admins = await prisma.user.findMany({
      where: { role: { in: ["admin", "superadmin"] }, disabled: false },
      select: { email: true },
    });
    for (const admin of admins) {
      if (admin.email.includes("@")) recipients.add(admin.email.toLowerCase());
    }
  }
  if (recipients.size === 0) recipients.add(CONTACT_EMAIL);
  return [...recipients];
}

export async function notifyAdmins(subject: string, text: string) {
  const recipients = await adminAlertRecipients();
  for (const to of recipients) {
    await sendEmail({ to, subject, text }).catch(() => undefined);
  }
}
