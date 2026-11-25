import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
blocked.addSubnet("0.0.0.0", 8, "ipv4");
blocked.addSubnet("10.0.0.0", 8, "ipv4");
blocked.addSubnet("100.64.0.0", 10, "ipv4");
blocked.addSubnet("127.0.0.0", 8, "ipv4");
blocked.addSubnet("169.254.0.0", 16, "ipv4");
blocked.addSubnet("172.16.0.0", 12, "ipv4");
blocked.addSubnet("192.0.2.0", 24, "ipv4");
blocked.addSubnet("192.168.0.0", 16, "ipv4");
blocked.addSubnet("198.18.0.0", 15, "ipv4");
blocked.addSubnet("198.51.100.0", 24, "ipv4");
blocked.addSubnet("203.0.113.0", 24, "ipv4");
blocked.addSubnet("224.0.0.0", 4, "ipv4");
blocked.addAddress("::", "ipv6");
blocked.addAddress("::1", "ipv6");
blocked.addSubnet("fc00::", 7, "ipv6");
blocked.addSubnet("fe80::", 10, "ipv6");

const BANNED_HOST = /^(localhost|.*\.localhost|.*\.local|metadata\.google\.internal)$/i;

export function ipBlocked(ip: string) {
  const family = isIP(ip);
  if (family !== 4 && family !== 6) return true;
  return blocked.check(ip, family === 6 ? "ipv6" : "ipv4");
}

export async function isReachablePublicUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || BANNED_HOST.test(host)) return false;
  if (isIP(host)) return !ipBlocked(host);
  try {
    const records = await lookup(host, { all: true, verbatim: true });
    return records.length > 0 && records.every((record) => !ipBlocked(record.address));
  } catch {
    return false;
  }
}

export type FetchedPage = { status: number; body: string; contentType: string };

export async function fetchPublicText(url: string, timeoutMs: number, fetchImpl: typeof fetch = fetch): Promise<FetchedPage | null> {
  let current = url;
  for (let hop = 0; hop < 3; hop += 1) {
    if (!(await isReachablePublicUrl(current))) return null;
    let response: Response;
    try {
      response = await fetchImpl(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          "user-agent": "XOOMOTIONOutreach/1.0 (+https://xoomotion.com)",
          accept: "text/html,application/xhtml+xml,text/plain;q=0.9",
        },
      });
    } catch {
      return null;
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      try {
        current = new URL(location, current).toString();
      } catch {
        return null;
      }
      continue;
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok) return { status: response.status, body: "", contentType };
    if (contentType && !/html|text\/plain|xml/i.test(contentType)) return { status: response.status, body: "", contentType };
    const body = (await response.text()).slice(0, 800_000);
    return { status: response.status, body, contentType };
  }
  return null;
}
