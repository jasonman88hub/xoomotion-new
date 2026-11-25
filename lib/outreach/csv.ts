import { csvCell } from "@/lib/orders";
import { emailDomain, isFreeWebmail, normalizeEmail } from "@/lib/outreach/emails";

export type LeadCsvRow = {
  email: string;
  company: string;
  domain: string;
  sourceUrl: string;
  title: string;
  snippet: string;
  personal: boolean;
};

const HEADER = new Set(["email", "company", "domain", "sourceurl", "source", "title", "snippet", "url"]);

function splitCsvLine(line: string) {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else current += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") {
      cells.push(current.trim());
      current = "";
    } else current += char;
  }
  cells.push(current.trim());
  return cells;
}

function companyFromDomain(domain: string) {
  const label = domain.split(".")[0] ?? domain;
  if (!label) return domain;
  return label.slice(0, 1).toUpperCase() + label.slice(1);
}

export function parseLeadCsv(text: string): LeadCsvRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const first = splitCsvLine(lines[0] ?? "");
  const headered = first.some((cell) => HEADER.has(cell.toLowerCase().replace(/\s+/g, "")));
  const keys = headered ? first.map((cell) => cell.toLowerCase().replace(/\s+/g, "")) : [];
  const body = headered ? lines.slice(1) : lines;
  const rows: LeadCsvRow[] = [];
  const seen = new Set<string>();
  for (const line of body) {
    const cells = splitCsvLine(line);
    const pick = (name: string, index: number) => {
      if (!headered) return cells[index] ?? "";
      const at = keys.indexOf(name);
      return at >= 0 ? (cells[at] ?? "") : "";
    };
    const emailCell = headered ? pick("email", 0) : (cells.find((cell) => cell.includes("@")) ?? cells[0] ?? "");
    const email = normalizeEmail(emailCell);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || seen.has(email)) continue;
    seen.add(email);
    const domain = (pick("domain", 2) || emailDomain(email)).toLowerCase().replace(/^www\./, "");
    const source = pick("sourceurl", 3) || pick("source", 3) || pick("url", 3) || `https://${domain}`;
    rows.push({
      email,
      company: (pick("company", 1) || companyFromDomain(domain)).slice(0, 160),
      domain: domain.slice(0, 253),
      sourceUrl: source.slice(0, 500),
      title: pick("title", 4).slice(0, 200),
      snippet: pick("snippet", 5).slice(0, 400),
      personal: isFreeWebmail(email),
    });
  }
  return rows;
}

export function leadsToCsv(
  rows: {
    company: string;
    domain: string;
    email: string;
    sourceUrl: string;
    title: string;
    snippet: string;
    status: string;
    personal: boolean;
    mxOk: boolean | null;
  }[],
) {
  const header = ["company", "domain", "email", "sourceUrl", "title", "snippet", "status", "personal", "mxOk"];
  const lines = rows.map((row) =>
    [row.company, row.domain, row.email, row.sourceUrl, row.title, row.snippet, row.status, row.personal ? "true" : "false", row.mxOk == null ? "" : row.mxOk ? "true" : "false"]
      .map((value) => csvCell(value))
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}
