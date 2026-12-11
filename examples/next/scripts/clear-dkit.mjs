import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const keepApp = new Set([
  "page.tsx",
  "layout.tsx",
  "globals.css",
  "_components",
]);

const targets = [
  path.join(root, "components/dkit"),
  path.join(root, "lib/dkit"),
  path.join(root, "dkit.json"),
  path.join(root, "styles/dkit"),
];

for (const target of targets) {
  if (!fs.existsSync(target)) continue;
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`removed ${path.relative(root, target)}`);
}

const appDir = path.join(root, "app");
if (fs.existsSync(appDir)) {
  for (const name of fs.readdirSync(appDir)) {
    if (keepApp.has(name)) continue;
    const abs = path.join(appDir, name);
    fs.rmSync(abs, { recursive: true, force: true });
    console.log(`removed app/${name}`);
  }
}

function writeStub(rel, contents) {
  const dest = path.join(root, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, contents);
  console.log(`restored ${rel} stub`);
}

writeStub(
  "components/dkit/blog/index.tsx",
  `/** Stub — run \`dkit add blog\` to generate real UI exports. */
export const installed = false;
export const moduleId = "blog" as const;
export const blocks = [] as const;

export function List() {
  return null;
}

export function Detail(_props: { slug: string }) {
  return null;
}
`,
);

writeStub(
  "components/dkit/settings/index.tsx",
  `/** Stub — run \`dkit add settings\` to generate real UI exports. */
import type { ReactNode } from "react";

export const installed = false;
export const moduleId = "settings" as const;
export const blocks = [] as const;

export async function SocialLinks() {
  return null;
}
export async function MaintenanceGate({ children }: { children: ReactNode }) {
  return children;
}
export async function SiteLogo() {
  return null;
}
export async function SiteBrand() {
  return null;
}
`,
);

writeStub(
  "components/dkit/navigation/index.tsx",
  `/** Stub — run \`dkit add navigation\` to generate real UI exports. */
export const installed = false;
export const moduleId = "navigation" as const;
export const blocks = [] as const;

export async function NavHeader() {
  return null;
}
export async function NavFooter() {
  return null;
}
`,
);

writeStub(
  "lib/dkit/settings.ts",
  `/** Stub — run \`dkit add settings\` to generate real helpers. */
export async function getSiteMetadata() {
  return {
    title: "dkit example (Next.js)",
    description: "Playground for testing dkit installs",
  };
}
`,
);

writeStub(
  "components/dkit/cart/drawer.tsx",
  `/** Stub — run \`dkit add cart\` to generate the real drawer. */
export async function CartDrawer() {
  return null;
}
`,
);

console.log("Cleared dkit-generated files. .env.local kept (if present).");
console.log("Re-install: pnpm dkit:add-blog   (or example:next:reset from root)");
