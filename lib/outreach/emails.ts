const FREE_WEBMAIL = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.co.jp",
  "ymail.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "gmx.com",
  "gmx.net",
  "gmx.de",
  "mail.com",
  "yandex.com",
  "yandex.ru",
  "qq.com",
  "163.com",
  "126.com",
  "yeah.net",
  "foxmail.com",
  "sina.com",
  "sohu.com",
  "naver.com",
  "daum.net",
  "hanmail.net",
]);

const BLOCKED_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "domain.com",
  "email.com",
  "yourdomain.com",
  "sentry.io",
  "wixpress.com",
  "schema.org",
  "w3.org",
  "myshopify.com",
  "godaddy.com",
]);

const BAD_TLD = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "css", "js", "map", "woff", "woff2", "ico"]);

const SKIP_LOCAL = new Set(["noreply", "no-reply", "donotreply", "do-not-reply", "mailer-daemon", "postmaster"]);

const EMAIL = /\b[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z]{2,24})+\b/gi;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function emailDomain(email: string) {
  const at = email.lastIndexOf("@");
  return at >= 0 ? email.slice(at + 1) : "";
}

export function isFreeWebmail(email: string) {
  return FREE_WEBMAIL.has(emailDomain(normalizeEmail(email)));
}

export function deobfuscateEmails(value: string) {
  return value
    .replace(/&#0*64;|&#x0*40;|&commat;/gi, "@")
    .replace(/&#0*46;|&#x0*2e;|&period;/gi, ".")
    .replace(/\s*[\[({]\s*at\s*[\])}]\s*/gi, "@")
    .replace(/\s*[\[({]\s*dot\s*[\])}]\s*/gi, ".");
}

function visibleText(html: string) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
}

function acceptable(email: string) {
  const normalized = normalizeEmail(email);
  const domain = emailDomain(normalized);
  const local = normalized.slice(0, normalized.length - domain.length - 1);
  const tld = domain.slice(domain.lastIndexOf(".") + 1);
  if (!domain || !local || local.length > 64 || domain.length > 253) return false;
  if (SKIP_LOCAL.has(local)) return false;
  if (BAD_TLD.has(tld)) return false;
  if (BLOCKED_DOMAINS.has(domain)) return false;
  if (domain.endsWith(".wixpress.com") || domain.endsWith(".sentry.io")) return false;
  if (local.includes("..") || domain.includes("..")) return false;
  return true;
}

function add(found: Set<string>, value: string) {
  const email = normalizeEmail(value);
  if (acceptable(email)) found.add(email);
}

export function extractEmails(html: string) {
  const found = new Set<string>();
  const source = visibleText(html);
  for (const match of source.matchAll(/mailto:([^"'?\s>]+)/gi)) {
    const raw = match[1] ?? "";
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    add(found, decoded);
  }
  const text = deobfuscateEmails(source);
  for (const match of text.matchAll(EMAIL)) add(found, match[0]);
  return [...found];
}

export function keepBusinessEmails(emails: string[], flagPersonal: boolean) {
  if (flagPersonal) return emails;
  return emails.filter((email) => !isFreeWebmail(email));
}
