import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { customersCsv, loadCustomerRows } from "@/lib/customers";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale } from "@/lib/locales";
import { isAdmin } from "@/lib/roles";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function GET(request: Request) {
  await connection();
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  if (!user || !isAdmin(user)) return new Response("Forbidden", { status: 403 });
  const url = new URL(request.url);
  const rawLocale = url.searchParams.get("locale") ?? "en";
  const locale = isLocale(rawLocale) ? rawLocale : "en";
  const unknown = getDictionary(locale).admin.locationUnknown;
  const rows = await loadCustomerRows(
    {
      q: url.searchParams.get("q") ?? undefined,
      country: url.searchParams.get("country") ?? undefined,
      place: url.searchParams.get("place") ?? undefined,
      from: parseDay(url.searchParams.get("from"), false),
      to: parseDay(url.searchParams.get("to"), true),
    },
    unknown,
  );
  return new Response(customersCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=customers.csv",
    },
  });
}

function parseDay(value: string | null, end: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return end ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999)) : new Date(Date.UTC(year, month - 1, day));
}
