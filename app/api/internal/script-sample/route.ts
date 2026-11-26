import { connection } from "next/server";
import JSZip from "jszip";
import { durationBand, estimateNarrationSeconds, estimateScriptSeconds } from "@/lib/duration";
import { closePlan, sourceCoverage } from "@/lib/script/beats";
import { lintNarration } from "@/lib/script/narration-lint";
import { extractOutline, extractUploadOutline } from "@/lib/script/outline";
import { draftStoredScript } from "@/lib/script/provider";
import type { DraftInput, NarrationStyle, VideoLanguage } from "@/lib/script/types";

type SampleDraft = {
  sourceType: "url" | "upload";
  languages: VideoLanguage[];
  outline: DraftInput["outline"];
  slideCount?: number;
  style: NarrationStyle;
  maxSeconds: number;
};

export const maxDuration = 300;

const kinds = ["website", "zh", "pitch", "howto"] as const;
type Kind = (typeof kinds)[number];

/** Preview-only dry run of the model script path. No database, no email, no render. */
export function scriptSampleAllowed() {
  return process.env.VERCEL_ENV === "preview";
}

export async function GET(request: Request) {
  await connection();
  if (!scriptSampleAllowed()) return new Response("Not found", { status: 404 });
  const kind = new URL(request.url).searchParams.get("kind");
  if (!isKind(kind)) return Response.json({ error: "kind" }, { status: 400 });
  try {
    const draft = await draftFor(kind);
    const stored = await draftStoredScript(draft);
    const script = stored.versions[0];
    const lines = script?.scenes.map((scene) => scene.narration) ?? [];
    const text = lines.join(" ");
    const coverage = sourceCoverage({
      sourceType: draft.sourceType,
      language: draft.languages[0] ?? "en",
      outline: draft.outline,
      slideCount: draft.slideCount,
      style: draft.style,
      maxSeconds: draft.maxSeconds,
    });
    const band = durationBand(draft.maxSeconds);
    const close = closePlan(draft.outline);
    const source = [draft.outline.title, draft.outline.description, ...draft.outline.headings, ...(draft.outline.capture ?? [])].join("\n");
    const checked = lintNarration(lines, stored.coreMessage ?? "", source);
    const claims = stored.fidelityClaims ?? [];
    const seconds = script ? estimateScriptSeconds({ provider: stored.provider, versions: [script] }) : 0;
    return Response.json({
      kind,
      provider: stored.provider,
      model: stored.model ?? null,
      modelAttempts: stored.modelAttempts ?? null,
      warning: stored.warning ?? null,
      thin: coverage.thin,
      band: `${band.targetMin}-${band.targetMax}`,
      inBand: seconds >= band.targetMin && seconds <= band.allowedMax,
      duplicateCheck: checked.duplicates.length === 0 ? "pass" : checked.duplicates,
      lint: checked.cliches.length === 0 ? "pass" : checked.cliches,
      fidelity: checked.fidelity.length === 0 ? "pass" : checked.fidelity,
      clarity: checked.clarity.length === 0 ? "pass" : checked.clarity,
      claimsDropped: claims.filter((claim) => !claim.supported),
      lengthNote: stored.lengthNote ?? null,
      closeSource: close.source,
      copyType: stored.copyType ?? null,
      copyTypeSecondary: stored.copyTypeSecondary ?? null,
      coreMessage: stored.coreMessage ?? null,
      seconds,
      words: text.split(/\s+/).filter(Boolean).length,
      chars: [...text.replace(/\s+/g, "")].length,
      hookSeconds: estimateNarrationSeconds(lines[0] ?? ""),
      lines,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "sample failed";
    return Response.json({ kind, error: message.slice(0, 300) }, { status: 500 });
  }
}

function isKind(value: string | null): value is Kind {
  return kinds.some((kind) => kind === value);
}

async function draftFor(kind: Kind): Promise<SampleDraft> {
  if (kind === "website") {
    const outline = await extractOutline("https://www.xooer.com/");
    return { sourceType: "url", languages: ["en"], outline, style: "professional", maxSeconds: 60 };
  }
  if (kind === "zh") {
    const outline = await extractOutline("https://www.xooer.com/zh-CN");
    return { sourceType: "url", languages: ["zh-CN"], outline, style: "professional", maxSeconds: 60 };
  }
  if (kind === "pitch") {
    const outline = await extractUploadOutline(await pitchPptx(), "seed-deck.pptx");
    return {
      sourceType: "upload",
      languages: ["zh-CN"],
      outline: outlineFor(outline),
      slideCount: outline.slideCount,
      style: "professional",
      maxSeconds: 60,
    };
  }
  const outline = await extractUploadOutline(await howtoDocx(), "setup.docx");
  return {
    sourceType: "upload",
    languages: ["en"],
    outline: outlineFor(outline),
    slideCount: outline.slideCount,
    style: "professional",
    maxSeconds: 60,
  };
}

function outlineFor(outline: {
  url: string;
  title: string;
  description: string;
  headings: string[];
  capture?: string[];
}): DraftInput["outline"] {
  return {
    url: outline.url,
    title: outline.title,
    description: outline.description,
    headings: outline.headings,
    ...(outline.capture ? { capture: outline.capture } : {}),
  };
}

async function pitchPptx() {
  const slides = [
    ["Problem", "Small clinics lose a full day each week to paperwork.", "The forms never reach the patient record."],
    ["Solution", "One screen holds the form, the note, and the next step.", ""],
    ["Why now", "Three regions changed the filing rule in the same year.", ""],
    ["Market", "The market is clinics that still move paper between two desks.", ""],
    ["Traction", "40 clinics are on the pilot and use the same filing screen.", ""],
    ["Team", "The team built the record system those clinics already renew.", ""],
    ["The ask", "The ask is a seed round to bring the screen to the next region.", ""],
    ["Findings", "42 percent of visits still start on paper.", "The survey counted those visits."],
  ];
  const zip = new JSZip();
  slides.forEach((slide, index) => {
    const number = index + 1;
    const texts = slide.map((line) => `<a:t>${escapeXml(line)}</a:t>`).join("");
    zip.file(
      `ppt/slides/slide${number}.xml`,
      `<?xml version="1.0"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${texts}</p:sld>`,
    );
    if (slide[2]) {
      zip.file(
        `ppt/notesSlides/notesSlide${number}.xml`,
        `<?xml version="1.0"?><p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:t>${escapeXml(slide[2])}</a:t></p:notes>`,
      );
    }
  });
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}

async function howtoDocx() {
  const blocks = [
    ["Heading1", "Setup guide"],
    ["Normal", "By the end of this guide you can publish the first workspace yourself."],
    ["Heading2", "Before you start"],
    ["Normal", "Getting started needs the admin mail and a browser. Nothing else is installed."],
    ["Heading2", "Step 1"],
    ["Normal", "Step 1 creates the workspace and names the team in the same form."],
    ["Heading2", "Step 2"],
    ["Normal", "Step 2 invites the editors with the mail already on the account."],
    ["Heading2", "Step 3"],
    ["Normal", "Step 3 turns on the review page so comments land next to the draft."],
    ["Heading2", "Step 4"],
    ["Normal", "Step 4 exports one file and checks that the comments stayed attached."],
    ["Heading2", "Warning"],
    ["Normal", "Warning: do not skip the admin mail, or the invite in step 2 will fail."],
  ];
  const paragraphs = blocks
    .map(
      ([style, text]) =>
        `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t>${escapeXml(text)}</w:t></w:r></w:p>`,
    )
    .join("");
  const zip = new JSZip();
  zip.file(
    "word/document.xml",
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`,
  );
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
