-- One failure email per job. Existing jobs have not been notified. Safe to re-run.
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "failureEmailSent" BOOLEAN NOT NULL DEFAULT false;
