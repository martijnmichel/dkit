import { Command } from "commander";
import pc from "picocolors";
import fs from "node:fs";
import path from "node:path";
import { DkitProjectConfigSchema, isPremiumAccess } from "@dkit/shared";
import { findProjectRoot } from "@dkit/install/lib/paths.js";
import { loadRegistryIndex } from "@dkit/install/lib/registry.js";
import { readProjectConfig } from "@dkit/install/lib/write-files.js";

export function listCommand(): Command {
  return new Command("list")
    .description("List available recipes, modules, and blocks")
    .action(async () => {
      const projectRoot = findProjectRoot();
      const config = DkitProjectConfigSchema.parse(
        readProjectConfig(projectRoot) ?? {},
      );
      const { index, root } = await loadRegistryIndex(config.registry);

      console.log(pc.bold(`\n${index.name} registry\n`));
      const recipes = index.items.filter((i) => i.type === "dkit:recipe");
      const modules = index.items.filter((i) => i.type === "dkit:module");
      const blocks = index.items.filter((i) => i.type === "dkit:block");

      if (recipes.length) {
        console.log(pc.cyan("Recipes"));
        for (const r of recipes) {
          const pro = isPremiumAccess(r.access)
            ? pc.yellow(
                r.access?.priceUsd != null
                  ? ` Premium $${r.access.priceUsd}`
                  : " Premium",
              )
            : "";
          const mods = r.modules?.length
            ? pc.dim(` · ${r.modules.join(", ")}`)
            : "";
          console.log(
            `  ${pc.green(r.id.padEnd(18))} ${r.description}${pro}${mods} ${pc.dim(`v${r.version}`)}`,
          );
        }
        console.log("");
      }

      console.log(pc.cyan("Modules"));
      for (const m of modules) {
        const pro = isPremiumAccess(m.access)
          ? pc.yellow(
              m.access?.priceUsd != null
                ? ` Premium $${m.access.priceUsd}`
                : " Premium",
            )
          : "";
        console.log(
          `  ${pc.green(m.id.padEnd(18))} ${m.description}${pro} ${pc.dim(`v${m.version}`)}`,
        );
        const manifestPath = m.path
          ? path.join(root, m.path, "module.json")
          : "";
        if (manifestPath && fs.existsSync(manifestPath)) {
          const manifest = JSON.parse(
            fs.readFileSync(manifestPath, "utf8"),
          ) as {
            templates?: Record<string, { default: string; options?: string[] }>;
            defaultBlocks?: string[];
          };
          if (manifest.templates) {
            for (const [slot, def] of Object.entries(manifest.templates)) {
              const opts = (def.options ?? [def.default]).join(" | ");
              console.log(
                pc.dim(
                  `    ${slot}: default=${def.default} · options: ${opts}`,
                ),
              );
            }
          } else if (m.defaultBlocks?.length) {
            console.log(
              pc.dim(`    default blocks: ${m.defaultBlocks.join(", ")}`),
            );
          }
        }
      }

      console.log(pc.cyan("\nComponents / templates"));
      for (const b of blocks) {
        const slot = b.slot ? pc.dim(` [${b.slot}]`) : "";
        const pro = isPremiumAccess(b.access) ? pc.yellow(" Premium") : "";
        console.log(
          `  ${pc.green(b.id.padEnd(22))} ${b.description}${slot}${pro} ${pc.dim(`v${b.version}`)}`,
        );
      }
      console.log(
        pc.dim(
          "\nRecipe:     dkit create blog my-site   (new Next.js project)",
        ),
      );
      console.log(
        pc.dim(
          "Module:     dkit add blog              (interactive component select)",
        ),
      );
      console.log(
        pc.dim(
          "Component:  dkit add blog-list-cards    (installs module if needed)",
        ),
      );
      console.log(
        pc.dim(
          "Flags:      --with a,b  ·  --template list=blog-list-cards  ·  --yes uses defaults\n",
        ),
      );
    });
}
