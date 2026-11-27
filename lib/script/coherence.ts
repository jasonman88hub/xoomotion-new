/**
 * A narration is one spoken piece. Connectors are occasional, not a prefix on every line.
 * The delivery gate rejects a list that starts most lines with So, Next, or Then.
 */

const EN_CONNECTOR = /^(so|next|then|also|likewise)\b|^more importantly\b|^for example\b/i;
const ZH_CONNECTOR = /^(所以|接下来|然后|同样|比如|更重要的是)/;

export function splitNarration(paragraph: string) {
  return paragraph
    .split(/\n+|(?<=[.!?。！？])\s+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0);
}

/** English lines keep Latin stops. A Chinese full stop on an English line is a bug. */
export function sanitizeNarration(line: string, language: string) {
  const text = line.replace(/\s+/g, " ").trim();
  if (language.startsWith("zh") || language === "ja" || language === "ko") {
    return text.replace(/\.\s*(?=$)/, "。");
  }
  return text.replace(/。/g, ".").replace(/，/g, ",").replace(/、/g, ", ").replace(/\.{2,}/g, ".");
}

export function leadingConnector(line: string, language: string) {
  const match = language.startsWith("zh") ? ZH_CONNECTOR.exec(line.trim()) : EN_CONNECTOR.exec(line.trim());
  return match?.[0]?.toLowerCase() ?? null;
}

export function isBrandClose(line: string) {
  return /dot com/i.test(line) && /learn more about|请访问|了解|see\b/i.test(line);
}

export function coherenceProblems(lines: string[], language: string) {
  const problems: string[] = [];
  const connectors = lines.map((line) => leadingConnector(line, language));
  const started = connectors.filter((item) => item != null).length;
  if (lines.length > 0 && started / lines.length > 1 / 3) {
    problems.push(`Too many lines start with a connector (${started} of ${lines.length}). Write them as one spoken paragraph.`);
  }
  connectors.forEach((connector, index) => {
    if (index === 0 && connector) problems.push("Line 1 is the hook. Do not start it with a connector.");
    if (index === lines.length - 1 && connector && isBrandClose(lines[index] ?? "")) {
      problems.push("The close names the brand and domain. Do not start it with a connector.");
    }
    if (connector && connector === connectors[index - 1]) {
      problems.push(`Line ${index + 1} repeats the connector "${connector}".`);
    }
    if (!language.startsWith("zh") && /。/.test(lines[index] ?? "")) {
      problems.push(`Line ${index + 1} ends with a Chinese full stop.`);
    }
    if (isBareOffer(lines[index] ?? "")) problems.push(`Line ${index + 1} is a fragment.`);
  });
  return problems;
}

function isBareOffer(line: string) {
  const bare = line.trim();
  return /^免费审计，无需信用卡。?$/.test(bare) || /^The audit is free, with no credit card\.?$/i.test(bare);
}
