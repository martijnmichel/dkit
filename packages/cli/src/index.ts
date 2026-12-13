import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { createCommand } from "./commands/create.js";
import { setupCommand } from "./commands/setup.js";
import { addCommand } from "./commands/add.js";
import { listCommand } from "./commands/list.js";
import { loginCommand } from "./commands/login.js";
import { licenseCommand } from "./commands/license.js";
import { doctorCommand } from "./commands/doctor.js";
import { deployCommand } from "./commands/deploy.js";
import {
  beginCliCommand,
  finishCliCommand,
  flushTelemetry,
  installTelemetryExitFlush,
  setTelemetryDisabled,
} from "@dkit/install/lib/telemetry.js";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { version } = require("../package.json") as { version: string };

export async function run(argv: string[]): Promise<void> {
  installTelemetryExitFlush();

  const program = new Command();
  program
    .name("dkit")
    .description(
      "Install Directus modules — schema, permissions, flows, and frontend code you own",
    )
    .version(version)
    .option(
      "--no-telemetry",
      "Disable anonymous usage analytics",
    );

  program.addCommand(initCommand());
  program.addCommand(createCommand());
  program.addCommand(setupCommand());
  program.addCommand(addCommand());
  program.addCommand(listCommand());
  program.addCommand(loginCommand());
  program.addCommand(licenseCommand());
  program.addCommand(doctorCommand());
  program.addCommand(deployCommand());

  // Commander: thisCommand = hook owner (root `dkit`); actionCommand = subcommand.
  program.hook("preAction", (_thisCommand, actionCommand) => {
    const rootOpts = program.opts<{ telemetry?: boolean }>();
    if (rootOpts.telemetry === false) {
      setTelemetryDisabled(true);
      return;
    }

    const name = actionCommand.name();
    if (!name || name === "dkit") return;

    const opts = actionCommand.opts() as Record<string, unknown>;
    const args = actionCommand.args as string[];

    beginCliCommand("cli-command", {
      command: name,
      version,
      id: typeof args[0] === "string" ? args[0] : undefined,
      framework:
        typeof opts.framework === "string" ? opts.framework : undefined,
      schemaOnly: opts.schemaOnly === true ? true : undefined,
      uiOnly: opts.uiOnly === true ? true : undefined,
      seed: opts.seed === true ? true : undefined,
      dryRun: opts.dryRun === true ? true : undefined,
      yes: opts.yes === true ? true : undefined,
    });
  });

  program.hook("postAction", () => {
    finishCliCommand({ exitCode: 0 });
  });

  try {
    await program.parseAsync(argv);
    finishCliCommand({ exitCode: 0 });
  } catch (err) {
    finishCliCommand({ exitCode: 1, error: err });
    throw err;
  } finally {
    await flushTelemetry();
  }
}
