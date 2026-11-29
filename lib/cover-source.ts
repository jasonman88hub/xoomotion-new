import { readCoverMeta, type CoverMeta } from "@/lib/cover";
import { logoFromOfficeFile } from "@/lib/document-logo";
import { readStoredObject } from "@/lib/storage";

export type CoverSource = {
  logo: Buffer | null;
  customImage: Buffer | null;
  accent: string | null;
  brand: string;
  domain: string;
};

/** Uploaded art, then a captured or document logo, then the account logo. */
export async function loadCoverSource(input: {
  previewJson: string | null;
  title: string;
  sourceUrl: string | null;
  deckPath?: string | null;
  accountLogo?: Buffer | null;
  accountColor?: string | null;
}): Promise<CoverSource> {
  const meta = readCoverMeta(input.previewJson);
  const customImage = await readKey(meta.coverImage);
  const uploaded = await readKey(meta.coverLogo);
  const captured = uploaded ? null : await readKey(meta.sourceLogo);
  const fromDocument = uploaded || captured || !input.deckPath ? null : await logoFromOfficeFile(input.deckPath).catch(() => null);
  const logo = uploaded ?? captured ?? fromDocument ?? input.accountLogo ?? null;
  return {
    logo,
    customImage,
    accent: meta.brandColor ?? input.accountColor ?? null,
    brand: meta.brandName || input.title,
    domain: meta.coverDomain || input.sourceUrl || "",
  };
}

async function readKey(key: string | undefined) {
  if (!key) return null;
  const bytes = await readStoredObject(key).catch(() => null);
  return bytes?.length ? bytes : null;
}

export type { CoverMeta };
