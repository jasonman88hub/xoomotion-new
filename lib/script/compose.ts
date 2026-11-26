import { estimateNarrationSeconds } from "@/lib/duration";
import { speakForTts } from "@/lib/pronunciation";
import type { DraftInput, NarrationStyle, VideoLanguage, VideoScript } from "@/lib/script/types";

const NOISE =
  /^(home|menu|about|about us|contact|contact us|log ?in|sign ?in|sign ?up|register|blog|careers|privacy|privacy policy|terms|terms of service|cookies?|cookie policy|accept all|subscribe|follow us|all rights reserved|copyright|search|skip to content|facebook|twitter|linkedin|instagram|首页|登录|注册|关于我们|联系我们|隐私政策|服务条款|订阅|关注我们)$/i;

type Beat = "hook" | "problem" | "product" | "benefit" | "proof" | "cta";

const frames: Record<
  VideoLanguage,
  {
    hook: Record<NarrationStyle, (name: string, fact: string) => string>;
    problem: string;
    product: (name: string) => string;
    benefit: (fact: string) => string;
    proof: (fact: string) => string;
    proofFallback: string;
    cta: (place: string) => string;
    captions: Record<Beat, string>;
  }
> = {
  en: {
    hook: {
      professional: (name, fact) => joinName(name, fact, "is"),
      friendly: (name, fact) => `Meet ${name}. ${clause(fact)}`,
      storytelling: (name, fact) => `Picture ${name}. ${clause(fact)}`,
    },
    problem: "The usual way still takes too long.",
    product: (name) => `This is ${name}.`,
    benefit: (fact) => sentence(fact),
    proof: (fact) => sentence(fact),
    proofFallback: "The details are on the page.",
    cta: (place) => `Start at ${place}.`,
    captions: { hook: "The idea", problem: "The problem", product: "The product", benefit: "A benefit", proof: "The proof", cta: "Start here" },
  },
  "zh-CN": {
    hook: {
      professional: (name, fact) => `${name}。${short(fact, 18)}`,
      friendly: (name, fact) => `来看${name}。${short(fact, 18)}`,
      storytelling: (name, fact) => `故事从${name}开始。${short(fact, 12)}`,
    },
    problem: "常见做法还是太慢。",
    product: (name) => `这就是${name}。`,
    benefit: (fact) => `${short(fact, 24)}。`,
    proof: (fact) => `${short(fact, 24)}。`,
    proofFallback: "细节都在页面上。",
    cta: (place) => `打开 ${place}。`,
    captions: { hook: "一句话", problem: "问题", product: "这个产品", benefit: "一个好处", proof: "证据", cta: "现在打开" },
  },
  "zh-TW": {
    hook: {
      professional: (name, fact) => `${name}。${short(fact, 18)}`,
      friendly: (name, fact) => `來看看${name}。${short(fact, 18)}`,
      storytelling: (name, fact) => `故事從${name}開始。${short(fact, 12)}`,
    },
    problem: "常見做法還是太慢。",
    product: (name) => `這就是${name}。`,
    benefit: (fact) => `${short(fact, 24)}。`,
    proof: (fact) => `${short(fact, 24)}。`,
    proofFallback: "細節都在頁面上。",
    cta: (place) => `打開 ${place}。`,
    captions: { hook: "一句話", problem: "問題", product: "這個產品", benefit: "一個好處", proof: "證據", cta: "現在打開" },
  },
  ja: {
    hook: {
      professional: (name) => `${name}の短い要点です。`,
      friendly: (name) => `${name}を短く紹介します。`,
      storytelling: (name) => `${name}の短い話です。`,
    },
    problem: "いつものやり方は、まだ時間がかかります。",
    product: (name) => `これが${name}です。`,
    benefit: (fact) => `${short(fact, 28)}。`,
    proof: (fact) => `${short(fact, 28)}。`,
    proofFallback: "詳細はページにあります。",
    cta: (place) => `${place} を開いてください。`,
    captions: { hook: "要点", problem: "課題", product: "製品", benefit: "利点", proof: "根拠", cta: "ここから" },
  },
  ko: {
    hook: {
      professional: (name) => `${name}를 짧게 설명합니다.`,
      friendly: (name) => `${name}를 쉽게 소개합니다.`,
      storytelling: (name) => `${name}의 짧은 이야기입니다.`,
    },
    problem: "평범한 방법은 아직도 오래 걸립니다.",
    product: (name) => `이것이 ${name}입니다.`,
    benefit: (fact) => `${short(fact, 28)}.`,
    proof: (fact) => `${short(fact, 28)}.`,
    proofFallback: "자세한 내용은 페이지에 있습니다.",
    cta: (place) => `${place} 에서 시작하세요.`,
    captions: { hook: "핵심", problem: "문제", product: "제품", benefit: "장점", proof: "근거", cta: "시작" },
  },
  th: {
    hook: {
      professional: (name) => `${name} คือคำตอบสั้น ๆ`,
      friendly: (name) => `มาดู ${name} แบบสั้น ๆ`,
      storytelling: (name) => `เรื่องของ ${name} เริ่มตรงนี้`,
    },
    problem: "วิธีเดิมยังช้าอยู่",
    product: (name) => `นี่คือ ${name}`,
    benefit: (fact) => short(fact, 40),
    proof: (fact) => short(fact, 40),
    proofFallback: "รายละเอียดอยู่บนหน้าเว็บ",
    cta: (place) => `เริ่มที่ ${place}`,
    captions: { hook: "ใจความ", problem: "ปัญหา", product: "ผลิตภัณฑ์", benefit: "ประโยชน์", proof: "หลักฐาน", cta: "เริ่มที่นี่" },
  },
  vi: {
    hook: {
      professional: (name) => `Đây là ${name}.`,
      friendly: (name) => `Đây, gặp ${name}.`,
      storytelling: (name) => `Đây là câu chuyện ${name}.`,
    },
    problem: "Cách cũ vẫn mất quá nhiều thời gian.",
    product: (name) => `Đây là ${name}.`,
    benefit: (fact) => sentence(fact),
    proof: (fact) => sentence(fact),
    proofFallback: "Chi tiết nằm trên trang.",
    cta: (place) => `Bắt đầu tại ${place}.`,
    captions: { hook: "Ý chính", problem: "Vấn đề", product: "Sản phẩm", benefit: "Lợi ích", proof: "Bằng chứng", cta: "Bắt đầu" },
  },
  es: {
    hook: {
      professional: (name, fact) => joinName(name, fact, "es"),
      friendly: (name, fact) => `Te presento ${name}. ${clause(fact)}`,
      storytelling: (name, fact) => `Imagina ${name}. ${clause(fact)}`,
    },
    problem: "La forma de siempre sigue tardando demasiado.",
    product: (name) => `Esto es ${name}.`,
    benefit: (fact) => sentence(fact),
    proof: (fact) => sentence(fact),
    proofFallback: "Los detalles están en la página.",
    cta: (place) => `Empieza en ${place}.`,
    captions: { hook: "La idea", problem: "El problema", product: "El producto", benefit: "Un beneficio", proof: "La prueba", cta: "Empieza" },
  },
  pt: {
    hook: {
      professional: (name, fact) => joinName(name, fact, "é"),
      friendly: (name, fact) => `Conheça ${name}. ${clause(fact)}`,
      storytelling: (name, fact) => `Imagine ${name}. ${clause(fact)}`,
    },
    problem: "O jeito antigo ainda demora demais.",
    product: (name) => `Isto é ${name}.`,
    benefit: (fact) => sentence(fact),
    proof: (fact) => sentence(fact),
    proofFallback: "Os detalhes estão na página.",
    cta: (place) => `Comece em ${place}.`,
    captions: { hook: "A ideia", problem: "O problema", product: "O produto", benefit: "Um benefício", proof: "A prova", cta: "Comece" },
  },
  ar: {
    hook: {
      professional: (name) => `هذا ${name}.`,
      friendly: (name) => `تعرّف على ${name}.`,
      storytelling: (name) => `تخيل ${name}.`,
    },
    problem: "الطريقة المعتادة ما زالت بطيئة.",
    product: (name) => `هذا هو ${name}.`,
    benefit: (fact) => sentence(fact),
    proof: (fact) => sentence(fact),
    proofFallback: "التفاصيل على الصفحة.",
    cta: (place) => `ابدأ من ${place}.`,
    captions: { hook: "الفكرة", problem: "المشكلة", product: "المنتج", benefit: "فائدة", proof: "الدليل", cta: "ابدأ" },
  },
  ru: {
    hook: {
      professional: (name, fact) => joinName(name, fact, "—"),
      friendly: (name, fact) => `Знакомьтесь, ${name}. ${clause(fact)}`,
      storytelling: (name, fact) => `Представьте ${name}. ${clause(fact)}`,
    },
    problem: "Обычный способ всё ещё занимает слишком много времени.",
    product: (name) => `Это ${name}.`,
    benefit: (fact) => sentence(fact),
    proof: (fact) => sentence(fact),
    proofFallback: "Подробности на странице.",
    cta: (place) => `Начните на ${place}.`,
    captions: { hook: "Идея", problem: "Проблема", product: "Продукт", benefit: "Польза", proof: "Доказательство", cta: "Начать" },
  },
  sv: {
    hook: {
      professional: (name, fact) => joinName(name, fact, "är"),
      friendly: (name, fact) => `Möt ${name}. ${clause(fact)}`,
      storytelling: (name, fact) => `Föreställ dig ${name}. ${clause(fact)}`,
    },
    problem: "Det vanliga sättet tar fortfarande för lång tid.",
    product: (name) => `Det här är ${name}.`,
    benefit: (fact) => sentence(fact),
    proof: (fact) => sentence(fact),
    proofFallback: "Detaljerna finns på sidan.",
    cta: (place) => `Börja på ${place}.`,
    captions: { hook: "Idén", problem: "Problemet", product: "Produkten", benefit: "En fördel", proof: "Beviset", cta: "Börja" },
  },
};

/** One explainer from a page, a deck, or a document. Customers do not edit it. */
export function composeExplainer(input: DraftInput): VideoScript {
  const language = input.language;
  const style = input.style ?? "professional";
  const copy = frames[language];
  const name = productName(input.outline.title);
  const banned = new Set(input.outline.headings.map(keyOf));
  const sentences = sourceSentences(input.outline);
  const proofFact = sentences.find(isProof);
  const benefits = sentences.filter((line) => line !== proofFact).slice(0, 3);
  const fact = sentences[0] || input.outline.description || name;
  const place = spokenPlace(input.outline.url);
  const maxSeconds = input.maxSeconds ?? 60;
  const planned: { beat: Beat; narration: string }[] = [
    { beat: "hook", narration: firstSentence(fitHook(copy.hook[style](name, fact), language)) },
    { beat: "problem", narration: copy.problem },
    { beat: "product", narration: copy.product(name) },
    ...benefits.map((benefit) => ({ beat: "benefit" as const, narration: copy.benefit(benefit) })),
    { beat: "proof", narration: proofFact ? copy.proof(proofFact) : copy.proofFallback },
    { beat: "cta", narration: copy.cta(place) },
  ];
  const scenes = trimToLimit(planned, language, maxSeconds).map((item, index) => ({
    id: `scene-${index + 1}`,
    narration: item.narration,
    caption: captionFor(item.beat, item.narration, language, banned, copy.captions[item.beat]),
    focusText: name,
    highlightSelector: item.beat === "cta" ? "#cta, h1" : "h1, h2",
    slideIndex: input.sourceType === "upload" ? Math.min(index, Math.max((input.slideCount ?? 1) - 1, 0)) : undefined,
    zoom: item.beat !== "cta",
  }));
  return {
    title: name,
    language,
    scenes,
    endCard: {
      headline: copy.captions.cta,
      url: input.outline.url,
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
}

/** Spoken form. Captions and the stored narration keep the brand spelling. */
export function narrationSpoken(text: string) {
  return speakForTts(text);
}

function fitHook(text: string, language: VideoLanguage) {
  let line = firstSentence(text);
  const words = line.split(/\s+/);
  while (estimateNarrationSeconds(line) > 5 && words.length > 2) {
    words.pop();
    line = sentence(words.join(" "));
  }
  if (estimateNarrationSeconds(line) > 5) line = firstSentence(frames[language].hook.professional(productName(line), ""));
  return line;
}

function trimToLimit(planned: { beat: Beat; narration: string }[], language: VideoLanguage, maxSeconds: number) {
  const unique: { beat: Beat; narration: string }[] = [];
  const seen = new Set<string>();
  for (const item of planned) {
    const narration = sentence(item.narration);
    const key = keyOf(narration);
    if (!narration || seen.has(key)) continue;
    if (key.length > 12 && [...seen].some((prev) => prev.includes(key) || key.includes(prev))) continue;
    seen.add(key);
    unique.push({ beat: item.beat, narration });
  }
  const required = new Set<Beat>(["hook", "product", "cta"]);
  while (spokenSeconds(unique) > maxSeconds && unique.length > 3) {
    const drop = unique.findIndex((item, index) => index > 0 && index < unique.length - 1 && !required.has(item.beat));
    if (drop < 0) break;
    unique.splice(drop, 1);
  }
  if (!unique.some((item) => item.beat === "cta")) {
    unique.push({ beat: "cta", narration: frames[language].cta("the page") });
  }
  return unique;
}

function spokenSeconds(scenes: { narration: string }[]) {
  const spoken = scenes.reduce((sum, scene) => sum + estimateNarrationSeconds(scene.narration) + 0.35, 0);
  return spoken + 2.5;
}

export function sourceSentences(outline: DraftInput["outline"]) {
  const raw = [outline.description, ...outline.headings].flatMap(splitSentences);
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const line of raw) {
    if (isNoise(line) || isFragment(line)) continue;
    const key = keyOf(line);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(line);
  }
  return kept;
}

function isNoise(value: string) {
  return NOISE.test(value.replace(/[.!?。]+$/g, "").trim());
}

function isFragment(value: string) {
  const text = value.trim();
  if (text.length < 12) return true;
  const words = text.split(/\s+/).filter(Boolean);
  return words.length <= 3 && !/[.!?。]/.test(text) && !/\d/.test(text);
}

function isProof(value: string) {
  return /\d|%|customer|trusted|award|since 20|客户|获奖|用户/i.test(value);
}

function splitSentences(value: string) {
  return value
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?。])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 2);
}

function productName(title: string) {
  const head = title.split(/[|–—]/)[0]?.trim() || title.trim();
  return head.split(/\s+/).slice(0, 8).join(" ") || "This";
}

function spokenPlace(url: string) {
  if (/^https?:\/\//i.test(url)) {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch {
      return url;
    }
  }
  return url.replace(/\s+/g, " ").trim() || "the page";
}

function joinName(name: string, fact: string, verb: string) {
  const detail = clause(fact);
  if (!detail || keyOf(detail) === keyOf(name)) return `${name}.`;
  if (detail.toLowerCase().startsWith(name.toLowerCase())) return sentence(detail);
  return sentence(`${name} ${verb} ${detail.charAt(0).toLowerCase()}${detail.slice(1)}`);
}

function clause(value: string) {
  return value.replace(/\s+/g, " ").trim().replace(/[.!?。]+$/g, "");
}

function sentence(value: string) {
  const text = clause(value);
  if (!text) return "";
  return /[.!?。]$/.test(value.trim()) ? value.trim() : `${text}.`;
}

function firstSentence(value: string) {
  return splitSentences(sentence(value))[0] ?? sentence(value);
}

function short(value: string, max: number) {
  const text = clause(value);
  return [...text].slice(0, max).join("");
}

function captionFor(beat: Beat, narration: string, language: VideoLanguage, banned: Set<string>, fallback: string) {
  const candidate = beat === "benefit" || beat === "proof" ? captionClip(narration, language) : fallback;
  if (!candidate || banned.has(keyOf(candidate)) || isFragment(candidate)) return fallback;
  return captionClip(candidate, language);
}

export function captionClip(value: string, language: VideoLanguage) {
  const text = clause(value);
  if (language === "zh-CN" || language === "zh-TW" || language === "ja" || language === "ko" || language === "th") {
    return [...text].slice(0, 16).join("") || text;
  }
  return text.split(/\s+/).filter(Boolean).slice(0, 8).join(" ");
}

function keyOf(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}
