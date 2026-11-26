-- Burned-in captions stay on for existing jobs. Safe to re-run.
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "burnCaptions" BOOLEAN NOT NULL DEFAULT true;
