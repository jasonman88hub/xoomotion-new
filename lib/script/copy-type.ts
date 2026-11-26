import type { PageOutline } from "@/lib/script/types";

export const copyTypeIds = [
  "product",
  "marketplace",
  "brand-story",
  "company",
  "pitch",
  "process",
  "tutorial",
  "education",
  "report",
  "case-study",
  "launch",
  "place",
  "event",
  "recruitment",
  "public-info",
  "overview",
] as const;

export type CopyTypeId = (typeof copyTypeIds)[number];

export type CopyClassification = {
  primary: CopyTypeId;
  secondary?: CopyTypeId;
  coreMessage: string;
};

const signalPatterns: Record<Exclude<CopyTypeId, "overview">, RegExp> = {
  product: /\b(features?|how it works|pricing|get started|try free|book a demo|integrations?|faq)\b/gi,
  marketplace: /\b(shop now|add to cart|shopping cart|\bcart\b|shipping|returns|new arrivals|wholesale|marketplace|product grid|seller|buyer)\b/gi,
  "brand-story": /\b(our story|our mission|why we exist|our values|founder|manifesto)\b/gi,
  company: /\b(about us|who we are|founded|headquarters|offices|certifications?|our clients|business units)\b/gi,
  pitch: /\b(problem|solution|why now|tam|sam|business model|traction|the ask|proposal|scope|timeline|budget|deliverables|roadmap)\b/gi,
  process: /\b(how it works|step\s*[1-9]|our method|our process|flow diagram|architecture)\b/gi,
  tutorial: /\b(how to|getting started|step\s*[1-9]|sop|warning|onboarding|compliance)\b/gi,
  education: /\b(course|lesson|module|learning objectives?|syllabus|chapter)\b/gi,
  report: /\b(findings|key insights|executive summary|survey|white paper)\b|year[- ]over[- ]year/gi,
  "case-study": /\b(case study|customer story|testimonial|before and after|the challenge|the results)\b/gi,
  launch: /\b(introducing|now available|coming soon|release notes|press release|what'?s new)\b/gi,
  place: /\b(itinerary|itineraries|destination|book now|schedule a viewing|floor plan|amenities|hotel)\b/gi,
  event: /\b(register|tickets?|speakers?|agenda|webinar|expo|venue)\b/gi,
  recruitment: /\b(careers|join us|open roles|life at|internship|we'?re hiring)\b/gi,
  "public-info": /\b(what you need to know|eligibility|symptoms|donate|get involved|awareness|hotline)\b/gi,
};

const seriousPattern =
  /\b(hospital|medical|symptom|diagnosis|legal|lawsuit|attorney|finance|investment|securities|safety|hazard|government|eligibility|policy)\b/i;

export function sourceText(outline: PageOutline) {
  return [outline.title, outline.description, ...outline.headings, ...(outline.capture ?? [])].join("\n");
}

export function isSeriousSource(outline: PageOutline) {
  return seriousPattern.test(sourceText(outline));
}

export function classifyCopy(outline: PageOutline): CopyClassification {
  const text = sourceText(outline);
  const scores = new Map<CopyTypeId, number>();
  for (const id of copyTypeIds) scores.set(id, 0);
  const reportText = text.replace(/\b(?:free|my|your)\s+reports?\b/gi, " ").replace(/免费报告/g, " ");
  for (const id of Object.keys(signalPatterns) as Array<Exclude<CopyTypeId, "overview">>) {
    const hits = (id === "report" ? reportText : text).match(signalPatterns[id]);
    scores.set(id, hits?.length ?? 0);
  }
  const ranked = copyTypeIds
    .filter((id) => id !== "overview")
    .map((id) => ({ id, score: scores.get(id) ?? 0 }))
    .sort((a, b) => b.score - a.score || copyTypeIds.indexOf(a.id) - copyTypeIds.indexOf(b.id));
  const top = ranked[0];
  const next = ranked[1];
  const product = scores.get("product") ?? 0;
  const story = scores.get("brand-story") ?? 0;
  const pitch = scores.get("pitch") ?? 0;
  const report = scores.get("report") ?? 0;
  const marketplace = scores.get("marketplace") ?? 0;

  let primary: CopyTypeId = top && top.score > 0 ? top.id : "overview";
  let secondary: CopyTypeId | undefined =
    next && next.score >= 2 && next.id !== primary && next.score * 2 >= (top?.score ?? 0) ? next.id : undefined;

  if (pitch > 0 && report > 0 && pitch >= report && pitch >= marketplace) {
    primary = "pitch";
    secondary = "report";
  } else if (product > 0 && story > 0 && product >= story && product >= marketplace && primary !== "pitch") {
    primary = "product";
    secondary = "brand-story";
  }
  if (secondary === primary) secondary = undefined;

  return {
    primary,
    ...(secondary ? { secondary } : {}),
    coreMessage: coreMessage(primary, outline),
  };
}

const sectionLabel =
  /^(problem|solution|why now|market|traction|team|the ask|ask|findings|agenda|thank you|introduction|overview|summary|step\s*\d+|warning|before you start)$/i;

/**
 * A company or product named on the page or in the content.
 * A file name, or a generic document title such as Seed deck or Setup guide, is not a brand.
 */
export function brandName(outline: PageOutline) {
  const site = outline.siteName?.trim();
  if (site && !sectionLabel.test(site) && !isFileTitle(outline, site)) return clipName(site);
  const claimed = claimedBrand(outline);
  if (claimed) return claimed;
  const titled = outline.title.split(/[|–—]/)[0]?.trim() ?? "";
  const web = /^https?:\/\//i.test(outline.url);
  if (web && titled && !sectionLabel.test(titled) && !isUploadName(titled) && !isFileTitle(outline, titled)) return clipName(titled);
  return "";
}

/** True when the text is a file stem or a generic document title, not a brand. */
export function isFileTitle(outline: PageOutline, value: string) {
  const text = value.replace(/[.!?。]+$/g, "").trim();
  if (!text) return false;
  const stem = fileStem(outline.url);
  if (stem && stem.toLowerCase() === text.toLowerCase()) return true;
  if (/^(seed deck|setup guide|launch deck|work report|getting started|how to get started)$/i.test(text)) return true;
  return /^(overview|introduction|summary|document|presentation|notes|guide|deck|report)$/i.test(text);
}

/** A closing line taken from the content when the source has no https domain and no brand. */
export function contentCallToAction(outline: PageOutline) {
  const lines = sourceLines(outline).filter((line) => !isFileTitle(outline, line) && !sectionLabel.test(line));
  const preferred =
    lines.find((line) => /\b(the ask is|seed round|by the end you can)\b/i.test(line)) ??
    lines.find((line) => /\b(you can publish|publish the|ships in|book a|sign up|get started|register)\b/i.test(line));
  const picked = preferred ?? [...lines].reverse().find((line) => line.length > 20) ?? lines[0] ?? "";
  const text = stripEnd(picked);
  return text ? `${text}.` : "";
}

function coreMessage(type: CopyTypeId, outline: PageOutline) {
  const name = brandName(outline);
  const lines = sourceLines(outline);
  const identity = name
    ? lines.find((line) => {
        const sentence = firstClause(line);
        return (
          sentence.length >= 12 &&
          sentence.length <= 90 &&
          new RegExp(`^${escapeRegExp(name)}\\b`, "i").test(sentence) &&
          (/\bis\b/i.test(sentence) || sentence.includes("是"))
        );
      })
    : undefined;
  const task = lines.find((line) => /by the end|you can|you'll be able/i.test(line));
  const finding = lines.find((line) => /\d|%|percent/i.test(line));
  const promise = lines.find((line) => /\b(price|prices|shipping|returns|shop)\b/i.test(line));
  const pain = lines.find((line) => /\b(problem is|lose|losing|paperwork|struggle)\b/i.test(line) && !sectionLabel.test(line));
  if (type === "marketplace") {
    const offer = nounPhrase(promise ?? lines[0], name || "this");
    return name ? `${name} is where you find ${offer}.` : finish(offer);
  }
  if (type === "pitch") return pitchSentence(name, pain);
  if ((type === "tutorial" || type === "process") && task) return `By the end you can ${actionPhrase(task)}.`;
  if (type === "tutorial" || type === "process") {
    return name ? `By the end you can follow the steps in ${name}.` : "By the end you can follow these steps.";
  }
  if (type === "report" && finding && !identity) {
    return name ? `${name} shows that ${lowerFirst(stripEnd(finding))}.` : finish(finding);
  }
  if (identity) return finish(firstClause(identity));
  if (type === "product") return productSentence(name, lines);
  const about = nounPhrase(lines[0], name || "this");
  if (/\bis\b|是/.test(about)) return finish(firstClause(about));
  if (!name) return finish(about);
  return `${name} is about ${about}.`;
}

function claimedBrand(outline: PageOutline) {
  for (const line of sourceLines(outline)) {
    const match = line.match(
      /^([\p{Lu}][\p{L}\p{N}&'.’-]{1,30}(?:\s+[\p{L}\p{N}&'.’-]{1,30}){0,3})\s+(is|are|keeps|lets|helps|builds|makes|shows)\b/u,
    );
    const name = match?.[1];
    if (!name || /^(the|our|a|an|this|these|that|small|teams|one|used|nothing|getting|before|after|step|warning|by|many|most|each|every|some|any|your|their|we|you|it|here|there|when|without|within)\b/i.test(name)) continue;
    if (sectionLabel.test(name) || isFileTitle(outline, name)) continue;
    return clipName(name);
  }
  return "";
}

function pitchSentence(name: string, pain: string | undefined) {
  if (!pain) {
    return name ? `${name} is the proposal for the problem in this deck.` : "The proposal answers the problem in this deck.";
  }
  const text = stripEnd(pain).replace(/^the problem is\s+/i, "");
  if (/^[A-Z]/.test(text) && /\b(lose|need|cannot|struggle)\b/i.test(text)) {
    return name ? `${text}, and ${name} is the proposed answer.` : finish(text);
  }
  return name ? `${name} solves ${lowerFirst(text)}.` : finish(text);
}

function productSentence(name: string, lines: string[]) {
  if (!name) {
    const about = nounPhrase(lines[0], "this");
    return finish(about);
  }
  const verb = /^(get|keep|build|publish|find|measure|improve|track|see|make|turn|create|invite|export|become)\b/i;
  const outcome = lines.map((line) => nounPhrase(line, name)).find((phrase) => verb.test(phrase));
  if (outcome) return `${name} lets you ${lowerFirst(outcome)}.`;
  const about = nounPhrase(lines[0], name);
  if (/^(a|an|the)\b/i.test(about)) return `${name} is ${about}.`;
  return `${name} is about ${about}.`;
}

function sourceLines(outline: PageOutline) {
  return [outline.description, ...outline.headings, ...(outline.capture ?? [])]
    .flatMap((block) => block.split(/(?<=[.!?。])\s+/))
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 12 && (line.match(/,/g) ?? []).length < 3)
    .filter((line) => !/\b(invented|fixture|source says|placeholder)\b/i.test(line))
    .filter((line) => !/\.(pptx|docx|pdf|ppt|doc|txt)\b/i.test(line));
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function nounPhrase(value: string | undefined, name: string) {
  const cleaned = stripEnd(value ?? name)
    .replace(new RegExp(`^${escapeRegExp(name)}\\s+(is|are|keeps|lets)\\s+`, "i"), "")
    .replace(/^(shop now for|shop for|the problem is)\s+/i, "");
  const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 12);
  const phrase = words.join(" ");
  return phrase || name;
}

function actionPhrase(value: string) {
  const action = stripEnd(value)
    .replace(/^by the end of (?:this )?(?:guide|page)[, ]+you can\s+/i, "")
    .replace(/^by the end[, ]+you can\s+/i, "")
    .replace(/^you can\s+/i, "");
  return lowerFirst(action);
}

function firstClause(value: string) {
  const cut = value.split(/[。！？.!?：:]/)[0]?.trim() ?? value.trim();
  return cut.length > 90 ? cut.slice(0, 90).trim() : cut;
}

function finish(value: string) {
  const text = stripEnd(firstClause(value));
  return `${text}.`;
}

function stripEnd(value: string) {
  return value.replace(/\s+/g, " ").trim().replace(/[.!?。]+$/g, "");
}

function lowerFirst(value: string) {
  return value ? `${value.charAt(0).toLowerCase()}${value.slice(1)}` : value;
}

function clipName(value: string) {
  return value.split(/\s+/).slice(0, 6).join(" ");
}

function isUploadName(value: string) {
  return /\.(pptx|ppt|pdf|docx|doc|txt)$/i.test(value);
}

function fileStem(url: string) {
  if (/^https?:\/\//i.test(url)) return "";
  const base = url.split(/[/\\]/).pop() ?? url;
  if (!isUploadName(base)) return "";
  const stem = base.replace(/\.(pptx|ppt|pdf|docx|doc|txt)$/i, "").replace(/[-_]+/g, " ").trim();
  if (!stem) return "";
  return stem.charAt(0).toUpperCase() + stem.slice(1);
}
