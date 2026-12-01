import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const targets = [
  path.join(root, "components/dkit"),
  path.join(root, "lib/dkit"),
  path.join(root, "dkit.json"),
  path.join(root, "styles/dkit"),
];

const scaffoldedAppDirs = [
  "[slug]",
  "blog",
  "booking",
  "composed",
  "contact",
  "contact-form",
  "faq",
  "pages",
  "projects",
  "services",
  "team",
  "testimonials",
];

// Mistaken scaffolds outside [locale]
for (const name of scaffoldedAppDirs) {
  targets.push(path.join(root, "app", name));
}

// Locale-segment scaffolds
const localeDir = path.join(root, "app", "[locale]");
for (const name of scaffoldedAppDirs) {
  targets.push(path.join(localeDir, name));
}

for (const target of targets) {
  if (!fs.existsSync(target)) continue;
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`removed ${path.relative(root, target)}`);
}

function removeDkitCollisionDirs(dir, label) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (!name.includes("-dkit")) continue;
    const abs = path.join(dir, name);
    fs.rmSync(abs, { recursive: true, force: true });
    console.log(`removed ${label}/${name}`);
  }
}

removeDkitCollisionDirs(path.join(root, "app"), "app");
removeDkitCollisionDirs(localeDir, "app/[locale]");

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
export async function SiteBrand(_props?: {
  showTagline?: boolean;
  homeHref?: string;
}) {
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
  return {
    translations: {
      _and: [
        { languages_code: { _eq: locale } },
        ...fields.map((field) => ({ [field]: { _nempty: true } })),
      ],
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
