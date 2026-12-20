import { readEnv } from "@/lib/env";

/** Default administrator inbox for payment and inquiry alerts. An address is not a secret. */
export const DEFAULT_ADMIN_NOTIFY_EMAIL = "jasonman88@gmail.com";

/**
 * Administrator alerts go to the hardcoded inbox unless ADMIN_ALERT_EMAIL is set.
 * LEAD_NOTIFY_EMAIL is not used here: that variable is the older cooperation inbox.
 */
export function adminNotifyRecipient() {
  const override = firstAdminAlertAddress(readEnv("ADMIN_ALERT_EMAIL"));
  return override ?? DEFAULT_ADMIN_NOTIFY_EMAIL;
}

function firstAdminAlertAddress(value: string | undefined) {
  if (!value) return undefined;
  for (const part of value.split(",")) {
    const email = part.trim();
    if (email.includes("@")) return email;
  }
  return undefined;
}
