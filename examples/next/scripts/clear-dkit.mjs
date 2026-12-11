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

// Per-file stubs — site-shell imports these paths, not barrels.
writeStub(
  "components/dkit/settings/site-brand.tsx",
  `/** Stub — run \`dkit add settings\` to replace with real UI. */
export async function SiteBrand(_props?: {
  showTagline?: boolean;
  homeHref?: string;
}) {
  return null;
}
`,
);

writeStub(
  "components/dkit/settings/site-logo.tsx",
  `/** Stub — run \`dkit add settings\` to replace with real UI. */
export async function SiteLogo() {
  return null;
}
`,
);

writeStub(
  "components/dkit/settings/social-links.tsx",
  `/** Stub — run \`dkit add settings\` to replace with real UI. */
export async function SocialLinks() {
  return null;
}
`,
);

writeStub(
  "components/dkit/settings/maintenance-gate.tsx",
  `/** Stub — run \`dkit add settings\` to replace with real UI. */
import type { ReactNode } from "react";

export async function MaintenanceGate({ children }: { children: ReactNode }) {
  return children;
}
`,
);

writeStub(
  "components/dkit/navigation/nav-header.tsx",
  `/** Stub — run \`dkit add navigation\` to replace with real UI. */
export async function NavHeader() {
  return null;
}
`,
);

writeStub(
  "components/dkit/navigation/nav-footer.tsx",
  `/** Stub — run \`dkit add navigation\` to replace with real UI. */
export async function NavFooter() {
  return null;
}
`,
);

writeStub(
  "components/dkit/cart/drawer.tsx",
  `/** Stub — run \`dkit add cart\` to replace with real UI. */
export async function CartDrawer() {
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

console.log("Cleared dkit-generated files. .env.local kept (if present).");
console.log("Re-install: pnpm dkit:add-blog   (or example:next:reset from root)");
