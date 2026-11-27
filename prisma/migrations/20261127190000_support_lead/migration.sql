-- Cooperation messages from the support widget and the contact page.
CREATE TABLE "SupportLead" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "company" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "cooperation" TEXT NOT NULL DEFAULT '[]',
  "message" TEXT NOT NULL,
  "consent" BOOLEAN NOT NULL DEFAULT false,
  "locale" TEXT NOT NULL,
  "page" TEXT NOT NULL DEFAULT '',
  "userAgent" TEXT NOT NULL DEFAULT '',
  "ipHash" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'new',
  "confirmSent" BOOLEAN NOT NULL DEFAULT false,
  "notifySent" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportLead_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SupportLead_status_createdAt_idx" ON "SupportLead"("status", "createdAt");
CREATE INDEX "SupportLead_email_idx" ON "SupportLead"("email");
CREATE INDEX "SupportLead_createdAt_idx" ON "SupportLead"("createdAt");
