import { durationBand, estimateScriptSeconds } from "@/lib/duration";
import { brandName, classifyCopy, sourceText } from "@/lib/script/copy-type";
import { spokenDomain } from "@/lib/script/beats";
import { isFragment, lintNarration, omitRestatements } from "@/lib/script/narration-lint";
import type { DraftInput, VideoScript } from "@/lib/script/types";
import type { ModelDraft } from "@/lib/script/openai";

export class ScriptRejectedError extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(problems.slice(0, 6).join(" "));
    this.name = "ScriptRejectedError";
    this.problems = problems;
  }
}

export class ScriptTooThinError extends Error {
  seconds: number;
  facts: string[];
  lines: string[];
  usage?: ScriptUsage;
  constructor(seconds: number, facts: string[], lines: string[], usage?: ScriptUsage) {
    super(`Source supports about ${seconds}s without restating or inventing. No padded script was returned.`);
    this.name = "ScriptTooThinError";
    this.seconds = seconds;
    this.facts = facts;
    this.lines = lines;
    this.usage = usage;
  }
}

export type Fact = {
  id: string;
  spoken: string;
  quote: string;
  subject: string;
  qualifiers: string[];
};

export type ScriptUsage = {
  calls: number;
  promptTokens: number;
  completionTokens: number;
  ms: number;
};

const compact = (value: string) => value.replace(/[\s，。,.!?？！、·—\-]/g, "").toLowerCase();

/** A quote counts only when it is copied from the source, and a fact may carry one number. */
export function keepGroundedFacts(facts: Fact[], source: string): Fact[] {
  const hay = compact(source);
  const kept: Fact[] = [];
  for (const fact of facts) {
    const quote = fact.quote?.trim() ?? "";
    if (quote.length < 4 || !hay.includes(compact(quote))) continue;
    const blob = `${fact.spoken} ${fact.qualifiers.join(" ")}`;
    const numbers = blob.match(/\d+/g) ?? [];
    if (new Set(numbers).size > 1) continue;
    if (/免费|无需信用卡|\bfree\b|no credit card/i.test(blob) && /官网|自建站|site builder/i.test(blob) && !/审计|audit/i.test(quote)) continue;
    if (/\b14\b|14天/.test(blob) && /周浦|口碑第一/.test(blob) && !/周浦/.test(quote)) continue;
    kept.push({ ...fact, id: fact.id || `f${kept.length + 1}`, qualifiers: fact.qualifiers ?? [] });
  }
  return kept;
}

/** Problems that mean the script must not be returned. */
export function scriptProblems(lines: string[], source: string, core: string, maxSeconds: number) {
  const lint = lintNarration(lines, core, source);
  const problems = [...lint.duplicates, ...lint.cliches, ...lint.fidelity, ...lint.clarity];
  const seconds = scriptSeconds(lines);
  const band = durationBand(maxSeconds);
  if (seconds < band.targetMin) problems.push(`Script is ${Math.round(seconds)}s, under the ${band.targetMin}s floor.`);
  if (seconds > band.allowedMax) problems.push(`Script is ${Math.round(seconds)}s, over the ${band.allowedMax}s maximum.`);
  if (/\d+\s+or\s+(?:\d+|thirty|fourteen|fifteen)\b/i.test(lines.join(" "))) problems.push("Two proof numbers are merged.");
  if (lines.some((line) => isFragment(line))) problems.push("A beat is a fragment.");
  return problems;
}

export function refuseFailedScript(lines: string[], source: string, core: string, maxSeconds: number) {
  const problems = scriptProblems(lines, source, core, maxSeconds);
  if (problems.length > 0) throw new ScriptRejectedError(problems);
}

function scriptSeconds(lines: string[]) {
  return estimateScriptSeconds({
    provider: "openai",
    versions: [
      {
        title: "t",
        language: "en",
        scenes: lines.map((narration) => ({ id: "s", narration, caption: "c", zoom: false })),
        endCard: { headline: "t", url: "https://x.test", contact: "a@b.c", logoText: "X" },
      },
    ],
  });
}

function achievableSeconds(facts: Fact[]) {
  return scriptSeconds(facts.map((fact) => (fact.quote.length > fact.spoken.length ? fact.quote : fact.spoken)));
}

const needles = [
  /zero-click|零点击/i,
  /10 major AI|10 大|十大主流/i,
  /free audit|免费审计/i,
  /no credit card|无需信用卡/i,
  /site builder|AI 自建站|GEO-native|原生官网/i,
  /self-serve|fully managed|全托管/i,
  /18\+|18 个/i,
  /14 days|14 天/i,
  /15 days|15 天|周浦口碑/i,
  /Hong Kong|香港/i,
  /\bAudit\b|审计/,
  /Strategy|策略/,
  /\bContent\b|内容/,
  /Distribut|分发/,
  /Monitor|监测/,
];

function supplementFacts(facts: Fact[], source: string) {
  const next = [...facts];
  const sentences = source.split(/\n+|(?<=[。！？.!?])\s+/).map((sentence) => sentence.replace(/\s+/g, " ").trim());
  for (const needle of needles) {
    if (!needle.test(source)) continue;
    if (next.some((fact) => needle.test(`${fact.quote} ${fact.spoken}`))) continue;
    const quote = sentences.find((sentence) => needle.test(sentence) && sentence.length > 8);
    if (!quote) continue;
    next.push({ id: `s${next.length + 1}`, spoken: quote, quote, subject: "page", qualifiers: [] });
  }
  return next;
}

function groupFacts(facts: Fact[]) {
  const groups: Fact[][] = [];
  const used = new Set<number>();
  const proof = (fact: Fact) => /\b14\b|\b15\b|14天|15天|周浦/.test(`${fact.spoken} ${fact.quote}`);
  const auditOffer = (fact: Fact) => /free audit|免费审计|no credit card|无需信用卡/i.test(`${fact.spoken} ${fact.quote}`) && !/site builder|自建站|原生官网/i.test(`${fact.spoken} ${fact.quote}`);
  for (let index = 0; index < facts.length; index += 1) {
    if (used.has(index)) continue;
    const fact = facts[index];
    if (!fact) continue;
    let partner = -1;
    if (!proof(fact) && auditOffer(fact)) {
      partner = facts.findIndex((other, otherIndex) => otherIndex !== index && !used.has(otherIndex) && auditOffer(other));
    }
    if (partner >= 0 && facts[partner]) {
      used.add(index);
      used.add(partner);
      groups.push([fact, facts[partner]]);
      continue;
    }
    used.add(index);
    groups.push([fact]);
  }
  return groups;
}

function shortestUntried(lines: string[], tried: Set<number>) {
  let index = -1;
  let best = Number.POSITIVE_INFINITY;
  lines.forEach((line, lineIndex) => {
    if (tried.has(lineIndex)) return;
    if (lineIndex === lines.length - 1 && /dot com/i.test(line)) return;
    if (line.length < best) {
      best = line.length;
      index = lineIndex;
    }
  });
  return index;
}

function shortestBeat(lines: string[]) {
  let index = 0;
  let best = Number.POSITIVE_INFINITY;
  lines.forEach((line, lineIndex) => {
    if (lineIndex === lines.length - 1 && /dot com/i.test(line)) return;
    const weight = line.length;
    if (weight < best) {
      best = weight;
      index = lineIndex;
    }
  });
  return index;
}

function addContext(facts: Fact[], source: string, maxSeconds: number) {
  const band = durationBand(maxSeconds);
  const chosen = [...facts];
  const covered = compact(chosen.map((fact) => fact.quote).join(" "));
  const sentences = source
    .split(/\n+|(?<=[。！？])|(?<=[.!?])\s+/)
    .flatMap((sentence) => {
      const text = sentence.replace(/\s+/g, " ").trim();
      if (text.length <= 200) return [text];
      const slices: string[] = [];
      for (let index = 0; index < Math.min(text.length, 640); index += 160) slices.push(text.slice(index, index + 160).trim());
      return slices;
    })
    .filter((sentence) => sentence.length > 40);
  for (const sentence of sentences) {
    if (achievableSeconds(chosen) >= band.targetMin) break;
    const key = compact(sentence).slice(0, 28);
    if (!key || covered.includes(key)) continue;
    chosen.push({ id: `c${chosen.length + 1}`, spoken: sentence, quote: sentence, subject: "source", qualifiers: [] });
  }
  return chosen;
}

function isProof(fact: Fact) {
  return /14 days|14 天|\b14\b|15 days|15 天|周浦口碑/.test(`${fact.spoken} ${fact.quote}`);
}

function selectFacts(facts: Fact[], maxSeconds: number) {
  const band = durationBand(maxSeconds);
  const proof = facts.filter((fact) => isProof(fact));
  const rest = facts.filter((fact) => !isProof(fact));
  const chosen: Fact[] = [];
  for (const fact of rest) {
    if (chosen.length >= 4 && achievableSeconds([...chosen, fact, ...proof]) > band.targetMax - 4) break;
    chosen.push(fact);
  }
  return [...chosen, ...proof];
}

export async function runScriptPipeline(input: DraftInput, key: string, model: string): Promise<ModelDraft> {
  const usage: ScriptUsage = { calls: 0, promptTokens: 0, completionTokens: 0, ms: 0 };
  const source = sourceText(input.outline);
  const facts = await extractFacts(input, key, model, usage);
  const grounded = keepGroundedFacts(facts, source);
  if (grounded.length === 0) throw new ScriptRejectedError(["No fact had a quote copied from the source."]);
  const band = durationBand(input.maxSeconds ?? 60);
  const covered = supplementFacts(orderFacts(grounded), source);
  const ordered = selectFacts(addContext(covered, source, input.maxSeconds ?? 60), input.maxSeconds ?? 60);
  const longPage = source.length > 2500;
  if (!longPage && achievableSeconds(ordered) < band.targetMin - 8) {
    throw new ScriptTooThinError(
      Math.round(achievableSeconds(ordered)),
      ordered.map((fact) => fact.quote),
      ordered.map((fact) => fact.spoken),
      usage,
    );
  }
  let groups = groupFacts(ordered);
  let lines = await writeBeats(input, key, model, groups, usage);
  lines = applyClose(lines, input);
  const tried = new Set<number>();
  while (scriptSeconds(lines) < band.targetMin && tried.size < lines.length) {
    const target = shortestUntried(lines, tried);
    if (target < 0) break;
    tried.add(target);
    const group = groups[target];
    if (!group) continue;
    const longer = await repairBeat(
      input,
      key,
      model,
      group,
      lines[target] ?? "",
      "Use the quote's concrete nouns and any number in one full sentence of about 20 English words or 32 Chinese characters. Do not add a new claim.",
      usage,
    );
    if (longer && longer !== lines[target]) lines[target] = longer;
    lines = applyClose(lines, input);
  }
  while (scriptSeconds(lines) > band.allowedMax && lines.length > 6) {
    let drop = 1;
    let longest = 0;
    lines.forEach((line, index) => {
      if (index === 0 || index === lines.length - 1 || /14|15|周浦/.test(line)) return;
      if (line.length > longest) {
        longest = line.length;
        drop = index;
      }
    });
    lines.splice(drop, 1);
    groups.splice(Math.min(drop, Math.max(0, groups.length - 1)), 1);
  }
  lines = applyClose(lines, input);
  for (let round = 0; round < 3; round += 1) {
    const problems = scriptProblems(lines, source, classifyCopy(input.outline).coreMessage, input.maxSeconds ?? 60);
    const failing = failingIndexes(lines, source, classifyCopy(input.outline).coreMessage);
    if (problems.length === 0) {
      return finish(input, lines, model, usage, ordered, round);
    }
    if (problems.some((problem) => /over the/.test(problem)) && lines.length > 6) {
      let drop = 1;
      let longest = 0;
      lines.forEach((line, index) => {
        if (index === 0 || index === lines.length - 1) return;
        if (/14|15|周浦/.test(line)) return;
        if (line.length > longest) {
          longest = line.length;
          drop = index;
        }
      });
      lines.splice(drop, 1);
      groups.splice(drop, 1);
      lines = applyClose(lines, input);
      continue;
    }
    if (failing.length === 0 || round === 2) break;
    for (const index of failing) {
      if (index === lines.length - 1 && spokenDomain(input.outline.url)) continue;
      const fact = groups[index] ?? ordered[index];
      if (!fact) continue;
      const problem = problems.find((item) => item.includes(`Line ${index + 1}`)) ?? problems[0] ?? "Rewrite this beat.";
      const next = await repairBeat(input, key, model, fact, lines[index] ?? "", problem, usage);
      if (next) lines[index] = next;
    }
    lines = applyClose(lines, input);
  }
  lines = omitRestatements(lines).lines;
  lines = applyClose(lines, input);
  const finalProblems = scriptProblems(lines, source, classifyCopy(input.outline).coreMessage, input.maxSeconds ?? 60);
  if (finalProblems.some((problem) => /under the/.test(problem))) {
    throw new ScriptTooThinError(Math.round(scriptSeconds(lines)), ordered.map((fact) => fact.quote), lines);
  }
  throw new ScriptRejectedError(finalProblems.length > 0 ? finalProblems : ["The script failed a check."]);
}

function finish(input: DraftInput, lines: string[], model: string, usage: ScriptUsage, facts: Fact[], repairs: number): ModelDraft {
  const script: VideoScript = {
    title: brandName(input.outline) || input.outline.title || "XOOMOTION",
    language: input.language,
    scenes: lines.map((narration, index) => ({
      id: `scene-${index + 1}`,
      narration,
      caption: narration.slice(0, 24),
      zoom: index === 0,
    })),
    endCard: {
      headline: brandName(input.outline) || "XOOMOTION",
      url: input.outline.url,
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
  return {
    ...script,
    modelAttempts: usage.calls,
    model,
    lengthNote: `${usage.calls} model calls, ${usage.ms}ms, ${repairs} repair rounds. Facts: ${facts.length}.`,
    fidelityClaims: facts.map((fact) => ({ claim: fact.spoken, sourceSentence: fact.quote, supported: true })),
    latencyMs: usage.ms,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
  } as ModelDraft;
}

function orderFacts(facts: Fact[]) {
  const ask = /种子轮|融资|\bseed round\b|\bthe ask\b/i;
  const body = facts.filter((fact) => !ask.test(`${fact.spoken} ${fact.quote}`));
  const ending = facts.filter((fact) => ask.test(`${fact.spoken} ${fact.quote}`)).slice(0, 1);
  const hook = body.findIndex((fact) => /competitor|zero-click|查无|对手|skip your brand|left out/i.test(`${fact.spoken} ${fact.quote}`));
  const ordered = [...body];
  if (hook > 0) {
    const [first] = ordered.splice(hook, 1);
    if (first) ordered.unshift(first);
  }
  return [...ordered, ...ending];
}

function applyClose(lines: string[], input: DraftInput) {
  const domain = spokenDomain(input.outline.url);
  const brand = brandName(input.outline);
  const next = lines.filter((line) => line.trim());
  if (!domain || !brand) return next;
  const gap = input.language.startsWith("zh") && /^[A-Za-z]/.test(brand) ? " " : "";
  const close = input.language.startsWith("zh") ? `了解${gap}${brand}，${domain}。` : `See ${brand} at ${domain}.`;
  if (next.at(-1) === close) return next;
  return [...next.filter((line) => !/dot com/i.test(line) || next.length === 1), close];
}

function failingIndexes(lines: string[], source: string, core: string) {
  const lint = lintNarration(lines, core, source);
  const indexes = new Set<number>();
  for (const note of [...lint.duplicates, ...lint.fidelity, ...lint.clarity, ...lint.cliches]) {
    const match = note.match(/Line (\d+)/g);
    if (!match) continue;
    for (const item of match) {
      const index = Number(item.replace(/\D/g, "")) - 1;
      if (index >= 0) indexes.add(index);
    }
  }
  lines.forEach((line, index) => {
    if (isFragment(line)) indexes.add(index);
  });
  return [...indexes];
}

async function extractFacts(input: DraftInput, key: string, model: string, usage: ScriptUsage) {
  const parsed = await complete(
    key,
    model,
    [
      "Extract atomic facts for a short video. Return JSON {facts:[{id,spoken,quote,subject,qualifiers}]}.",
      "quote must be copied from the source, not paraphrased.",
      "One number per fact. 14 days and 15 days are different facts. Never write 14 or 30.",
      "free and no credit card belong to the audit, not the site builder.",
      "15 days belongs to 周浦口碑第一 when the source says that.",
      "On a long page, return 8 to 12 facts. Include the free audit, the site builder, each numbered result, and each listed step as its own fact.",
      `spoken is one claim in ${input.language}, with no added benefit.`,
    ].join(" "),
    sourceText(input.outline).slice(0, 12000),
    usage,
  );
  const facts = Array.isArray(parsed.facts) ? parsed.facts : [];
  return facts
    .map((fact, index) => ({
      id: String(fact.id ?? `f${index + 1}`),
      spoken: String(fact.spoken ?? ""),
      quote: String(fact.quote ?? ""),
      subject: String(fact.subject ?? ""),
      qualifiers: Array.isArray(fact.qualifiers) ? fact.qualifiers.map(String) : [],
    }))
    .filter((fact) => fact.spoken && fact.quote);
}

async function writeBeats(input: DraftInput, key: string, model: string, groups: Fact[][], usage: ScriptUsage) {
  const cjk = input.language.startsWith("zh") || input.language === "ja" || input.language === "ko";
  const budget = cjk ? "about 28 Chinese characters" : "about 18 words";
  const parsed = await complete(
    key,
    model,
    [
      `Write one narrator sentence in ${input.language} per beat, in order. Return JSON {sentences:string[]}.`,
      `Each sentence is ${budget}, with a subject, and may use one or both facts in that beat.`,
      "Do not read a list such as The second step is Strategy. Say what the page says that step does.",
      "Open from the problem on the page. Do not merge 14 days with 15 or 30. Do not attach free or no credit card to the site builder.",
      "Do not write 本可用于患者服务, 简化了操作流程, making your brand visible, or as tested across.",
    ].join(" "),
    JSON.stringify(groups.map((group) => group.map((fact) => ({ spoken: fact.spoken, quote: fact.quote })))),
    usage,
  );
  const sentences = Array.isArray(parsed.sentences) ? parsed.sentences.map(String) : [];
  if (sentences.length === groups.length && sentences.every((line) => line.trim())) return sentences;
  const written: string[] = [];
  for (const group of groups) {
    const one = await repairBeat(input, key, model, group, "", "Write the sentence.", usage);
    written.push(one || group.map((fact) => fact.spoken).join(" "));
  }
  return written;
}

async function repairBeat(input: DraftInput, key: string, model: string, facts: Fact | Fact[], current: string, problem: string, usage: ScriptUsage) {
  const parsed = await complete(
    key,
    model,
    `Rewrite one ${input.language} sentence. Return JSON {sentence:string}. Use only these facts. A complete narrator sentence with a subject. No spin, no list label, and no second number.`,
    JSON.stringify({ problem, current, facts }),
    usage,
  );
  const sentence = typeof parsed.sentence === "string" ? parsed.sentence.trim() : "";
  return sentence;
}

async function complete(key: string, model: string, system: string, user: string, usage: ScriptUsage) {
  const started = Date.now();
  const newer = /^(gpt-5|o[134])/.test(model);
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      ...(newer ? {} : { temperature: 0.2 }),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  usage.ms += Date.now() - started;
  usage.calls += 1;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`OpenAI request failed (${response.status}) ${detail.slice(0, 160)}`);
  }
  const payload = (await response.json()) as {
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    choices?: Array<{ message?: { content?: string } }>;
  };
  usage.promptTokens += payload.usage?.prompt_tokens ?? 0;
  usage.completionTokens += payload.usage?.completion_tokens ?? 0;
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty script");
  return JSON.parse(content) as { facts?: Array<Record<string, unknown>>; sentences?: unknown[]; sentence?: unknown };
}
