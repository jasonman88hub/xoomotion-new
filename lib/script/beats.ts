import { durationBand } from "@/lib/duration";
import { LONG_SCENE_SECONDS } from "@/lib/long-video";
import { brandName, classifyCopy, contentCallToAction, isFileTitle, sourceText, type CopyTypeId } from "@/lib/script/copy-type";
import type { DraftInput, PageOutline, VideoLanguage, VideoScript } from "@/lib/script/types";

export type BeatPlan = {
  id: string;
  name: string;
  seconds: number;
  unit: "words" | "chars";
  budget: number;
  facts: string[];
};

type BeatDef = { id: string; name: string; seconds: number; hints: string[] };

const beatsFor: Record<CopyTypeId, BeatDef[]> = {
  product: [
    { id: "pain", name: "Pain", seconds: 8, hints: ["problem", "struggle", "lose", "hard", "without", "skip", "fading", "痛", "问题"] },
    { id: "old-way", name: "Old way", seconds: 7, hints: ["seo", "manual", "before", "used to", "搜索"] },
    { id: "reveal", name: "Brand reveal", seconds: 7, hints: ["is a", "platform", "平台", "服务"] },
    { id: "feature-1", name: "Feature", seconds: 8, hints: ["audit", "feature", "审计", "功能"] },
    { id: "feature-2", name: "Feature", seconds: 9, hints: ["content", "strategy", "内容", "策略"] },
    { id: "feature-3", name: "Feature", seconds: 9, hints: ["monitor", "distribute", "监测", "分发"] },
    { id: "proof", name: "Proof", seconds: 6, hints: ["percent", "%", "trusted", "since", "2000", "14"] },
    { id: "close", name: "Close", seconds: 6, hints: ["sign", "start", "http", "注册", "免费"] },
  ],
  marketplace: [
    { id: "desire", name: "Shopper moment", seconds: 6, hints: ["shop", "need", "price", "价格"] },
    { id: "store", name: "What the store is", seconds: 8, hints: ["marketplace", "wholesale", "商城"] },
    { id: "reason-1", name: "Reason to buy", seconds: 9, hints: ["range", "category", "品类"] },
    { id: "reason-2", name: "Reason to buy", seconds: 9, hints: ["shipping", "return", "配送"] },
    { id: "reason-3", name: "Reason to buy", seconds: 8, hints: ["payment", "trust", "支付"] },
    { id: "how", name: "How to buy", seconds: 12, hints: ["cart", "order", "checkout", "购物"] },
    { id: "close", name: "Close", seconds: 8, hints: ["http", "shop now"] },
  ],
  "brand-story": [
    { id: "world", name: "The world", seconds: 10, hints: ["believe", "world", "相信"] },
    { id: "belief", name: "Belief", seconds: 10, hints: ["mission", "founded", "使命"] },
    { id: "action", name: "Belief in action", seconds: 22, hints: ["build", "make", "做"] },
    { id: "change", name: "The change", seconds: 10, hints: ["people", "change", "改变"] },
    { id: "close", name: "Close", seconds: 8, hints: ["join", "http"] },
  ],
  company: [
    { id: "identity", name: "Identity", seconds: 8, hints: ["is a", "founded", "公司"] },
    { id: "work", name: "What they do", seconds: 12, hints: ["serve", "business", "业务"] },
    { id: "scale", name: "Scale", seconds: 18, hints: ["office", "client", "certif", "客户"] },
    { id: "difference", name: "Difference", seconds: 12, hints: ["different", "how we", "不同"] },
    { id: "close", name: "Close", seconds: 10, hints: ["contact", "partner", "http"] },
  ],
  pitch: [
    { id: "purpose", name: "Purpose", seconds: 6, hints: ["purpose", "we will", "目标"] },
    { id: "problem", name: "Problem", seconds: 10, hints: ["problem", "lose", "paperwork", "问题", "文书"] },
    { id: "solution", name: "Solution", seconds: 10, hints: ["solution", "screen", "方案", "屏幕"] },
    { id: "why-now", name: "Why now", seconds: 8, hints: ["why now", "region", "rule", "规则"] },
    { id: "traction", name: "Traction", seconds: 12, hints: ["traction", "pilot", "percent", "%", "试点", "42"] },
    { id: "team", name: "Team or plan", seconds: 8, hints: ["team", "timeline", "团队"] },
    { id: "ask", name: "The ask", seconds: 6, hints: ["ask", "seed", "融资"] },
  ],
  process: [
    { id: "result", name: "End result", seconds: 8, hints: ["result", "you get", "结果"] },
    { id: "overview", name: "Overview", seconds: 6, hints: ["step", "works", "步骤"] },
    { id: "step-1", name: "Step", seconds: 12, hints: ["first", "step 1", "第一步"] },
    { id: "step-2", name: "Step", seconds: 12, hints: ["then", "step 2", "第二"] },
    { id: "step-3", name: "Step", seconds: 12, hints: ["finally", "step 3", "第三"] },
    { id: "close", name: "Close", seconds: 10, hints: ["next", "http"] },
  ],
  tutorial: [
    { id: "result", name: "End result", seconds: 6, hints: ["by the end", "you can", "publish", "能够"] },
    { id: "prepare", name: "Before you start", seconds: 6, hints: ["need", "browser", "admin", "需要"] },
    { id: "step-1", name: "Step 1", seconds: 10, hints: ["step 1", "creates", "第一步"] },
    { id: "step-2", name: "Step 2", seconds: 10, hints: ["step 2", "invite", "第二"] },
    { id: "step-3", name: "Step 3", seconds: 10, hints: ["step 3", "review", "第三"] },
    { id: "step-4", name: "Step 4", seconds: 10, hints: ["step 4", "export", "第四"] },
    { id: "warning", name: "Warning", seconds: 4, hints: ["warning", "do not", "警告"] },
    { id: "close", name: "Close", seconds: 4, hints: ["guide", "help"] },
  ],
  education: [
    { id: "question", name: "Question", seconds: 8, hints: ["why", "what", "为什么"] },
    { id: "definition", name: "Definition", seconds: 10, hints: ["means", "定义"] },
    { id: "idea-1", name: "Key idea", seconds: 9, hints: ["example", "例如"] },
    { id: "idea-2", name: "Key idea", seconds: 9, hints: ["because", "因为"] },
    { id: "idea-3", name: "Key idea", seconds: 9, hints: ["think", "理解"] },
    { id: "takeaway", name: "Takeaway", seconds: 9, hints: ["remember", "记住"] },
    { id: "close", name: "Close", seconds: 6, hints: ["learn", "http"] },
  ],
  report: [
    { id: "finding", name: "Headline finding", seconds: 8, hints: ["percent", "%", "found", "发现"] },
    { id: "context", name: "Context", seconds: 8, hints: ["survey", "sample", "year", "调查"] },
    { id: "point-1", name: "Point", seconds: 10, hints: ["finding", "洞察"] },
    { id: "point-2", name: "Point", seconds: 10, hints: ["rose", "grew", "上升"] },
    { id: "point-3", name: "Point", seconds: 8, hints: ["team", "country", "国家"] },
    { id: "so-what", name: "So what", seconds: 8, hints: ["means", "意味着"] },
    { id: "close", name: "Close", seconds: 8, hints: ["read", "http"] },
  ],
  "case-study": [
    { id: "who", name: "Customer", seconds: 8, hints: ["customer", "客户"] },
    { id: "challenge", name: "Challenge", seconds: 12, hints: ["challenge", "before", "挑战"] },
    { id: "bridge", name: "What they did", seconds: 16, hints: ["used", "使用"] },
    { id: "results", name: "Results", seconds: 14, hints: ["result", "percent", "%", "结果"] },
    { id: "close", name: "Close", seconds: 10, hints: ["you can", "http"] },
  ],
  launch: [
    { id: "news", name: "The news", seconds: 6, hints: ["introducing", "new", "发布"] },
    { id: "why", name: "Why it matters", seconds: 10, hints: ["before", "hard", "以前"] },
    { id: "new-1", name: "What's new", seconds: 10, hints: ["now", "feature", "新"] },
    { id: "new-2", name: "What's new", seconds: 9, hints: ["also", "同时"] },
    { id: "new-3", name: "What's new", seconds: 9, hints: ["includes", "包括"] },
    { id: "when", name: "Availability", seconds: 8, hints: ["available", "today", "今天"] },
    { id: "close", name: "Close", seconds: 8, hints: ["try", "http"] },
  ],
  place: [
    { id: "scene", name: "Scene", seconds: 8, hints: ["morning", "wake", "景色"] },
    { id: "where", name: "Where", seconds: 8, hints: ["located", "位于"] },
    { id: "highlight-1", name: "Highlight", seconds: 10, hints: ["view", "room", "景观"] },
    { id: "highlight-2", name: "Highlight", seconds: 9, hints: ["nearby", "附近"] },
    { id: "highlight-3", name: "Highlight", seconds: 9, hints: ["amenit", "设施"] },
    { id: "practical", name: "Practical", seconds: 8, hints: ["book", "price", "预订"] },
    { id: "close", name: "Close", seconds: 8, hints: ["http"] },
  ],
  event: [
    { id: "what", name: "What and when", seconds: 6, hints: ["join", "date", "活动"] },
    { id: "why", name: "Why attend", seconds: 10, hints: ["benefit", "learn", "收获"] },
    { id: "highlight-1", name: "Highlight", seconds: 9, hints: ["speaker", "嘉宾"] },
    { id: "highlight-2", name: "Highlight", seconds: 9, hints: ["session", "议程"] },
    { id: "highlight-3", name: "Highlight", seconds: 8, hints: ["prize", "奖"] },
    { id: "practical", name: "Practical", seconds: 10, hints: ["online", "free", "免费"] },
    { id: "close", name: "Close", seconds: 8, hints: ["register", "http", "注册"] },
  ],
  recruitment: [
    { id: "mission", name: "Mission", seconds: 8, hints: ["mission", "impact", "使命"] },
    { id: "team", name: "The team", seconds: 12, hints: ["team", "build", "团队"] },
    { id: "culture", name: "Culture", seconds: 20, hints: ["culture", "work", "文化"] },
    { id: "benefits", name: "Benefits", seconds: 12, hints: ["benefit", "growth", "福利"] },
    { id: "close", name: "Close", seconds: 8, hints: ["hiring", "role", "http", "招聘"] },
  ],
  "public-info": [
    { id: "who", name: "Who this is for", seconds: 8, hints: ["if you", "如果"] },
    { id: "fact", name: "Key fact", seconds: 12, hints: ["means", "rule", "规定"] },
    { id: "do-1", name: "What to do", seconds: 8, hints: ["check", "检查"] },
    { id: "do-2", name: "What to do", seconds: 8, hints: ["apply", "申请"] },
    { id: "do-3", name: "What to do", seconds: 8, hints: ["call", "联系"] },
    { id: "help", name: "Where to get help", seconds: 8, hints: ["official", "官网"] },
    { id: "close", name: "Close", seconds: 8, hints: ["http", "donate"] },
  ],
  overview: [
    { id: "what", name: "What this is", seconds: 8, hints: ["is a", "是"] },
    { id: "who", name: "Who it is for", seconds: 10, hints: ["for", "you", "你"] },
    { id: "point-1", name: "Main point", seconds: 10, hints: ["first", "首先"] },
    { id: "point-2", name: "Main point", seconds: 10, hints: ["also", "同时"] },
    { id: "point-3", name: "Main point", seconds: 10, hints: ["以及"] },
    { id: "close", name: "Close", seconds: 12, hints: ["http", "more"] },
  ],
};

export function budgetFor(language: VideoLanguage, seconds: number) {
  if (language === "zh-CN" || language === "zh-TW") return { unit: "chars" as const, count: Math.max(12, Math.round(seconds * 4)) };
  if (language === "ja") return { unit: "chars" as const, count: Math.max(16, Math.round(seconds * 7)) };
  if (language === "ko") return { unit: "chars" as const, count: Math.max(12, Math.round(seconds * 5)) };
  if (language === "th") return { unit: "chars" as const, count: Math.max(16, Math.round(seconds * 12)) };
  return { unit: "words" as const, count: Math.max(8, Math.round(seconds * 2.4)) };
}

export function measureNarration(language: VideoLanguage, text: string) {
  if (language === "zh-CN" || language === "zh-TW" || language === "ja" || language === "ko" || language === "th") {
    return [...text.replace(/\s+/g, "")].length;
  }
  return text.split(/\s+/).filter(Boolean).length;
}

export function spokenDomain(url: string) {
  if (!/^https?:\/\//i.test(url)) return "";
  try {
    return new URL(url).hostname.replace(/^www\./i, "").split(".").filter(Boolean).join(" dot ");
  } catch {
    return "";
  }
}

export function buildBeatPlan(input: DraftInput): BeatPlan[] {
  const primary = classifyCopy(input.outline).primary;
  const scale = durationBand(input.maxSeconds ?? 60).targetMax / 60;
  const lines = sourceSentences(input.outline);
  const used = new Set<string>();
  const buckets = (beatsFor[primary] ?? beatsFor.overview).map((def) => {
    const facts = lines
      .filter((line) => !used.has(line) && def.hints.some((hint) => line.toLowerCase().includes(hint.toLowerCase())))
      .slice(0, 2);
    for (const fact of facts) used.add(fact);
    return { def, facts };
  });
  const rest = lines.filter((line) => !used.has(line));
  const filled = buckets.filter((bucket) => bucket.facts.length > 0 && bucket.def.id !== "close");
  const empty = buckets.filter((bucket) => bucket.facts.length === 0 && bucket.def.id !== "close");
  if (rest.length >= empty.length && empty.length > 0) {
    empty.forEach((bucket, index) => {
      const fact = rest[index];
      if (fact) bucket.facts.push(fact);
    });
    rest.slice(empty.length).forEach((line, index) => {
      const bucket = buckets.filter((item) => item.def.id !== "close")[index % Math.max(1, buckets.length - 1)];
      bucket?.facts.push(line);
    });
  } else if (filled.length > 0) {
    rest.forEach((line, index) => filled[index % filled.length]?.facts.push(line));
  }
  const close = buckets.find((bucket) => bucket.def.id === "close");
  if (close && close.facts.length === 0) {
    const domain = spokenDomain(input.outline.url);
    const brand = brandName(input.outline);
    if (domain && brand) close.facts.push(`${brand} at ${domain}`);
    else if (brand) close.facts.push(brand);
    else {
      const cta = contentCallToAction(input.outline);
      if (cta) close.facts.push(cta);
    }
  }
  const planned = buckets
    .filter((bucket) => bucket.facts.length > 0)
    .map((bucket) => {
      const seconds = Math.max(4, Math.round(bucket.def.seconds * scale));
      const budget = budgetFor(input.language, seconds);
      return {
        id: bucket.def.id,
        name: bucket.def.name,
        seconds,
        unit: budget.unit,
        budget: budget.count,
        facts: bucket.facts.slice(0, 3),
      };
    });
  if (durationBand(input.maxSeconds ?? 60).allowedMax <= 120) return planned;
  return planned.flatMap((beat) => splitLongBeat(beat, input.language));
}

/** A long target keeps the copy type and splits each beat into ~8s scenes with a word budget. */
function splitLongBeat(beat: BeatPlan, language: VideoLanguage): BeatPlan[] {
  const parts = Math.max(1, Math.round(beat.seconds / LONG_SCENE_SECONDS));
  if (parts === 1) return [beat];
  const seconds = Math.max(4, Math.round(beat.seconds / parts));
  return Array.from({ length: parts }, (_, index) => {
    const budget = budgetFor(language, seconds);
    return {
      id: `${beat.id}-${index + 1}`,
      name: beat.name,
      seconds,
      unit: budget.unit,
      budget: budget.count,
      facts: beat.facts,
    };
  });
}

export function sourceCoverage(input: DraftInput) {
  const target = durationBand(input.maxSeconds ?? 60).targetMin;
  const plan = buildBeatPlan(input).filter((beat) => beat.id !== "close");
  const beatSeconds = plan.reduce((sum, beat) => sum + beat.seconds, 0);
  const facts = new Set(plan.flatMap((beat) => beat.facts));
  const thin = beatSeconds < target || facts.size < 3;
  const reason = thin
    ? `${facts.size} usable facts cover ${beatSeconds}s of beats, under ${target}s.`
    : `${facts.size} usable facts cover ${beatSeconds}s of beats, enough for ${target}s.`;
  return { thin, factCount: facts.size, beatSeconds, target, reason };
}

export function beatShortfalls(input: DraftInput, script: VideoScript) {
  const plan = buildBeatPlan(input);
  const groups = groupScenes(plan, script);
  const spoken = script.scenes.map((scene) => scene.narration).join(" ");
  const notes: string[] = [];
  for (const beat of plan) {
    const text = (groups.get(beat.id) ?? []).join(" ");
    const measured = measureNarration(input.language, text);
    const gap = beat.budget - measured;
    const tolerance = beat.unit === "words" ? 4 : 6;
    if (gap >= tolerance) {
      const unused = beat.facts.filter((fact) => !factSpoken(fact, spoken, input.language));
      const place = (unused.length > 0 ? unused : beat.facts).join(" | ");
      notes.push(
        `Beat "${beat.name}" is ${measured} ${beat.unit}, budget ${beat.budget} ${beat.unit} (short by ${gap}). Place these unused source facts in this beat and do not invent: ${place}`,
      );
    }
  }
  return notes;
}

export function closePlan(outline: PageOutline) {
  const brand = brandName(outline);
  const domain = spokenDomain(outline.url);
  if (domain && brand) return { source: "brand-domain" as const, text: `${brand} at ${domain}` };
  if (brand) return { source: "content-brand" as const, text: brand };
  return { source: "content-cta" as const, text: contentCallToAction(outline) };
}

export function ensureClose(script: VideoScript, outline: PageOutline): VideoScript {
  const brand = brandName(outline);
  const domain = spokenDomain(outline.url);
  const scenes = script.scenes.map((scene) => ({ ...scene }));
  const last = scenes.at(-1);
  if (!last) return script;
  if (!domain) return ensureDocumentClose(script, outline, scenes, last, brand);
  let narration = last.narration;
  const raw = domain.replace(/ dot /g, ".");
  if (raw && !narration.toLowerCase().includes(domain.toLowerCase())) {
    const pattern = new RegExp(raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig");
    narration = narration.replace(pattern, domain);
  }
  const hasBrand = brand ? mentionsBrand(narration, brand, domain) : true;
  const hasDomain = narration.toLowerCase().includes(domain.toLowerCase());
  if (hasBrand && hasDomain) {
    if (narration === last.narration) return script;
    scenes[scenes.length - 1] = { ...last, narration, beat: last.beat ?? "close" };
    return { ...script, scenes };
  }
  scenes.push({
    id: "close",
    narration: closeNarration(script.language, brand || outline.title, domain),
    caption: brand || domain,
    focusText: brand || domain,
    zoom: false,
    beat: "close",
  });
  return { ...script, scenes };
}

function ensureDocumentClose(
  script: VideoScript,
  outline: PageOutline,
  scenes: VideoScript["scenes"],
  last: VideoScript["scenes"][number],
  brand: string,
) {
  if (!isBareFileTitle(last.narration, outline) && (!brand || mentionsBrand(last.narration, brand, ""))) return script;
  const narration = brand ? closeNarration(script.language, brand, "") : documentCloseLine(script, outline);
  if (!narration) {
    if (scenes.length > 1 && isBareFileTitle(last.narration, outline)) {
      return { ...script, scenes: scenes.slice(0, -1) };
    }
    return script;
  }
  const next = scenes.map((scene, index) => (index === scenes.length - 1 ? { ...scene, narration, beat: scene.beat ?? "close" } : scene));
  return { ...script, scenes: next };
}

function documentCloseLine(script: VideoScript, outline: PageOutline) {
  if (script.language === "en") return contentCallToAction(outline);
  const previous = script.scenes.at(-2)?.narration ?? "";
  if (previous && !isBareFileTitle(previous, outline)) return "";
  return contentCallToAction(outline);
}

function isBareFileTitle(narration: string, outline: PageOutline) {
  const text = narration.replace(/[.!?。]+$/g, "").trim();
  if (isFileTitle(outline, text)) return true;
  const stem = text.toLowerCase();
  return narration.split(/\s+/).filter(Boolean).length <= 4 && isFileTitle(outline, stem);
}

function mentionsBrand(narration: string, brand: string, domain: string) {
  const stripped = domain ? narration.replace(new RegExp(escapeRegExp(domain), "ig"), " ") : narration;
  return stripped.toLowerCase().includes(brand.toLowerCase());
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function closeNarration(language: VideoLanguage, brand: string, domain: string) {
  if (language === "zh-CN" || language === "zh-TW") {
    const gap = /^[A-Za-z]/.test(brand) ? " " : "";
    return domain ? `了解${gap}${brand}，${domain}。` : `${brand}。`;
  }
  return domain ? `See ${brand} at ${domain}.` : `${brand}.`;
}

export function scriptRuleFailure(script: VideoScript, outline: PageOutline) {
  const spoken = script.scenes.map((scene) => scene.narration).join(" ");
  const source = sourceText(outline);
  const fileName = spoken.match(/\S*\.(?:pptx|docx|pdf|ppt|doc|txt)\b/i)?.[0];
  if (fileName && !source.toLowerCase().includes(fileName.toLowerCase())) return "The narration speaks a file name.";
  if (/\b(invented here|fixture|source says|placeholder)\b/i.test(spoken)) return "The narration includes meta text.";
  const numbersSource = source.replace(/,/g, "");
  const numbers = spoken.replace(/,/g, "").match(/\b\d{2,}\b/g) ?? [];
  const invented = numbers.filter((number) => !numbersSource.includes(number));
  if (invented.length > 0) return `The narration uses a number that is not in the source (${invented[0]}).`;
  return null;
}

function factSpoken(fact: string, spoken: string, language: VideoLanguage) {
  if (language === "zh-CN" || language === "zh-TW" || language === "ja" || language === "ko" || language === "th") return false;
  const words = fact.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  if (words.length === 0) return spoken.toLowerCase().includes(fact.toLowerCase().slice(0, 24));
  const hay = spoken.toLowerCase();
  const hit = words.filter((word) => hay.includes(word)).length;
  return hit / words.length >= 0.85;
}

function sourceSentences(outline: PageOutline) {
  return sourceText(outline)
    .split(/\n+|(?<=[.!?。])\s+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 12 && (line.match(/,/g) ?? []).length < 4)
    .filter((line, index, all) => all.findIndex((item) => item.toLowerCase() === line.toLowerCase()) === index)
    .slice(0, 40);
}

function groupScenes(plan: BeatPlan[], script: VideoScript) {
  const groups = new Map<string, string[]>();
  const known = new Set(plan.map((beat) => beat.id));
  const untagged: string[] = [];
  for (const scene of script.scenes) {
    const beat = scene.beat && known.has(scene.beat) ? scene.beat : known.has(scene.id) ? scene.id : "";
    if (!beat) {
      untagged.push(scene.narration);
      continue;
    }
    groups.set(beat, [...(groups.get(beat) ?? []), scene.narration]);
  }
  const open = plan.filter((beat) => !(groups.get(beat.id)?.length));
  untagged.forEach((narration, index) => {
    const beat = open[index] ?? plan[Math.min(index, plan.length - 1)];
    if (!beat) return;
    groups.set(beat.id, [...(groups.get(beat.id) ?? []), narration]);
  });
  return groups;
}
