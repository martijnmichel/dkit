import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const keepApp = new Set(["layout.tsx", "globals.css", "_components", "[locale]"]);
const keepLocale = new Set(["layout.tsx", "page.tsx"]);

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

function clearDir(dir, keep, label) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (keep.has(name)) continue;
    const abs = path.join(dir, name);
    fs.rmSync(abs, { recursive: true, force: true });
    console.log(`removed ${label}/${name}`);
  }
}

clearDir(path.join(root, "app"), keepApp, "app");
clearDir(path.join(root, "app", "[locale]"), keepLocale, "app/[locale]");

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
export async function getSiteMetadata(_opts?: { path?: string }) {
  return {
    title: "dkit example (Next.js + next-intl)",
    description: "Playground for testing dkit multilocales",
  };
}
`,
);

writeStub(
  "lib/dkit/config.ts",
  `/** Stub — replaced by dkit init / add. */
export const multilocale = false as const;
export const defaultLocale = "en-US" as const;
export const localeAdapter = "none" as const;
export const collections = {} as const;
export const modules = {} as const;
export function moduleBasePath(_id: string, fallback = "/") {
  return fallback;
}
export function joinModulePath(basePath: string, ...parts: string[]) {
  const base = !basePath || basePath === "/" ? "" : basePath.replace(/\\/$/, "");
  const rest = parts.map((p) => p.replace(/^\\/+|\\/+$/g, "")).filter(Boolean).join("/");
  const joined = (base + "/" + rest).replace(/\\/{2,}/g, "/");
  return joined.startsWith("/") ? joined : "/" + joined;
}
`,
);

writeStub(
  "lib/dkit/helpers.ts",
  `/** Stub — replaced by dkit init / add. */
export function statusFilter(status) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}
export function queryLimit(limit) {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}
`,
);

writeStub(
  "lib/dkit/paths.ts",
  `/** Stub — replaced by dkit init / add. */
import { joinModulePath, moduleBasePath, multilocale } from "@/lib/dkit/config";

export function modulePath(moduleId, ...parts) {
  return joinModulePath(moduleBasePath(moduleId), ...parts);
}

export async function withLocalePrefix(pathname) {
  const path =
    !pathname || pathname === "/"
      ? "/"
      : pathname.startsWith("/")
        ? pathname
        : \`/\${pathname}\`;
  if (!multilocale) return path;
  try {
    const { getRequestLocale } = await import("@/lib/dkit/locale");
    const locale = await getRequestLocale();
    if (!locale) return path;
    if (path === "/") return \`/\${locale}\`;
    return \`/\${locale}\${path}\`;
  } catch {
    return path;
  }
}

export async function moduleHref(moduleId, ...parts) {
  return withLocalePrefix(modulePath(moduleId, ...parts));
}
`,
);

writeStub(
  "lib/dkit/locale.ts",
  `/** Stub — replaced when multilocales init/add runs. */
export async function getRequestLocale(): Promise<string> {
  return "en-US";
}
`,
);

writeStub(
  "lib/dkit/i18n.ts",
  `/** Stub — replaced when multilocales init/add runs. */
export function translationCode(languages_code) {
  if (typeof languages_code === "string") return languages_code;
  return languages_code?.code;
}
export function pickTranslation(rows, locale) {
  if (!Array.isArray(rows) || !rows.length) return undefined;
  return rows.find((r) => translationCode(r.languages_code) === locale);
}
export async function resolveLocale(explicit) {
  if (explicit) return explicit;
  return "en-US";
}
export function requireLocaleTranslation(locale, fields = ["title", "slug"]) {
  const translations = { languages_code: { _eq: locale } };
  for (const field of fields) translations[field] = { _nempty: true };
  return { translations };
}
export function requireLocaleTranslationBySlug(locale, slug) {
  return {
    translations: {
      languages_code: { _eq: locale },
      slug: { _eq: slug },
      title: { _nempty: true },
    },
  };
}
export function translationsDeepFilter(locale) {
  return { translations: { _filter: { languages_code: { _eq: locale } } } };
}
export function isUsableTranslation(trans, fields = ["title", "slug"]) {
  if (!trans) return false;
  return fields.every((f) => Boolean(String(trans[f] ?? "").trim()));
}
`,
);

console.log("Cleared dkit-generated files. .env.local kept (if present).");
console.log(
  "Re-install: pnpm dkit:reset   (or example:next-intl:reset from root)",
);
