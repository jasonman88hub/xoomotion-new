import { DOC_MAX_BYTES, PPT_MAX_BYTES } from "@/lib/sources/limits";
import type { SourceKind } from "@/lib/sources/kind";

export type UploadIssue = "type" | "size" | "empty";

const ZIP = [0x50, 0x4b, 0x03, 0x04];

/** PowerPoint/PDF tab accepts pptx and pdf. Word tab accepts docx. Bytes are inspected, never executed. */
export function uploadIssue(tab: Exclude<SourceKind, "website">, bytes: Buffer, filename: string): UploadIssue | null {
  if (bytes.length === 0) return "empty";
  const lower = filename.toLowerCase();
  if (tab === "doc") {
    if (!lower.endsWith(".docx") || !startsWith(bytes, ZIP) || !bytes.includes(Buffer.from("word/document.xml"))) return "type";
    if (bytes.length > DOC_MAX_BYTES) return "size";
    return null;
  }
  if (lower.endsWith(".pdf")) {
    if (bytes.subarray(0, 5).toString("utf8") !== "%PDF-") return "type";
    if (bytes.length > DOC_MAX_BYTES) return "size";
    return null;
  }
  if (lower.endsWith(".pptx")) {
    if (bytes.length > PPT_MAX_BYTES) return "size";
    if (!startsWith(bytes, ZIP) || !bytes.includes(Buffer.from("ppt/slides/"))) return "type";
    return null;
  }
  return "type";
}

function startsWith(bytes: Buffer, magic: number[]) {
  return magic.every((value, index) => bytes[index] === value);
}
