import { createReadStream } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { readEnv } from "@/lib/env";

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl?: string;
};

export type StorageBackend = "local" | "r2-signed" | "r2-public";

const SIGNED_URL_SECONDS = 60 * 60;

let client: S3Client | null = null;

export function storageRoot() {
  const configured = readEnv("STORAGE_DIR");
  if (configured) return configured;
  if (readEnv("VERCEL")) return path.join(os.tmpdir(), "xoomotion");
  return path.join(process.cwd(), "storage");
}

export function jobDir(jobId: string) {
  return path.join(storageRoot(), "jobs", jobId);
}

export function readR2Config(): R2Config | null {
  const accountId = readEnv("R2_ACCOUNT_ID");
  const accessKeyId = readEnv("R2_ACCESS_KEY_ID");
  const secretAccessKey = readEnv("R2_SECRET_ACCESS_KEY");
  const bucket = readEnv("R2_BUCKET");
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  const publicBaseUrl = readEnv("R2_PUBLIC_BASE_URL")?.replace(/\/+$/, "");
  return { accountId, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
}

export function isR2Configured() {
  return readR2Config() !== null;
}

export function storageBackend(config: R2Config | null = readR2Config()): StorageBackend {
  if (!config) return "local";
  return config.publicBaseUrl ? "r2-public" : "r2-signed";
}

export function outputObjectKey(jobId: string, name: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) throw new Error("Bad job id");
  if (!/^[a-zA-Z0-9._-]+$/.test(name) || name.includes("..")) throw new Error("Bad file name");
  return `jobs/${jobId}/${name}`;
}

function r2Client(config: R2Config) {
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      // R2 rejects the default flexible checksum headers with 403 on GET and HEAD.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return client;
}

export async function uploadRenderedObject(jobId: string, name: string, filePath: string) {
  const config = readR2Config();
  if (!config) return { uploaded: false as const };
  const key = outputObjectKey(jobId, name);
  const info = await stat(filePath);
  await r2Client(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: createReadStream(filePath),
      ContentLength: info.size,
      ContentType: contentTypeFor(name),
    }),
  );
  return { uploaded: true as const, key };
}

export async function renderedDownloadUrl(jobId: string, name: string, download: boolean) {
  const config = readR2Config();
  if (!config) return null;
  const key = outputObjectKey(jobId, name);
  if (config.publicBaseUrl) return `${config.publicBaseUrl}/${encodeURI(key)}`;
  const command = new GetObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ResponseContentType: contentTypeFor(name),
    ResponseContentDisposition: `${download ? "attachment" : "inline"}; filename="${name}"`,
  });
  return getSignedUrl(r2Client(config), command, { expiresIn: SIGNED_URL_SECONDS });
}

export function contentTypeFor(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".srt")) return "application/x-subrip";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".pptx")) {
    return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  }
  if (lower.endsWith(".ppt")) return "application/vnd.ms-powerpoint";
  if (lower.endsWith(".mp4")) return "video/mp4";
  return "application/octet-stream";
}

export async function putStoredObject(key: string, body: Buffer, contentType: string) {
  const safe = objectKey(key);
  const config = readR2Config();
  if (!config) {
    const full = path.join(/* turbopackIgnore: true */ storageRoot(), safe);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(/* turbopackIgnore: true */ full, body);
    return { key: safe, stored: "local" as const };
  }
  await r2Client(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: safe,
      Body: body,
      ContentLength: body.length,
      ContentType: contentType,
    }),
  );
  return { key: safe, stored: "r2" as const };
}

export async function readStoredObject(key: string) {
  const safe = objectKey(key);
  const config = readR2Config();
  if (!config) {
    try {
      return await readFile(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ storageRoot(), safe));
    } catch {
      return null;
    }
  }
  const result = await r2Client(config).send(new GetObjectCommand({ Bucket: config.bucket, Key: safe }));
  const bytes = await result.Body?.transformToByteArray();
  return bytes ? Buffer.from(bytes) : null;
}

export async function ensureLocalFile(keyOrPath: string, directory: string) {
  if (keyOrPath.startsWith("/") || /^[A-Za-z]:[\\/]/.test(keyOrPath)) {
    try {
      await stat(keyOrPath);
      return keyOrPath;
    } catch {
      // A missing absolute path may still be an object key from another machine.
    }
  }
  const key = keyOrPath.replace(/^\/+/, "");
  const bytes = await readStoredObject(key);
  if (!bytes) throw new Error("The uploaded deck is not in storage");
  await mkdir(directory, { recursive: true });
  const dest = path.join(directory, path.basename(key));
  await writeFile(dest, bytes);
  return dest;
}

export async function readCatalogObject(key: string) {
  const safe = catalogKey(key);
  const config = readR2Config();
  if (!config) throw new Error(`Music track is missing because R2 is not configured: ${safe}`);
  const result = await r2Client(config).send(new GetObjectCommand({ Bucket: config.bucket, Key: safe }));
  const bytes = await result.Body?.transformToByteArray();
  if (!bytes?.byteLength) throw new Error(`Music track is missing from storage: ${safe}`);
  return Buffer.from(bytes);
}

export async function putCatalogObject(key: string, body: Buffer, contentType: string) {
  const safe = catalogKey(key);
  const config = readR2Config();
  if (!config) throw new Error(`Music track is missing because R2 is not configured: ${safe}`);
  await r2Client(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: safe,
      Body: body,
      ContentLength: body.length,
      ContentType: contentType,
    }),
  );
  return { key: safe };
}

function catalogKey(key: string) {
  if ((!key.startsWith("music/") && !key.startsWith("jobs/") && !key.startsWith("voices/") && !key.startsWith("brands/")) || key.includes("..")) {
    throw new Error(`Refusing storage key ${key}`);
  }
  return key;
}

function objectKey(key: string) {
  if (!key.startsWith("jobs/") || key.includes("..")) throw new Error("Bad object key");
  return key;
}
