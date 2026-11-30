-- Adds the columns the sources / entities update needs. Safe to run many times.
-- It only adds; it never drops or changes anything that is already there.
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "entity" TEXT NOT NULL DEFAULT 'business';
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "plMonth" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CategoryRule" ADD COLUMN IF NOT EXISTS "entity" TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS "Transaction_month_idx" ON "Transaction"("month");
CREATE INDEX IF NOT EXISTS "Transaction_plMonth_idx" ON "Transaction"("plMonth");
