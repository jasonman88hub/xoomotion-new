import { lookup } from "node:dns/promises";
import net from "node:net";

export class BlockedUrlError extends Error {
  constructor(message = "That address is not a public web page") {
    super(message);
  }
}

function v4ToInt(ip: string) {
  return ip.split(".").reduce((sum, part) => sum * 256 + Number(part), 0);
}

const privateV4: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

/** True for loopback, private, link-local, CGNAT, multicast and reserved addresses. */
export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const value = v4ToInt(ip);
    return privateV4.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
      return ((value & mask) >>> 0) === ((v4ToInt(base) & mask) >>> 0);
    });
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
    if (mapped) return isPrivateAddress(mapped[1]!);
    if (lower === "::" || lower === "::1") return true;
    if (/^f[cd]/.test(lower)) return true; // fc00::/7 unique local (Fly 6PN lives here)
    if (/^fe[89ab]/.test(lower)) return true; // fe80::/10 link local
    if (/^ff/.test(lower)) return true; // multicast
    return false;
  }
  return true;
}

/**
 * Only public http(s) pages may be fetched by the drafting step or screenshotted by
 * the render worker. Blocks localhost, *.internal (Fly private network), metadata
 * addresses and anything that resolves to a private range.
 */
export async function assertPublicHttpUrl(
  raw: string,
  resolve: (host: string) => Promise<Array<{ address: string }>> = (host) => lookup(host, { all: true }),
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError("That is not a valid web address");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new BlockedUrlError();
  if (url.username || url.password) throw new BlockedUrlError();
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new BlockedUrlError();
  }
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new BlockedUrlError();
    return url;
  }
  let addresses: Array<{ address: string }>;
  try {
    addresses = await resolve(host);
  } catch {
    throw new BlockedUrlError("That web address could not be found");
  }
  if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new BlockedUrlError();
  }
  return url;
}

/** Chromium may load data and about URLs. Every http(s) request, including redirects, must be public. */
export async function browserRequestAllowed(
  raw: string,
  resolve?: (host: string) => Promise<Array<{ address: string }>>,
): Promise<boolean> {
  if (raw.startsWith("data:") || raw.startsWith("blob:") || raw.startsWith("about:")) return true;
  try {
    await assertPublicHttpUrl(raw, resolve);
    return true;
  } catch {
    return false;
  }
}
