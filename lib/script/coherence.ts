/**
 * Spoken glue between grounded facts. The words are connectives, not new claims.
 * One rewrite is enough: the delivery gate rejects a script that is still a list.
 */

const ZH_LEAD = ["所以，", "接下来，", "更重要的是，", "比如，", "同样，", "然后，"] as const;
const EN_LEAD = ["So, ", "Next, ", "More importantly, ", "For example, ", "Likewise, ", "Then, "] as const;

export function coherenceProblems(lines: string[], language: string) {
  const zh = language.startsWith("zh");
  const problems: string[] = [];
  let proofCount = 0;
  lines.forEach((line, index) => {
    if (isBareOffer(line)) problems.push(`Line ${index + 1} is a fragment.`);
    if (index > 0 && !connects(line, zh)) problems.push(`Line ${index + 1} does not follow the previous line.`);
    if (!isProofLine(line)) return;
    proofCount += 1;
    const lead = proofCount === 1 ? (zh ? "比如，" : "For example, ") : zh ? "同样，" : "Likewise, ";
    if (!startsWith(line, lead)) problems.push(`Line ${index + 1} ${proofCount === 1 ? "starts a case without a lead-in." : "stacks a case without a connector."}`);
  });
  return problems;
}

/** One pass. Lines that already connect are left alone. */
export function connectNarration(lines: string[], language: string) {
  const zh = language.startsWith("zh");
  let proofCount = 0;
  let howCount = 0;
  return lines.map((raw, index) => {
    const line = expandOffer(raw.trim());
    if (index === 0 || startsWithTransition(line, zh)) return line;
    if (isClose(line)) return joinLead(zh ? "所以，" : "So, ", line);
    if (isProofLine(line)) {
      proofCount += 1;
      const lead = proofCount === 1 ? (zh ? "比如，" : "For example, ") : zh ? "同样，" : "Likewise, ";
      return joinLead(lead, line);
    }
    const lead = leadFor(line, zh, howCount);
      if (/自建站|site builder|全程托管|fully managed|18\+/i.test(line)) howCount += 1;
    return joinLead(lead, line);
  });
}

export function ensureCoherence(lines: string[], language: string) {
  if (coherenceProblems(lines, language).length === 0) return lines;
  return connectNarration(lines, language);
}

function connects(line: string, zh: boolean) {
  return startsWithTransition(line, zh);
}

function startsWithTransition(line: string, zh: boolean) {
  const leads = zh ? ZH_LEAD : EN_LEAD;
  return leads.some((lead) => line.startsWith(lead));
}

function startsWith(line: string, lead: string) {
  return line.startsWith(lead);
}

function isBareOffer(line: string) {
  const bare = line.trim();
  return /^免费审计，无需信用卡。?$/.test(bare) || /^The audit is free, with no credit card\.?$/i.test(bare);
}

function expandOffer(line: string) {
  if (/^免费审计，无需信用卡。?$/.test(line)) return "这次审计是免费的，而且无需信用卡。";
  if (/^The audit is free, with no credit card\.?$/i.test(line)) return "the audit is free, with no credit card.";
  return line;
}

function isProofLine(line: string) {
  const fourteen = /14/.test(line) && /前三|top\s*3|top three/i.test(line);
  const fifteen = /15/.test(line) && /周浦|zhoupu/i.test(line);
  return fourteen || fifteen;
}

function isClose(line: string) {
  return /dot com/i.test(line) && /了解|see\b/i.test(line);
}

function leadFor(line: string, zh: boolean, howCount: number) {
  if (/零点击|zero-click/i.test(line)) return zh ? "所以，" : "So, ";
  if (/免费|审计|audit|credit card|10 大|10 major|chatgpt/i.test(line)) return zh ? "接下来，" : "Next, ";
  if (/自建站|site builder|全程托管|fully managed|18\+/i.test(line)) {
    if (howCount === 0) return zh ? "更重要的是，" : "More importantly, ";
    return zh ? "然后，" : "Then, ";
  }
  return zh ? "接下来，" : "Next, ";
}

function joinLead(lead: string, line: string) {
  const body = /^(The|In|A|An|You|When|One|Our|It|This|From|See)\b/.test(line) && lead.endsWith(", ")
    ? `${line.charAt(0).toLowerCase()}${line.slice(1)}`
    : line;
  const text = `${lead}${body}`;
  if (lead.startsWith("So") || lead.startsWith("Next") || lead.startsWith("More") || lead.startsWith("For") || lead.startsWith("Likewise")) {
    return /[.!?]$/.test(text) ? text : `${text}.`;
  }
  return /[。！？]$/.test(text) ? text : `${text}。`;
}
