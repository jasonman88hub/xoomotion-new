-- Long-video privilege. Additive columns only.
-- This migration is not applied by the draft pull request.

ALTER TABLE "User" ADD COLUMN "longVideoMinutes" INTEGER;

ALTER TABLE "Job" ADD COLUMN "targetSeconds" INTEGER;
ALTER TABLE "Job" ADD COLUMN "internal" BOOLEAN NOT NULL DEFAULT false;
