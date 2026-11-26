-- Additive pack-perk columns. Existing rows keep working.
-- Safe to re-run.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "logoKey" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "brandColor" TEXT;

ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "aspect" TEXT NOT NULL DEFAULT 'both';
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "freeRegenUsed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "regenPending" BOOLEAN NOT NULL DEFAULT false;
