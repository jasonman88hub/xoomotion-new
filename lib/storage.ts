import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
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
  return readEnv("STORAGE_DIR") ?? path.join(process.cwd(), "storage");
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
      ContentType: "video/mp4",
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
    ResponseContentType: "video/mp4",
    ResponseContentDisposition: `${download ? "attachment" : "inline"}; filename="${name}"`,
  });
  return getSignedUrl(r2Client(config), command, { expiresIn: SIGNED_URL_SECONDS });
}
