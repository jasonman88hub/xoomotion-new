import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";

function keyBytes(keyBase64: string) {
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== 32) throw new Error("SOCIAL_TOKEN_KEY must be 32 bytes, base64-encoded");
  return key;
}

/** Encrypt a future platform token. Phase 1 does not call this with a real token. */
export function encryptToken(plaintext: string, keyBase64: string) {
  if (!keyBase64) throw new Error("SOCIAL_TOKEN_KEY is not set");
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, keyBytes(keyBase64), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptToken(payload: string, keyBase64: string) {
  if (!keyBase64) throw new Error("SOCIAL_TOKEN_KEY is not set");
  const [ivPart, tagPart, dataPart] = payload.split(".");
  if (!ivPart || !tagPart || !dataPart) throw new Error("Token payload is unreadable");
  const decipher = createDecipheriv(ALGORITHM, keyBytes(keyBase64), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, "base64url")), decipher.final()]).toString("utf8");
}
