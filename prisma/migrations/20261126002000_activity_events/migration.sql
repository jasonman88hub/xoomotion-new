-- Additive activity log, plus an admin note and tag on a user.

CREATE TABLE IF NOT EXISTS "Event" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "jobId" TEXT,
  "type" TEXT NOT NULL,
  "meta" TEXT NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Event_type_createdAt_idx" ON "Event"("type", "createdAt");
CREATE INDEX IF NOT EXISTS "Event_userId_createdAt_idx" ON "Event"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "Event_jobId_idx" ON "Event"("jobId");

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminNote" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminTag" TEXT;
