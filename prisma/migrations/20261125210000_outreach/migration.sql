-- Outreach leads, crawl queue, campaigns, send log, and suppression.
-- Safe to re-run. `npm run db:push` applies the same tables from schema.prisma.

CREATE TABLE IF NOT EXISTS "OutreachLead" (
  "id" TEXT NOT NULL,
  "company" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "sourceUrl" TEXT NOT NULL,
  "title" TEXT NOT NULL DEFAULT '',
  "snippet" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'new',
  "personal" BOOLEAN NOT NULL DEFAULT false,
  "mxOk" BOOLEAN,
  "crawlJobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OutreachLead_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OutreachLead_email_key" ON "OutreachLead"("email");
CREATE INDEX IF NOT EXISTS "OutreachLead_domain_idx" ON "OutreachLead"("domain");
CREATE INDEX IF NOT EXISTS "OutreachLead_status_createdAt_idx" ON "OutreachLead"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "OutreachLead_crawlJobId_idx" ON "OutreachLead"("crawlJobId");

CREATE TABLE IF NOT EXISTS "OutreachCrawlJob" (
  "id" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "seeds" TEXT NOT NULL DEFAULT '',
  "query" TEXT NOT NULL DEFAULT '',
  "flagPersonal" BOOLEAN NOT NULL DEFAULT false,
  "targets" TEXT NOT NULL DEFAULT '[]',
  "cursor" INTEGER NOT NULL DEFAULT 0,
  "log" TEXT NOT NULL DEFAULT '',
  "error" TEXT,
  "pagesFetched" INTEGER NOT NULL DEFAULT 0,
  "leadsFound" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  CONSTRAINT "OutreachCrawlJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "OutreachCrawlJob_status_createdAt_idx" ON "OutreachCrawlJob"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "OutreachCampaign" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "dailyCap" INTEGER NOT NULL DEFAULT 50,
  "demoVideoUrl" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  CONSTRAINT "OutreachCampaign_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OutreachSend" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "providerId" TEXT,
  "error" TEXT,
  "token" TEXT NOT NULL,
  "sentAt" TIMESTAMP(3),
  "clickedAt" TIMESTAMP(3),
  "demoClickedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OutreachSend_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OutreachSend_token_key" ON "OutreachSend"("token");
CREATE UNIQUE INDEX IF NOT EXISTS "OutreachSend_campaignId_leadId_key" ON "OutreachSend"("campaignId", "leadId");
CREATE INDEX IF NOT EXISTS "OutreachSend_status_sentAt_idx" ON "OutreachSend"("status", "sentAt");
CREATE INDEX IF NOT EXISTS "OutreachSend_providerId_idx" ON "OutreachSend"("providerId");
CREATE INDEX IF NOT EXISTS "OutreachSend_email_idx" ON "OutreachSend"("email");

CREATE TABLE IF NOT EXISTS "OutreachSuppression" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OutreachSuppression_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OutreachSuppression_email_key" ON "OutreachSuppression"("email");
CREATE INDEX IF NOT EXISTS "OutreachSuppression_reason_idx" ON "OutreachSuppression"("reason");

CREATE TABLE IF NOT EXISTS "OutreachSetting" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "locationLine" TEXT NOT NULL DEFAULT 'Hong Kong · Shanghai · New York',
  "dailyCap" INTEGER NOT NULL DEFAULT 50,
  "demoVideoUrl" TEXT NOT NULL DEFAULT '',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OutreachSetting_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "OutreachSend" ADD CONSTRAINT "OutreachSend_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "OutreachCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "OutreachSend" ADD CONSTRAINT "OutreachSend_leadId_fkey"
    FOREIGN KEY ("leadId") REFERENCES "OutreachLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
