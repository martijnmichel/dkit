import { Command } from "commander";
import * as p from "@clack/prompts";
import path from "node:path";
import { deployRailwayFront } from "@dkit/provision";
import {
  DkitProjectConfigSchema,
  type DkitProjectConfig,
} from "@dkit/shared";
import {
  readProjectConfig,
  writeProjectConfig,
} from "@dkit/install/lib/write-files.js";

export function deployCommand(): Command {
  return new Command("deploy")
    .description(
      "Deploy the Next frontend to Railway (reads/writes dkit.json host.web)",
    )
    .option(
      "--dir <path>",
      "Project root (default: current directory)",
      process.cwd(),
    )
    .option(
      "--name <name>",
      "Railway project name when creating a new project",
    )
    .option("--yes", "Non-interactive (requires RAILWAY_TOKEN or session)")
    .action(
      async (opts: { dir?: string; name?: string; yes?: boolean }) => {
        const projectRoot = path.resolve(opts.dir ?? process.cwd());
        p.intro("dkit deploy");

        let config: DkitProjectConfig;
        try {
          const raw = readProjectConfig(projectRoot);
          config = DkitProjectConfigSchema.parse(raw ?? {});
        } catch {
          config = DkitProjectConfigSchema.parse({});
        }

        if (config.host && config.host.provider !== "railway") {
          p.cancel(
            `dkit deploy currently supports host.provider "railway" (got "${String((config.host as { provider?: string }).provider)}")`,
          );
          process.exit(1);
        }

        const spin = p.spinner();
        spin.start("Deploying frontend to Railway…");

        try {
          const result = await deployRailwayFront({
            projectRoot,
            host: config.host ?? null,
            projectName:
              opts.name?.trim() ||
              path.basename(projectRoot) ||
              undefined,
            interactiveAuth: opts.yes !== true,
            syncDirectusEnv: true,
            onProgress: (ev) => {
              if (ev.url) {
                spin.stop(ev.message);
                p.log.info(ev.url);
                spin.start("Deploying frontend to Railway…");
                return;
              }
              spin.message(ev.message);
            },
          });

          const nextHost = {
            ...result.host,
            services: {
              ...config.host?.services,
              ...result.host.services,
            },
          };
          writeProjectConfig(projectRoot, {
            ...config,
            host: nextHost,
          });

          spin.stop(`Frontend live at ${result.url}`);
          p.note(
            [
              `URL: ${result.url}`,
              `Railway: ${result.host.dashboardUrl}`,
              `Wrote host.services.web → dkit.json`,
              result.logsUrl ? `Logs: ${result.logsUrl}` : null,
            ]
              .filter(Boolean)
              .join("\n"),
            "Deploy",
          );
          p.outro("Done");
        } catch (e) {
          spin.stop("Deploy failed");
          p.cancel(e instanceof Error ? e.message : String(e));
          process.exit(1);
        }
      },
    );
}
