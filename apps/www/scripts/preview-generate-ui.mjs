#!/usr/bin/env node
/**
 * Build preview/generated/ui/<style>/ from ui.shadcn.com base-* registry.
 *   pnpm preview:generate-ui
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(APP, "preview/generated/ui");

/** All shadcn create styles (base UI — matches packed demos). */
const STYLES = ["vega", "nova", "maia", "lyra", "mira", "luma", "sera", "rhea"];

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

function writePackMeta(styleDir, style, source) {
  fs.writeFileSync(
    path.join(styleDir, "pack.json"),
    JSON.stringify({ style, source, components: COMPONENTS }, null, 2) + "\n",
  );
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

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

function rewriteUtilsImport(src) {
  return src
    .replaceAll(`from "@/lib/utils"`, `from "cn"`)
    .replaceAll(`from '@/lib/utils'`, `from "cn"`)
    .replaceAll(`from "@/lib/utils.ts"`, `from "cn"`)
    .replaceAll(
      `from "@/app/(create)/components/icon-placeholder"`,
      `from "@/preview/icon-placeholder"`,
    )
    .replaceAll(
      `from '@/app/(create)/components/icon-placeholder'`,
      `from "@/preview/icon-placeholder"`,
    );
}

async function fetchComponent(style, name) {
  const url = `https://ui.shadcn.com/r/styles/base-${style}/${name}.json`;
  const json = await fetchJson(url);
  const file = json.files?.[0];
  if (!file?.content) throw new Error(`No file content for ${style}/${name}`);
  return rewriteUtilsImport(file.content);
}

async function fetchStyleTokens(style) {
  const qs = new URLSearchParams({
    style,
    baseColor: "neutral",
    theme: "neutral",
    chartColor: "neutral",
    radius: "default",
    font: "inter",
    fontHeading: "inherit",
    iconLibrary: "lucide",
    menuColor: "default",
    menuAccent: "subtle",
    base: "base",
  });
  const json = await fetchJson(`https://ui.shadcn.com/init?${qs}`);
  const light = json.cssVars?.light ?? {};
  const lines = [":root {"];
  for (const [k, v] of Object.entries(light)) {
    lines.push(`  --${k}: ${v};`);
  }
  lines.push("}", "");
  return lines.join("\n");
}

async function generateStyle(style) {
  const dest = path.join(OUT, style);
  rmrf(dest);
  fs.mkdirSync(dest, { recursive: true });

  for (const name of COMPONENTS) {
    try {
      const content = await fetchComponent(style, name);
      fs.writeFileSync(path.join(dest, `${name}.tsx`), content);
      console.log(`[preview:ui] ${style}/${name}`);
    } catch (e) {
      console.warn(
        `[preview:ui] skip ${style}/${name}: ${e instanceof Error ? e.message : e}`,
      );
    }
  }

  fs.mkdirSync(path.join(dest, "_lib"), { recursive: true });
  fs.writeFileSync(
    path.join(dest, "_lib/utils.ts"),
    `export { cn } from "cn";\n`,
  );

  try {
    fs.writeFileSync(path.join(dest, "tokens.css"), await fetchStyleTokens(style));
  } catch (e) {
    console.warn(
      `[preview:ui] ${style} tokens: ${e instanceof Error ? e.message : e}`,
    );
  }

  writePackMeta(dest, style, `registry:base-${style}`);
  writePackIndex(dest);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const style of STYLES) {
    await generateStyle(style);
  }
  fs.writeFileSync(
    path.join(OUT, "styles.json"),
    JSON.stringify({ styles: STYLES }, null, 2) + "\n",
  );
  console.log(`[preview:ui] styles: ${STYLES.join(", ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
