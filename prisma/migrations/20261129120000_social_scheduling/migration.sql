-- Social scheduling (Phase 1). Sandbox only. Approval and audit rows are append-only.
-- A post cannot become scheduled, publishing, or published without a matching SocialApproval row.
-- This migration is not applied by the draft pull request.

CREATE TABLE "SocialBrand" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "pilot" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialBrand_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SocialBrand_slug_key" ON "SocialBrand"("slug");

CREATE TABLE "SocialChannel" (
  "id" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "handle" TEXT NOT NULL DEFAULT '',
  "label" TEXT NOT NULL,
  "externalUrl" TEXT NOT NULL DEFAULT '',
  "externalId" TEXT NOT NULL DEFAULT '',
  "authState" TEXT NOT NULL DEFAULT 'not_authorized',
  "accountStatus" TEXT NOT NULL DEFAULT 'not_authorized',
  "publishMode" TEXT NOT NULL DEFAULT 'standard',
  "paused" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialChannel_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SocialChannel_brandId_platform_key" ON "SocialChannel"("brandId", "platform");
CREATE INDEX "SocialChannel_brandId_idx" ON "SocialChannel"("brandId");

CREATE TABLE "SocialPost" (
  "id" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL DEFAULT '',
  "proposedScheduledAt" TIMESTAMP(3),
  "scheduledAt" TIMESTAMP(3),
  "contentHash" TEXT,
  "jobId" TEXT,
  "createdByKind" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SocialPost_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SocialPost_brandId_status_idx" ON "SocialPost"("brandId", "status");
CREATE INDEX "SocialPost_status_scheduledAt_idx" ON "SocialPost"("status", "scheduledAt");
CREATE INDEX "SocialPost_jobId_idx" ON "SocialPost"("jobId");

ALTER TABLE "SocialPost" ADD CONSTRAINT "SocialPost_status_check"
  CHECK ("status" IN ('draft', 'pending_approval', 'scheduled', 'publishing', 'published', 'failed'));

CREATE TABLE "SocialPostTarget" (
  "id" TEXT NOT NULL,
  "postId" TEXT NOT NULL,
  "channelId" TEXT NOT NULL,
  "optionsJson" TEXT NOT NULL DEFAULT '{}',
  CONSTRAINT "SocialPostTarget_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SocialPostTarget_postId_channelId_key" ON "SocialPostTarget"("postId", "channelId");
CREATE INDEX "SocialPostTarget_channelId_idx" ON "SocialPostTarget"("channelId");

CREATE TABLE "SocialMedia" (
  "id" TEXT NOT NULL,
  "postId" TEXT NOT NULL,
  "r2Key" TEXT NOT NULL,
  "checksum" TEXT NOT NULL,
  "aspect" TEXT NOT NULL,
  CONSTRAINT "SocialMedia_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SocialMedia_postId_idx" ON "SocialMedia"("postId");

CREATE TABLE "SocialApproval" (
  "id" TEXT NOT NULL,
  "postId" TEXT NOT NULL,
  "approverUserId" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "twoFactorAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialApproval_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SocialApproval_postId_createdAt_idx" ON "SocialApproval"("postId", "createdAt");

CREATE TABLE "SocialAuditLog" (
  "id" TEXT NOT NULL,
  "postId" TEXT,
  "actorKind" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "fromStatus" TEXT NOT NULL DEFAULT '',
  "toStatus" TEXT NOT NULL DEFAULT '',
  "contentHash" TEXT NOT NULL DEFAULT '',
  "ip" TEXT NOT NULL DEFAULT '',
  "userAgent" TEXT NOT NULL DEFAULT '',
  "detail" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SocialAuditLog_postId_createdAt_idx" ON "SocialAuditLog"("postId", "createdAt");
CREATE INDEX "SocialAuditLog_createdAt_idx" ON "SocialAuditLog"("createdAt");

CREATE TABLE "SocialBotToken" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "scope" TEXT NOT NULL DEFAULT 'social:draft',
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialBotToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SocialBotToken_tokenHash_key" ON "SocialBotToken"("tokenHash");

ALTER TABLE "SocialChannel" ADD CONSTRAINT "SocialChannel_brandId_fkey"
  FOREIGN KEY ("brandId") REFERENCES "SocialBrand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SocialPost" ADD CONSTRAINT "SocialPost_brandId_fkey"
  FOREIGN KEY ("brandId") REFERENCES "SocialBrand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SocialPostTarget" ADD CONSTRAINT "SocialPostTarget_postId_fkey"
  FOREIGN KEY ("postId") REFERENCES "SocialPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialPostTarget" ADD CONSTRAINT "SocialPostTarget_channelId_fkey"
  FOREIGN KEY ("channelId") REFERENCES "SocialChannel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SocialMedia" ADD CONSTRAINT "SocialMedia_postId_fkey"
  FOREIGN KEY ("postId") REFERENCES "SocialPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialApproval" ADD CONSTRAINT "SocialApproval_postId_fkey"
  FOREIGN KEY ("postId") REFERENCES "SocialPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SocialAuditLog" ADD CONSTRAINT "SocialAuditLog_postId_fkey"
  FOREIGN KEY ("postId") REFERENCES "SocialPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION social_post_requires_approval() RETURNS trigger AS $$
BEGIN
  IF NEW.status IN ('scheduled', 'publishing', 'published') THEN
    IF NEW."contentHash" IS NULL OR length(NEW."contentHash") = 0 THEN
      RAISE EXCEPTION 'social post % cannot enter % without a content hash', NEW.id, NEW.status;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM "SocialApproval" approval
      WHERE approval."postId" = NEW.id AND approval."contentHash" = NEW."contentHash"
    ) THEN
      RAISE EXCEPTION 'social post % cannot enter % without a matching approval record', NEW.id, NEW.status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER social_post_approval_required
  BEFORE INSERT OR UPDATE ON "SocialPost"
  FOR EACH ROW EXECUTE FUNCTION social_post_requires_approval();

CREATE OR REPLACE FUNCTION social_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER social_approval_append_only
  BEFORE UPDATE OR DELETE ON "SocialApproval"
  FOR EACH ROW EXECUTE FUNCTION social_append_only();

CREATE TRIGGER social_audit_append_only
  BEFORE UPDATE OR DELETE ON "SocialAuditLog"
  FOR EACH ROW EXECUTE FUNCTION social_append_only();
