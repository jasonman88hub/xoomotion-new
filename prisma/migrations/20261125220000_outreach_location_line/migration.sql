-- Footer is a cities line, not a street address.
-- Safe to re-run. Fresh installs already create "locationLine".

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'OutreachSetting' AND column_name = 'physicalAddress'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'OutreachSetting' AND column_name = 'locationLine'
  ) THEN
    ALTER TABLE "OutreachSetting" RENAME COLUMN "physicalAddress" TO "locationLine";
  END IF;
END $$;

ALTER TABLE "OutreachSetting" ADD COLUMN IF NOT EXISTS "locationLine" TEXT NOT NULL DEFAULT 'Hong Kong · Shanghai · New York';

UPDATE "OutreachSetting"
SET "locationLine" = 'Hong Kong · Shanghai · New York'
WHERE btrim("locationLine") = '';
