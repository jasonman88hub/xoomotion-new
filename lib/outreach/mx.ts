import { resolveMx } from "node:dns/promises";

export async function domainHasMx(domain: string) {
  const host = domain.trim().toLowerCase().replace(/\.$/, "");
  if (!host || host.includes("..") || !host.includes(".")) return false;
  try {
    const records = await resolveMx(host);
    return records.some((record) => Boolean(record.exchange) && record.exchange !== ".");
  } catch {
    return false;
  }
}
