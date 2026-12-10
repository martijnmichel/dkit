import { Command } from "commander";
import * as p from "@clack/prompts";
import pc from "picocolors";
import {
  railwaySetupNote,
  setupDirectus,
  type DirectusSetupMode,
} from "../lib/setup-directus.js";

function cancelIf<T>(value: T | symbol): asserts value is T {
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(0);
  }
}

export function setupCommand(): Command {
  return new Command("setup")
    .description(
      "Provision Directus locally (Docker Compose) or on Railway, and write credentials",
    )
    .option("--local", "Write local docker/directus/compose.yaml")
    .option(
      "--railway",
      "Deploy Directus on Railway (auto-installs CLI; runs railway login)",
    )
    .option("--name <name>", "Railway project name")
    .option("--admin-email <email>", "Directus admin email (Railway)")
    .option("--admin-password <password>", "Directus admin password (Railway)")
    .option("--yes", "Non-interactive (requires --local or --railway)")
    .action(
      async (opts: {
        local?: boolean;
        railway?: boolean;
        name?: string;
        adminEmail?: string;
        adminPassword?: string;
        yes?: boolean;
      }) => {
        p.intro(pc.bgCyan(pc.black(" dkit setup ")));

        const projectRoot = process.cwd();
        let mode: Exclude<DirectusSetupMode, "existing"> | null = null;
        if (opts.local && opts.railway) {
          p.cancel("Pass only one of --local or --railway");
          process.exit(1);
        }
        if (opts.local) mode = "local";
        if (opts.railway) mode = "railway";

        if (!mode) {
          if (opts.yes) {
            p.cancel("With --yes, pass --local or --railway");
            process.exit(1);
          }
          const pick = await p.select({
            message: "How do you want to run Directus?",
            options: [
              {
                value: "local" as const,
                label: "Local Docker Compose",
                hint: "writes docker/directus/compose.yaml",
              },
              {
                value: "railway" as const,
                label: "Setup a hosted instance (Railway)",
                hint: "railway login · pay-as-you-go",
              },
            ],
          });
          cancelIf(pick);
          mode = pick;
        }

        try {
          const result = await setupDirectus({
            projectRoot,
            mode,
            yes: opts.yes,
            name: opts.name,
            adminEmail: opts.adminEmail,
            adminPassword: opts.adminPassword,
            writeEnv: mode === "railway",
          });

          if (result.mode === "local") {
            p.log.step(`wrote ${result.composePath}`);
            p.note(result.instructions, "Directus");
            p.outro(
              pc.green(
                "Compose ready — start Directus, create a static token, then dkit init / create",
              ),
            );
            return;
          }

          p.note(railwaySetupNote(result), "Directus (Railway)");
          p.outro(pc.green(`Hosted Directus ready → ${result.url}`));
        } catch (e) {
          p.cancel(e instanceof Error ? e.message : String(e));
          process.exit(1);
        }
      },
    );
}
