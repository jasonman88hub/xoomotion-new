-- Additive. Existing accounts stay logged in with their current password.
-- Safe to re-run.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
