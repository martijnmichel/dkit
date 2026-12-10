-- CreateTable
CREATE TABLE "cli_events" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL,
    "command" TEXT,
    "version" TEXT,
    "module_id" TEXT,
    "framework" TEXT,
    "os" TEXT,
    "arch" TEXT,
    "is_ci" BOOLEAN,
    "schema_only" BOOLEAN,
    "ui_only" BOOLEAN,
    "seed" BOOLEAN,
    "dry_run" BOOLEAN,
    "yes" BOOLEAN,

    CONSTRAINT "cli_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cli_events_created_at_idx" ON "cli_events"("created_at");

-- CreateIndex
CREATE INDEX "cli_events_command_idx" ON "cli_events"("command");

-- CreateIndex
CREATE INDEX "cli_events_name_idx" ON "cli_events"("name");
