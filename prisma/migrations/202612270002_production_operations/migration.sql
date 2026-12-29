-- Additive production operations: opt-out, queue, usage quota, webhook inbox, invoices.

ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "optedOut" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "optedOutAt" TIMESTAMP(3);

ALTER TABLE "channel_configs" ADD COLUMN IF NOT EXISTS "lastError" TEXT;

ALTER TABLE "payment_configs" ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "payment_configs" ADD COLUMN IF NOT EXISTS "lastTestedAt" TIMESTAMP(3);
ALTER TABLE "payment_configs" ADD COLUMN IF NOT EXISTS "lastTestStatus" TEXT;
ALTER TABLE "payment_configs" ADD COLUMN IF NOT EXISTS "lastError" TEXT;

ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "metadata" JSONB;

CREATE TABLE IF NOT EXISTS "outbound_jobs" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "draftId" TEXT NOT NULL,
    "channelProvider" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMP(3),
    "lastError" TEXT,
    "providerMessageId" TEXT,
    "requiresReconcile" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "outbound_jobs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "channel_usages" (
    "workspaceId" TEXT NOT NULL,
    "providerKey" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "channel_usages_pkey" PRIMARY KEY ("workspaceId","providerKey","period")
);

CREATE TABLE IF NOT EXISTS "webhook_events" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT,
    "providerKey" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'received',
    "payload" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "invoices" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'unpaid',
    "bankSnapshot" JSONB NOT NULL,
    "paymentNote" TEXT,
    "voidReason" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),
    "voidedAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "outbound_jobs_idempotencyKey_key" ON "outbound_jobs"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "outbound_jobs_workspaceId_status_nextAttemptAt_idx" ON "outbound_jobs"("workspaceId", "status", "nextAttemptAt");
CREATE INDEX IF NOT EXISTS "outbound_jobs_draftId_createdAt_idx" ON "outbound_jobs"("draftId", "createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_providerKey_eventKey_key" ON "webhook_events"("providerKey", "eventKey");
CREATE INDEX IF NOT EXISTS "webhook_events_workspaceId_createdAt_idx" ON "webhook_events"("workspaceId", "createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "invoices_workspaceId_number_key" ON "invoices"("workspaceId", "number");
CREATE INDEX IF NOT EXISTS "invoices_workspaceId_status_idx" ON "invoices"("workspaceId", "status");
CREATE INDEX IF NOT EXISTS "invoices_offerId_idx" ON "invoices"("offerId");

DO $$ BEGIN
    ALTER TABLE "outbound_jobs" ADD CONSTRAINT "outbound_jobs_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "outbound_jobs" ADD CONSTRAINT "outbound_jobs_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "outbound_drafts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "channel_usages" ADD CONSTRAINT "channel_usages_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "webhook_events" ADD CONSTRAINT "webhook_events_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "invoices" ADD CONSTRAINT "invoices_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "invoices" ADD CONSTRAINT "invoices_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "deal_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "invoices" ADD CONSTRAINT "invoices_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
