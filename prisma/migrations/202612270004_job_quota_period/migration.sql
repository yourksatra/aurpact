-- Additive migration: remember the Fonnte quota period reserved by an in-flight job
-- so ambiguous outcomes can release the reservation after manual reconciliation.

ALTER TABLE "outbound_jobs" ADD COLUMN IF NOT EXISTS "quotaPeriod" TEXT;
