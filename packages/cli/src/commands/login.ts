import { Command } from "commander";
import * as p from "@clack/prompts";
import pc from "picocolors";
import {
  BUY_PAGE_BUILDER_URL,
  clearCredentials,
  credentialsPath,
  readCredentials,
  resolveRegistryApi,
  verifyLicenseKey,
  writeCredentials,
} from "../lib/license.js";

export function loginCommand(): Command {
  return new Command("login")
    .description("Save a dkit premium license key for private registry installs")
    .option("--key <licenseKey>", "License key (or set DKIT_LICENSE_KEY)")
    .option("--registry-api <url>", "Premium registry API base URL")
    .option("--logout", "Remove stored credentials")
    .action(async (opts: {
      key?: string;
      registryApi?: string;
      logout?: boolean;
    }) => {
      p.intro(pc.bgCyan(pc.black(" dkit login ")));

      if (opts.logout) {
        clearCredentials();
        p.log.success(`Removed ${credentialsPath()}`);
        p.outro("Logged out");
        return;
      }

      let key = opts.key?.trim() || process.env.DKIT_LICENSE_KEY?.trim();
      if (!key) {
        const answer = await p.text({
          message: "License key",
          placeholder: "dkit_…",
          validate: (v) => (!v?.trim() ? "Required" : undefined),
        });
        if (p.isCancel(answer)) {
          p.cancel("Cancelled");
          process.exit(1);
        }
        key = String(answer).trim();
      }

      const registryApi =
        opts.registryApi?.trim() ||
        process.env.DKIT_REGISTRY_API?.trim() ||
        readCredentials().registryApi ||
        resolveRegistryApi();

      try {
        const me = await verifyLicenseKey(key, registryApi);
        p.log.success(
          `Licensed${me.email ? ` · ${me.email}` : ""}${
            me.products.length ? ` · ${me.products.join(", ")}` : ""
          }`,
        );
      } catch (e) {
        p.cancel(e instanceof Error ? e.message : String(e));
        process.exit(1);
      }

      writeCredentials({ licenseKey: key, registryApi });
      p.log.info(`Saved ${credentialsPath()}`);
      p.log.info(`Buy / manage: ${BUY_PAGE_BUILDER_URL}`);
      p.outro("Ready — try: dkit add page-builder");
    });
}
