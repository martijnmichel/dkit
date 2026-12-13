import { Command } from "commander";
import * as p from "@clack/prompts";
import pc from "picocolors";
import { resolveRegistryApi } from "@dkit/install/lib/license.js";

export function licenseCommand(): Command {
  const cmd = new Command("license").description(
    "Manage your dkit premium license",
  );

  cmd
    .command("recover")
    .description(
      "Email your license key to the address used at checkout (key is never printed)",
    )
    .option("--email <email>", "Checkout email")
    .option("--registry-api <url>", "Premium registry API base URL")
    .action(async (opts: { email?: string; registryApi?: string }) => {
      p.intro(pc.bgCyan(pc.black(" dkit license recover ")));

      let email = opts.email?.trim();
      if (!email) {
        const answer = await p.text({
          message: "Checkout email",
          placeholder: "you@company.com",
          validate: (v) =>
            !v?.trim() || !v.includes("@") ? "Valid email required" : undefined,
        });
        if (p.isCancel(answer)) {
          p.cancel("Cancelled");
          process.exit(1);
        }
        email = String(answer).trim();
      }

      const api = (
        opts.registryApi?.trim() ||
        process.env.DKIT_REGISTRY_API?.trim() ||
        resolveRegistryApi()
      ).replace(/\/$/, "");

      try {
        const res = await fetch(`${api}/registry/v1/recover`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || `Recover failed (HTTP ${res.status})`);
        }
        p.log.success(
          data.message ||
            "If a license exists for that email, we sent the key. Check your inbox.",
        );
        p.log.info("Then: dkit login --key <key-from-email>");
        p.outro("Done");
      } catch (e) {
        p.cancel(e instanceof Error ? e.message : String(e));
        process.exit(1);
      }
    });

  return cmd;
}
