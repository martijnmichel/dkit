#!/usr/bin/env node
/**
 * Build preview/generated/ui/<style>/ from packed demos (+ nova via shadcn when missing).
 *   pnpm preview:generate-ui
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(APP, "preview/generated/ui");
const DIST = path.join(ROOT, "docker/demo/dist");

const FROM_DEMO = {
  sera: "blog",
  luma: "artist",
  vega: "business",
  maia: "restaurant",
  rhea: "influencer",
};

const EXTRA_STYLES = ["nova"];

const COMPONENTS = [
  "button",
  "badge",
  "card",
  "input",
  "label",
  "textarea",
  "navigation-menu",
  "accordion",
];

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(from, to) {
  rmrf(to);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
}

function writePackMeta(styleDir, style, source) {
  fs.writeFileSync(
    path.join(styleDir, "pack.json"),
    JSON.stringify({ style, source, components: COMPONENTS }, null, 2) + "\n",
  );
}

function extractRootCssVars(globalsPath) {
  if (!fs.existsSync(globalsPath)) return "";
  const src = fs.readFileSync(globalsPath, "utf8");
  const m = src.match(/:root\s*\{[\s\S]*?\n\}/);
  return m ? m[0] : "";
}

function writePackIndex(styleDir) {
  const files = fs
    .readdirSync(styleDir)
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => f.replace(/\.tsx$/, ""));
  fs.writeFileSync(
    path.join(styleDir, "index.ts"),
    files.map((name) => `export * from "./${name}";`).join("\n") + "\n",
  );
}

function copyPackFromDemo(style, demoId) {
  const site = path.join(DIST, demoId, "site");
  const ui = path.join(site, "components/ui");
  if (!fs.existsSync(ui)) {
    throw new Error(
      `Missing ${ui} — run pnpm demos:pack --only ${demoId} first`,
    );
  }
  const dest = path.join(OUT, style);
  copyDir(ui, dest);
  const utilsSrc = path.join(site, "lib/utils.ts");
  if (fs.existsSync(utilsSrc)) {
    fs.mkdirSync(path.join(dest, "_lib"), { recursive: true });
    fs.copyFileSync(utilsSrc, path.join(dest, "_lib/utils.ts"));
  }
  const vars = extractRootCssVars(path.join(site, "app/globals.css"));
  if (vars) fs.writeFileSync(path.join(dest, "tokens.css"), `${vars}\n`);
  const cj = path.join(site, "components.json");
  if (fs.existsSync(cj)) fs.copyFileSync(cj, path.join(dest, "components.json"));
  writePackMeta(dest, style, `demo:${demoId}`);
  writePackIndex(dest);
  console.log(`[preview:ui] ${style} ← demo/${demoId}`);
}

function generateViaShadcn(style) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), `dkit-ui-${style}-`));
  console.log(`[preview:ui] ${style} ← shadcn init --preset ${style}`);
  const run = (cmd, args) => {
    const r = spawnSync(cmd, args, {
      cwd: work,
      stdio: "inherit",
      env: process.env,
    });
    if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed`);
  };
  fs.writeFileSync(
    path.join(work, "package.json"),
    JSON.stringify(
      {
        name: `dkit-ui-${style}`,
        private: true,
        type: "module",
        dependencies: {
          next: "15.1.0",
          react: "19.0.0",
          "react-dom": "19.0.0",
        },
      },
      null,
      2,
    ),
  );
  fs.mkdirSync(path.join(work, "app"), { recursive: true });
  fs.writeFileSync(path.join(work, "app/globals.css"), `@import "tailwindcss";\n`);
  fs.writeFileSync(
    path.join(work, "app/layout.tsx"),
    `export default function R({ children }) { return children }\n`,
  );
  fs.writeFileSync(
    path.join(work, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          jsx: "preserve",
          module: "esnext",
          moduleResolution: "bundler",
          paths: { "@/*": ["./*"] },
        },
        include: ["**/*.ts", "**/*.tsx"],
      },
      null,
      2,
    ),
  );
  run("pnpm", ["install"]);
  run("pnpm", ["dlx", "shadcn@latest", "init", "--preset", style, "--force", "--yes"]);
  run("pnpm", ["dlx", "shadcn@latest", "add", ...COMPONENTS, "-y"]);
  const ui = path.join(work, "components/ui");
  if (!fs.existsSync(ui)) throw new Error(`shadcn did not create ${ui}`);
  const dest = path.join(OUT, style);
  copyDir(ui, dest);
  const utilsSrc = path.join(work, "lib/utils.ts");
  if (fs.existsSync(utilsSrc)) {
    fs.mkdirSync(path.join(dest, "_lib"), { recursive: true });
    fs.copyFileSync(utilsSrc, path.join(dest, "_lib/utils.ts"));
  }
  const vars = extractRootCssVars(path.join(work, "app/globals.css"));
  if (vars) fs.writeFileSync(path.join(dest, "tokens.css"), `${vars}\n`);
  writePackMeta(dest, style, `shadcn:${style}`);
  writePackIndex(dest);
  rmrf(work);
  console.log(`[preview:ui] ${style} done`);
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [style, demoId] of Object.entries(FROM_DEMO)) {
    copyPackFromDemo(style, demoId);
  }
  for (const style of EXTRA_STYLES) {
    const dest = path.join(OUT, style);
    if (fs.existsSync(path.join(dest, "button.tsx"))) {
      console.log(`[preview:ui] ${style} already present — skip`);
      continue;
    }
    try {
      generateViaShadcn(style);
    } catch (e) {
      console.warn(
        `[preview:ui] ${style} failed (${e instanceof Error ? e.message : e}) — sera stand-in`,
      );
      copyDir(path.join(OUT, "sera"), dest);
      writePackMeta(dest, style, "fallback:sera");
      writePackIndex(dest);
    }
  }
  const styles = fs
    .readdirSync(OUT)
    .filter((d) => fs.existsSync(path.join(OUT, d, "pack.json")));
  fs.writeFileSync(
    path.join(OUT, "styles.json"),
    JSON.stringify({ styles }, null, 2) + "\n",
  );
  console.log(`[preview:ui] styles: ${styles.join(", ")}`);
}

main();
