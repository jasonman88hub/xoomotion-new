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
  report: /\b(report|findings|key insights|executive summary|survey|white paper|percent)\b|%|year[- ]over[- ]year/gi,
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
  for (const id of Object.keys(signalPatterns) as Array<Exclude<CopyTypeId, "overview">>) {
    const hits = text.match(signalPatterns[id]);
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

/** Lower ranks are spoken earlier. Proof and pain move only when the type calls for it. */
export function beatRank(type: CopyTypeId, fact: string) {
  const proof = /\d|%|\b(trusted|since|award|customers?|results?)\b/i.test(fact);
  const pain = /\b(problem|hard|slow|struggle|waste|lose|losing|lost|pain|difficult|cannot|without)\b/i.test(fact);
  const step = /\b(step\s*[1-9]|first|then|finally)\b/i.test(fact);
  if (type === "report" && proof) return 0;
  if (type === "product" && pain) return 0;
  if (type === "product" && proof) return 3;
  if (type === "pitch" && pain) return 0;
  if (type === "pitch" && proof) return 2;
  if ((type === "process" || type === "tutorial") && step) return 0;
  if (type === "launch" && /\b(introducing|now available|new)\b/i.test(fact)) return 0;
  if (proof && (type === "case-study" || type === "marketplace")) return 2;
  return 1;
}

function coreMessage(type: CopyTypeId, outline: PageOutline) {
  const name = outline.title.split(/[|–—]/)[0]?.trim() || outline.title.trim() || "This";
  const lead = [outline.description, ...outline.headings, ...(outline.capture ?? [])]
    .map((line) => (line.replace(/\s+/g, " ").trim().split(/(?<=[.!?。])\s+/)[0] ?? "").trim())
    .find((line) => line.length > 12 && (line.match(/,/g) ?? []).length < 3);
  const point = (lead ?? name).replace(/[.!?。]+$/g, "").slice(0, 160);
  if (type === "report") return `${name} finding: ${point}.`;
  if (type === "tutorial" || type === "process") return `${name} shows how: ${point}.`;
  if (type === "pitch") return `${name} proposes: ${point}.`;
  if (type === "marketplace") return `${name} is the place for: ${point}.`;
  return `${name}: ${point}.`;
}
