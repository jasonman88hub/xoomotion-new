-- Additive columns for manual publishing and the WeChat draft box.
-- Does not change existing rows except to fill the new defaults.
-- Not applied by this pull request.

ALTER TABLE "SocialChannel" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'api';

ALTER TABLE "SocialPostTarget" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE "SocialPostTarget" ADD COLUMN "publishedUrl" TEXT NOT NULL DEFAULT '';
