const THAI = /[\u0E00-\u0E7F]/;
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

export function wrapCaption(text: string, maxChars: number, language?: string): string[] {
  const value = text.replace(/[ \t\n]+/g, " ").trim();
  if (!value) return [""];
  const limit = Math.max(1, Math.floor(maxChars));
  if (segmentKind(value, language)) return wrapSegments(value, limit, segmentLocale(language, value));
  return wrapSpaces(value, limit);
}

function segmentKind(text: string, language?: string): "thai" | "cjk" | null {
  const chars = [...text];
  if (chars.length === 0) return null;
  const thai = chars.filter((char) => THAI.test(char)).length;
  const cjk = chars.filter((char) => CJK.test(char)).length;
  if (thai > chars.length * 0.2 || (language === "th" && thai > 0)) return "thai";
  if (
    cjk > chars.length * 0.2 ||
    ((language === "zh-CN" || language === "zh-TW" || language === "ja" || language === "ko") && cjk > 0)
  ) {
    return "cjk";
  }
  return null;
}

function segmentLocale(language: string | undefined, text: string): string {
  if (language === "th" || THAI.test(text)) return "th";
  if (language === "ja" || /[\u3040-\u30ff]/.test(text)) return "ja";
  if (language === "ko" || /[\uac00-\ud7af]/.test(text)) return "ko";
  if (language === "zh-TW") return "zh-Hant";
  return "zh-Hans";
}

function wrapSpaces(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (word.length > maxChars) {
      if (current) lines.push(current);
      for (let index = 0; index < word.length; index += maxChars) {
        lines.push(word.slice(index, index + maxChars));
      }
      current = "";
      continue;
    }
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function wrapSegments(text: string, maxChars: number, locale: string): string[] {
  const parts = [...new Intl.Segmenter(locale, { granularity: "word" }).segment(text)].map((part) => part.segment);
  const lines: string[] = [];
  let current = "";
  for (const part of parts) {
    if (part.trim().length > maxChars) {
      if (current.trim()) lines.push(current.trim());
      const chunk = part.trim();
      for (let index = 0; index < chunk.length; index += maxChars) {
        lines.push(chunk.slice(index, index + maxChars));
      }
      current = "";
      continue;
    }
    if ((current + part).trim().length > maxChars && current.trim()) {
      lines.push(current.trim());
      current = part.trimStart();
    } else {
      current += part;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.length > 0 ? lines : [""];
}
