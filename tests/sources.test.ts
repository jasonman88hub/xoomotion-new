import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { test } from "node:test";
import { extractUploadOutline } from "@/lib/script/outline";
import { estimateCut } from "@/lib/sources/limits";
import { sourceKind } from "@/lib/sources/kind";
import { stepIndex } from "@/lib/sources/stepper";
import { uploadIssue } from "@/lib/sources/upload";
import { scriptFromSlides } from "@/lib/sources/script";

test("pptx speaker notes become one scene per slide", async () => {
  const outline = await extractUploadOutline(await fixturePptx(), "deck.pptx");
  assert.equal(outline.slides?.length, 2);
  assert.match(outline.slides?.[0]?.notes ?? "", /Say the price/);
  const script = scriptFromSlides({
    slides: outline.slides ?? [],
    language: "en",
    style: "professional",
    title: outline.title,
  });
  assert.match(script.scenes.map((scene) => scene.narration).join(" "), /say the price/i);
  assert.equal(new Set(script.scenes.map((scene) => scene.narration)).size, script.scenes.length);
  assert.equal(estimateCut("ppt", outline.slideCount).credits, 1);
});

test("docx headings and a text pdf stay within the document limits", async () => {
  const doc = await extractUploadOutline(await fixtureDocx(), "brief.docx");
  assert.equal(doc.title, "Overview");
  assert.equal(doc.slides, undefined);
  const pdf = await extractUploadOutline(readFileSync(new URL("./fixtures/sample.pdf", import.meta.url)), "brief.pdf");
  assert.ok(pdf.slideCount >= 1);
  assert.ok(pdf.headings[0] && pdf.headings[0].length > 0);
});

test("uploads are checked by tab, magic bytes, and size", () => {
  const pptx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from("ppt/slides/slide1.xml")]);
  const docx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from("word/document.xml")]);
  assert.equal(uploadIssue("ppt", pptx, "deck.pptx"), null);
  assert.equal(uploadIssue("ppt", Buffer.from("%PDF-1.4"), "brief.pdf"), null);
  assert.equal(uploadIssue("ppt", docx, "notes.docx"), "type");
  assert.equal(uploadIssue("doc", docx, "notes.docx"), null);
  assert.equal(uploadIssue("doc", Buffer.alloc(0), "notes.docx"), "empty");
  assert.equal(uploadIssue("ppt", Buffer.alloc(51 * 1024 * 1024), "deck.pptx"), "size");
  assert.equal(sourceKind({ sourceType: "upload", sourceFile: "jobs/1/notes.docx" }), "doc");
  assert.equal(sourceKind({ sourceType: "upload", sourceFile: "jobs/1/deck.pptx" }), "ppt");
  assert.equal(sourceKind({ sourceType: "url", sourceUrl: "https://example.com" }), "website");
});

test("the stepper walks upload, script, then generate", () => {
  assert.equal(stepIndex(null), 0);
  assert.equal(stepIndex("script_ready"), 1);
  assert.equal(stepIndex("choosing"), 1);
  assert.equal(stepIndex("rendering"), 2);
  const guide = readFileSync(new URL("../app/[locale]/dashboard/guide/page.tsx", import.meta.url), "utf8");
  assert.match(guide, /AppShell/);
  assert.match(readFileSync(new URL("../components/marketing/landing-page.tsx", import.meta.url), "utf8"), /\/signup\?next=/);
});

async function fixturePptx() {
  const zip = new JSZip();
  zip.file(
    "ppt/slides/slide1.xml",
    `<?xml version="1.0"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:t>Pricing</a:t><a:t>Three packs</a:t></p:sld>`,
  );
  zip.file(
    "ppt/notesSlides/notesSlide1.xml",
    `<?xml version="1.0"?><p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:t>Say the price slowly.</a:t></p:notes>`,
  );
  zip.file(
    "ppt/slides/slide2.xml",
    `<?xml version="1.0"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:t>Close</a:t></p:sld>`,
  );
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}

async function fixtureDocx() {
  const zip = new JSZip();
  zip.file(
    "word/document.xml",
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Overview</w:t></w:r></w:p><w:p><w:r><w:t>A short brief for the film.</w:t></w:r></w:p></w:body></w:document>`,
  );
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}
