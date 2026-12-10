-- AlterTable
ALTER TABLE "cli_events" ADD COLUMN "exit_code" INTEGER;
ALTER TABLE "cli_events" ADD COLUMN "ok" BOOLEAN;
ALTER TABLE "cli_events" ADD COLUMN "duration_ms" INTEGER;
ALTER TABLE "cli_events" ADD COLUMN "error_name" TEXT;

-- CreateIndex
CREATE INDEX "cli_events_ok_idx" ON "cli_events"("ok");
