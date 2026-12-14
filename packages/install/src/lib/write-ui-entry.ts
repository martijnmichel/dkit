import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";
import { shortBlockFileBase } from "./block-paths.js";
import { resolveAliasPath } from "./paths.js";

export { blockExportName, shortBlockFileBase } from "./block-paths.js";

/** Path hint for docs / clear scripts */
export function moduleUiBarrelHint(moduleId: string, shortExample = "list"): string {
  return `components/dkit/${moduleId}/${shortExample}`;
}

type StubComponent = {
  blockId: string;
  /** Named export */
  exportName: string;
  body: string;
};

const SETTINGS_STUBS: StubComponent[] = [
  {
    blockId: "site-brand",
    exportName: "SiteBrand",
    body: `export async function SiteBrand(_props?: {
  showTagline?: boolean;
  homeHref?: string;
}) {
  return null;
}
`,
  },
  {
    blockId: "site-logo",
    exportName: "SiteLogo",
    body: `export async function SiteLogo() {
  return null;
}
`,
  },
  {
    blockId: "social-links",
    exportName: "SocialLinks",
    body: `export async function SocialLinks() {
  return null;
}
`,
  },
  {
    blockId: "maintenance-gate",
    exportName: "MaintenanceGate",
    body: `import type { ReactNode } from "react";

export async function MaintenanceGate({ children }: { children: ReactNode }) {
  return children;
}
`,
  },
];

const NAVIGATION_STUBS: StubComponent[] = [
  {
    blockId: "nav-header",
    exportName: "NavHeader",
    body: `export async function NavHeader() {
  return null;
}
`,
  },
  {
    blockId: "nav-footer",
    exportName: "NavFooter",
    body: `export async function NavFooter() {
  return null;
}
`,
  },
];

/**
 * Optional no-op component files for modules not yet installed (example apps /
 * recipe site shells). Writes individual files — never a barrel index.
 */
export function writeModuleUiStubs(
  projectRoot: string,
  config: DkitProjectConfig,
  moduleId: "settings" | "navigation",
): string[] {
  const componentsDir = resolveAliasPath(config.aliases.components, projectRoot);
  const moduleDir = path.join(componentsDir, moduleId);
  fs.mkdirSync(moduleDir, { recursive: true });
  const stubs = moduleId === "settings" ? SETTINGS_STUBS : NAVIGATION_STUBS;
  const written: string[] = [];
  for (const stub of stubs) {
    const base = shortBlockFileBase(moduleId, stub.blockId);
    const file = path.join(moduleDir, `${base}.tsx`);
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(
      file,
      `/** Stub — run \`dkit add ${moduleId}\` to replace with real UI. */\n${stub.body}`,
      "utf8",
    );
    written.push(file);
  }
  // Remove legacy barrel if present (imports are per-file)
  for (const name of ["index.tsx", "index.ts"]) {
    const barrel = path.join(moduleDir, name);
    if (fs.existsSync(barrel)) fs.unlinkSync(barrel);
  }
  return written;
}

const CART_DRAWER_STUB = `/** Stub — run \`dkit add cart\` to replace with real UI. */
export async function CartDrawer() {
  return null;
}
`;

const CART_SIDEBAR_RAIL_STUB = `/** Stub — run \`dkit add cart\` to replace with real UI. */
export async function CartSidebarRail() {
  return null;
}
`;

/** Cart drawer stub so site shells can import it before cart is installed. */
export function writeCartDrawerStub(
  projectRoot: string,
  config: DkitProjectConfig,
): string | null {
  const componentsDir = resolveAliasPath(config.aliases.components, projectRoot);
  const file = path.join(componentsDir, "cart", "drawer.tsx");
  if (fs.existsSync(file)) return null;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, CART_DRAWER_STUB, "utf8");
  return file;
}

/** Cart sidebar rail stub so site shells can import it before cart is installed. */
export function writeCartSidebarRailStub(
  projectRoot: string,
  config: DkitProjectConfig,
): string | null {
  const componentsDir = resolveAliasPath(config.aliases.components, projectRoot);
  const file = path.join(componentsDir, "cart", "sidebar-rail.tsx");
  if (fs.existsSync(file)) return null;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, CART_SIDEBAR_RAIL_STUB, "utf8");
  return file;
}

/** True when site chrome (or app) imports cart UI peers. */
export function projectReferencesCartUi(projectRoot: string): boolean {
  const roots = [
    path.join(projectRoot, "components"),
    path.join(projectRoot, "app"),
    path.join(projectRoot, "src", "components"),
    path.join(projectRoot, "src", "app"),
  ];
  const needle =
    /@\/components\/dkit\/cart\/(drawer|sidebar-rail)|components\/dkit\/cart\/(drawer|sidebar-rail)/;
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const stack = [root];
    while (stack.length) {
      const dir = stack.pop()!;
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          if (ent.name === "node_modules" || ent.name === ".next") continue;
          stack.push(abs);
          continue;
        }
        if (!/\.(tsx|ts|jsx|js)$/.test(ent.name)) continue;
        // Skip the stub files themselves
        if (abs.includes(`${path.sep}cart${path.sep}`)) continue;
        try {
          if (needle.test(fs.readFileSync(abs, "utf8"))) return true;
        } catch {
          /* ignore unreadable */
        }
      }
    }
  }
  return false;
}

function configHasCartModule(config: DkitProjectConfig): boolean {
  return Boolean(config.modules && "cart" in config.modules);
}

/**
 * Ensure site-shell peer stubs exist (settings / navigation).
 * Cart drawer/rail stubs only when the project imports them or cart is installed —
 * not on every recipe (artist/blog must not get an empty `components/dkit/cart`).
 * Safe to call on every add — never overwrites real installed UI.
 */
export function writeSiteShellPeerStubs(
  projectRoot: string,
  config: DkitProjectConfig,
): string[] {
  const written: Array<string | null> = [
    ...writeModuleUiStubs(projectRoot, config, "settings"),
    ...writeModuleUiStubs(projectRoot, config, "navigation"),
  ];
  if (
    configHasCartModule(config) ||
    projectReferencesCartUi(projectRoot)
  ) {
    written.push(
      writeCartDrawerStub(projectRoot, config),
      writeCartSidebarRailStub(projectRoot, config),
    );
  }
  return written.filter((p): p is string => Boolean(p));
}
