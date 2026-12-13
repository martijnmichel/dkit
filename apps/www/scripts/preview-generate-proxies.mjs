#!/usr/bin/env node
/** Generate preview/ui/*.tsx proxies that pick exports from style packs. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UI = path.join(APP, "preview/generated/ui");
const OUT = path.join(APP, "preview/ui");

const STYLES = ["sera", "luma", "vega", "maia", "rhea", "nova", "lyra", "mira"];

function main() {
  fs.mkdirSync(OUT, { recursive: true });

  const files = new Map();
  for (const s of STYLES) {
    const dir = path.join(UI, s);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(".tsx")) continue;
      const stem = f.replace(/\.tsx$/, "");
      const body = fs.readFileSync(path.join(dir, f), "utf8");
      const names = new Set();
      for (const m of body.matchAll(/export\s*\{([^}]+)\}/g)) {
        for (const part of m[1].split(",")) {
          const name = part.trim().split(/\s+as\s+/).pop()?.trim();
          if (name && /^[A-Za-z]/.test(name)) names.add(name);
        }
      }
      for (const m of body.matchAll(
        /export\s+(?:function|const)\s+([A-Za-z][A-Za-z0-9]*)/g,
      )) {
        names.add(m[1]);
      }
      if (!files.has(stem)) files.set(stem, new Set());
      for (const n of names) files.get(stem).add(n);
    }
  }

  const imports = STYLES.map(
    (s) => `import * as ${s} from "@/preview/generated/ui/${s}";`,
  ).join("\n");
  const packMap = `const PACKS = {\n${STYLES.map((s) => `  ${s},\n`).join("")}} as const;`;

  for (const [stem, names] of files) {
    const list = [...names];
    if (!list.length) continue;
    const components = list.filter((n) => /^[A-Z]/.test(n));
    const values = list.filter((n) => /^[a-z]/.test(n));
    const lines = [
      `"use client";`,
      ``,
      `import type { ComponentType, ReactNode } from "react";`,
      `import { getPreviewStyle, usePreviewStyle } from "@/preview/style-context";`,
      imports,
      ``,
      packMap,
      ``,
      `type Props = Record<string, unknown> & { children?: ReactNode };`,
      ``,
      ...components.map(
        (name) => `export function ${name}(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["${name}"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}`,
      ),
      ``,
      ...values.map(
        (name) =>
          `// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ${name}(...args: any[]) {
  const style = getPreviewStyle();
  const fn = (PACKS[style] as any)["${name}"] ?? (sera as any)["${name}"];
  return typeof fn === "function" ? fn(...args) : "";
}`,
      ),
      ``,
    ];
    fs.writeFileSync(path.join(OUT, `${stem}.tsx`), lines.join("\n"));
    console.log(`[preview:proxies] ${stem}.tsx (${list.join(", ")})`);
  }

  console.log(`[preview:proxies] ${files.size} modules`);
}

main();
