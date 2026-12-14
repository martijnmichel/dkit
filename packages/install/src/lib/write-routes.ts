import fs from "node:fs";
import path from "node:path";
import type {
  BlockRouteKind,
  DkitProjectConfig,
  Framework,
  RegistryIndex,
} from "@dkit/shared";
import {
  blockExportName,
  blockPrimaryUiRel,
  blockUiDestRel,
} from "./block-paths.js";
import { shouldEmitSetRequestLocale } from "./next-intl-compat.js";
import {
  appRouteFsSegments,
  basePathToFsSegments,
  resolveLocaleFolder,
} from "./routes.js";

/** Selected block ids that declare a `route` (need a module basePath). */
export function blockIdsWithRoutes(
  blockIds: string[],
  index: RegistryIndex,
): string[] {
  return blockIds.filter((id) => {
    const item = index.items.find((i) => i.id === id);
    return item?.type === "dkit:block" && Boolean(item.route?.kind);
  });
}

/** Concrete UI file + named export for a scaffolded route. */
export type RouteTarget = {
  blockId: string;
  /** Component export, e.g. BlogListCards */
  exportName: string;
  /** Import path, e.g. @/components/dkit/blog/list-cards */
  importPath: string;
  /** Registry slot when known (page owns chrome; form gets a scaffold heading). */
  slot?: string;
};

/**
 * Map route kinds → direct import targets from installed blocks.
 * When `slotPrimaries` is set, only the primary block for each slot contributes
 * (so two list variants don’t both claim the index page).
 */
/** When several blocks claim the same route kind, prefer page → list → detail. */
const ROUTE_SLOT_PRIORITY = ["page", "list", "detail", "fragment"];

function routeSlotRank(slot: string | undefined): number {
  if (!slot) return ROUTE_SLOT_PRIORITY.length;
  const i = ROUTE_SLOT_PRIORITY.indexOf(slot);
  return i === -1 ? ROUTE_SLOT_PRIORITY.length : i;
}

export function routeTargetsFromBlocks(
  blocks: Array<{
    manifest: {
      id?: string;
      route?: { kind: BlockRouteKind };
      slot?: string;
    };
    uiFiles?: Array<{ rel: string }>;
  }>,
  opts: {
    componentsAlias: string;
    moduleId: string;
    framework: Framework;
    slotPrimaries?: Record<string, string>;
  },
): Partial<Record<BlockRouteKind, RouteTarget>> {
  const { componentsAlias, moduleId, framework, slotPrimaries } = opts;
  const alias = componentsAlias.replace(/\/$/, "");
  const out: Partial<Record<BlockRouteKind, RouteTarget>> = {};
  const slotForKind: Partial<Record<BlockRouteKind, string | undefined>> = {};

  for (const b of blocks) {
    const kind = b.manifest.route?.kind;
    const id = b.manifest.id;
    if (!kind || !id) continue;
    const slot = b.manifest.slot;
    if (slot && slotPrimaries?.[slot] && slotPrimaries[slot] !== id) {
      continue;
    }

    const existingSlot = slotForKind[kind];
    if (
      out[kind] &&
      routeSlotRank(slot) >= routeSlotRank(existingSlot)
    ) {
      continue;
    }

    const uiRel = blockPrimaryUiRel(id, b.uiFiles ?? [{ rel: `${id}.tsx` }]);
    const destRel = blockUiDestRel(moduleId, id, framework, uiRel);
    const stem = destRel
      .replace(/\\/g, "/")
      .replace(/\.(tsx|ts|jsx|js|vue)$/i, "");
    const importPath =
      framework === "nuxt"
        ? `${alias}/${moduleId}/${stem}.vue`
        : `${alias}/${moduleId}/${stem}`;

    out[kind] = {
      blockId: id,
      exportName: blockExportName(id),
      importPath,
      slot,
    };
    slotForKind[kind] = slot;
  }
  return out;
}

/** @deprecated use routeTargetsFromBlocks — kept for summary URL kind checks */
export function routeExportsFromBlocks(
  blocks: Array<{
    manifest: {
      id?: string;
      route?: { kind: BlockRouteKind };
      slot?: string;
    };
    uiFiles?: Array<{ rel: string }>;
  }>,
  slotPrimaries?: Record<string, string>,
): Partial<Record<BlockRouteKind, string>> {
  const targets = routeTargetsFromBlocks(blocks, {
    componentsAlias: "@/components/dkit",
    moduleId: "_",
    framework: "next",
    slotPrimaries,
  });
  const out: Partial<Record<BlockRouteKind, string>> = {};
  for (const [kind, target] of Object.entries(targets) as Array<
    [BlockRouteKind, RouteTarget]
  >) {
    out[kind] = target.exportName;
  }
  return out;
}

/** `/` + `about` → `/about`; `/pages` + `about` → `/pages/about` */
export function joinModulePath(
  basePath: string,
  ...parts: string[]
): string {
  const base = !basePath || basePath === "/" ? "" : basePath.replace(/\/$/, "");
  const rest = parts
    .map((p) => p.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .join("/");
  const joined = `${base}/${rest}`.replace(/\/{2,}/g, "/");
  return joined.startsWith("/") ? joined : `/${joined}`;
}

function resolveAppRoot(
  projectRoot: string,
  framework: Framework,
): { kind: "app" | "pages"; root: string } | null {
  if (framework === "next") {
    for (const rel of ["app", "src/app"]) {
      const abs = path.join(projectRoot, rel);
      if (fs.existsSync(abs)) return { kind: "app", root: abs };
    }
    for (const rel of ["pages", "src/pages"]) {
      const abs = path.join(projectRoot, rel);
      if (fs.existsSync(abs)) return { kind: "pages", root: abs };
    }
    return null;
  }
  for (const rel of ["pages", "app/pages", "src/pages"]) {
    const abs = path.join(projectRoot, rel);
    if (fs.existsSync(abs)) return { kind: "pages", root: abs };
  }
  return null;
}

type RouteWriteResult = { written?: string; skipped?: string; note?: string };

function writeStaticBasePathPage(opts: {
  projectRoot: string;
  config: DkitProjectConfig;
  moduleId: string;
  basePath: string;
  overwrite: boolean;
  target: RouteTarget;
  /** Optional page heading for form-style pages */
  heading?: string;
}): RouteWriteResult {
  const { config, basePath, overwrite, target, heading } = opts;
  const { exportName, importPath } = target;
  const framework = config.framework;
  const app = resolveAppRoot(opts.projectRoot, framework);
  if (!app) {
    return {
      note: `No app/ or pages/ router found — add a page at ${basePath} that imports ${exportName} from ${importPath}`,
    };
  }

  const localeSeg =
    framework === "next" && app.kind === "app"
      ? resolveLocaleFolder(config, app.root)
      : null;
  const segments =
    framework === "next" && app.kind === "app"
      ? appRouteFsSegments(opts.projectRoot, framework, basePath, config)
      : basePathToFsSegments(basePath);
  const localeParam = localeSeg ? localeParamName(localeSeg) : null;

  if (framework === "next" && app.kind === "app") {
    const dir = path.join(app.root, ...segments);
    const file = path.join(dir, "page.tsx");
    if (fs.existsSync(file) && !overwrite) {
      return { skipped: file };
    }
    fs.mkdirSync(dir, { recursive: true });
    // Only product list/browse blocks accept searchParams; others typecheck-fail.
    const passSearchParams = opts.moduleId === "products";
    const contents = localeParam
      ? nextLocaleIndexPage({
          projectRoot: opts.projectRoot,
          importPath,
          exportName,
          localeParam,
          heading,
          localeAdapter: config.localeAdapter,
          passSearchParams,
        })
      : nextIndexPage({ importPath, exportName, heading, passSearchParams });
    fs.writeFileSync(file, contents, "utf8");
    return {
      written: file,
      note: localeParam
        ? `URL: /{${localeParam}}${normalizeUrl(basePath) === "/" ? "" : normalizeUrl(basePath)}`
        : `URL: ${normalizeUrl(basePath)}`,
    };
  }

  if (framework === "nuxt") {
    const file = path.join(app.root, ...segments, "index.vue");
    if (fs.existsSync(file) && !overwrite) {
      return { skipped: file };
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const templateBody =
      heading != null
        ? `  <main class="container mx-auto py-16">
    <h1 class="mb-8 text-2xl font-semibold tracking-tight">${heading}</h1>
    <${exportName} />
  </main>`
        : `  <${exportName} />`;
    const contents = `<script setup lang="ts">
import { ${exportName} } from "${importPath}"
</script>

<template>
${templateBody}
</template>
`;
    fs.writeFileSync(file, contents, "utf8");
    return { written: file, note: `URL: ${normalizeUrl(basePath)}` };
  }

  // Next pages router
  const pagesSegments = basePathToFsSegments(basePath);
  const file = path.join(app.root, ...pagesSegments, "index.tsx");
  if (fs.existsSync(file) && !overwrite) {
    return { skipped: file };
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const pagesBody =
    heading != null
      ? `  return (
    <main className="container mx-auto py-16">
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">${heading}</h1>
      <${exportName} />
    </main>
  );`
      : `  return <${exportName} />;`;
  const contents = `import { ${exportName} } from "${importPath}";

export default function Page() {
${pagesBody}
}
`;
  fs.writeFileSync(file, contents, "utf8");
  return { written: file, note: `URL: ${normalizeUrl(basePath)}` };
}

/**
 * Scaffold the module basePath index page (list slot).
 * - base `/blog` → `app/blog/page.tsx`
 * - with `app/[locale]` → `app/[locale]/blog/page.tsx`
 */
export function writeModuleIndexRoute(
  projectRoot: string,
  config: DkitProjectConfig,
  moduleId: string,
  basePath: string,
  overwrite: boolean,
  target: RouteTarget,
): RouteWriteResult {
  return writeStaticBasePathPage({
    projectRoot,
    config,
    moduleId,
    basePath,
    overwrite,
    target,
  });
}

/**
 * Scaffold a static page at the module basePath that renders the Form slot.
 * - base `/contact` → `app/contact/page.tsx` (or `pages/contact/index.vue`)
 */
export function writeModuleFormRoute(
  projectRoot: string,
  config: DkitProjectConfig,
  moduleId: string,
  basePath: string,
  overwrite: boolean,
  target: RouteTarget,
): RouteWriteResult {
  return writeStaticBasePathPage({
    projectRoot,
    config,
    moduleId,
    basePath,
    overwrite,
    target,
    // Page-slot blocks (e.g. cart-page) own their heading; form slots get one.
    heading: target.slot === "page" ? undefined : formPageHeading(moduleId),
  });
}

function normalizeUrl(basePath: string): string {
  if (!basePath || basePath === "/") return "/";
  return basePath.startsWith("/") ? basePath : `/${basePath}`;
}

/**
 * Scaffold a dynamic `[slug]` route under the module basePath.
 * - base `/` → `app/[slug]/page.tsx` (or `pages/[slug].vue`)
 * - base `/pages` → `app/pages/[slug]/page.tsx`
 * - with `app/[locale]` → `app/[locale]/pages/[slug]/page.tsx`
 */
export function writeModuleSlugRoute(
  projectRoot: string,
  config: DkitProjectConfig,
  _moduleId: string,
  basePath: string,
  overwrite: boolean,
  target: RouteTarget,
): RouteWriteResult {
  const { exportName, importPath } = target;
  const framework = config.framework;
  const app = resolveAppRoot(projectRoot, framework);
  if (!app) {
    return {
      note: `No app/ or pages/ router found — create a [slug] route under ${joinModulePath(basePath, ":slug")}`,
    };
  }

  const localeSeg =
    framework === "next" && app.kind === "app"
      ? resolveLocaleFolder(config, app.root)
      : null;
  const localeParam = localeSeg ? localeParamName(localeSeg) : null;
  const segments =
    framework === "next" && app.kind === "app"
      ? [...appRouteFsSegments(projectRoot, framework, basePath, config), "[slug]"]
      : [...basePathToFsSegments(basePath), "[slug]"];

  if (framework === "next" && app.kind === "app") {
    const dir = path.join(app.root, ...segments);
    const file = path.join(dir, "page.tsx");
    if (fs.existsSync(file) && !overwrite) {
      return { skipped: file };
    }
    fs.mkdirSync(dir, { recursive: true });
    const contents = localeParam
      ? nextLocaleSlugPage({
          projectRoot,
          importPath,
          exportName,
          localeParam,
          localeAdapter: config.localeAdapter,
        })
      : `import { ${exportName} } from "${importPath}";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <${exportName} slug={slug} />;
}
`;
    fs.writeFileSync(file, contents, "utf8");
    return {
      written: file,
      note:
        basePath === "/"
          ? localeParam
            ? `URLs: /{${localeParam}}/{slug}`
            : `URLs: /{slug}  (root catch-all — avoid colliding top-level routes)`
          : localeParam
            ? `URLs: /{${localeParam}}${joinModulePath(basePath, "{slug}")}`
            : `URLs: ${joinModulePath(basePath, "{slug}")}`,
    };
  }

  // Next pages router or Nuxt
  const file =
    framework === "nuxt"
      ? path.join(app.root, ...segments) + ".vue"
      : path.join(app.root, ...segments) + ".tsx";

  if (fs.existsSync(file) && !overwrite) {
    return { skipped: file };
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });

  if (framework === "nuxt") {
    const contents = `<script setup lang="ts">
import { ${exportName} } from "${importPath}"
const route = useRoute()
const slug = computed(() => String(route.params.slug ?? ''))
</script>

<template>
  <${exportName} :slug="slug" />
</template>
`;
    fs.writeFileSync(file, contents, "utf8");
  } else {
    const contents = `import { ${exportName} } from "${importPath}";

export default function Page() {
  // pages router — prefer app/ router for async Server Components
  return null;
}
`;
    fs.writeFileSync(file, contents, "utf8");
  }

  return {
    written: file,
    note:
      basePath === "/"
        ? `URLs: /{slug}`
        : `URLs: ${joinModulePath(basePath, "{slug}")}`,
  };
}

/**
 * Scaffold `/…/category/[slug]` that reuses the list block with `categorySlug`.
 * No separate category slot — same primary as the module index list.
 * - base `/products` → `app/products/category/[slug]/page.tsx`
 */
export function writeModuleCategoryRoute(
  projectRoot: string,
  config: DkitProjectConfig,
  _moduleId: string,
  basePath: string,
  overwrite: boolean,
  target: RouteTarget,
): RouteWriteResult {
  const { exportName, importPath } = target;
  const framework = config.framework;
  if (framework !== "next") {
    return {
      note: `Category path routes are Next-only for now (${exportName})`,
    };
  }
  const app = resolveAppRoot(projectRoot, framework);
  if (!app || app.kind !== "app") {
    return {
      note: `No app/ router found — add ${joinModulePath(basePath, "category", ":slug")} for ${exportName}`,
    };
  }

  const localeSeg = resolveLocaleFolder(config, app.root);
  const localeParam = localeSeg ? localeParamName(localeSeg) : null;
  const segments = [
    ...appRouteFsSegments(projectRoot, framework, basePath, config),
    "category",
    "[slug]",
  ];
  const dir = path.join(app.root, ...segments);
  const file = path.join(dir, "page.tsx");
  if (fs.existsSync(file) && !overwrite) {
    return { skipped: file };
  }
  fs.mkdirSync(dir, { recursive: true });

  const contents = localeParam
    ? nextLocaleCategoryPage({
        projectRoot,
        importPath,
        exportName,
        localeParam,
        localeAdapter: config.localeAdapter,
      })
    : `import { ${exportName} } from "${importPath}";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  return (
    <${exportName} searchParams={searchParams} categorySlug={slug} />
  );
}
`;
  fs.writeFileSync(file, contents, "utf8");
  return {
    written: file,
    note: localeParam
      ? `URLs: /{${localeParam}}${joinModulePath(basePath, "category", "{slug}")}`
      : `URLs: ${joinModulePath(basePath, "category", "{slug}")}`,
  };
}

/** `[locale]` → `locale` */
function localeParamName(segment: string): string {
  const m = /^\[([^\]]+)\]$/.exec(segment);
  return m?.[1] ?? "locale";
}

/** App Router index — optionally forward searchParams (product browse filters). */
function nextIndexPage(opts: {
  importPath: string;
  exportName: string;
  heading?: string;
  passSearchParams?: boolean;
}): string {
  const { importPath, exportName, heading, passSearchParams } = opts;
  const child =
    passSearchParams === true
      ? `<${exportName} searchParams={searchParams} />`
      : `<${exportName} />`;
  const render =
    heading != null
      ? `  return (
    <main className="container mx-auto py-16">
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">${heading}</h1>
      ${child}
    </main>
  );`
      : `  return ${child};`;

  if (passSearchParams === true) {
    return `import { ${exportName} } from "${importPath}";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
${render}
}
`;
  }

  return `import { ${exportName} } from "${importPath}";

export default async function Page() {
${render}
}
`;
}

function nextLocaleIndexPage(opts: {
  projectRoot: string;
  importPath: string;
  exportName: string;
  localeParam: string;
  heading?: string;
  localeAdapter?: string;
  passSearchParams?: boolean;
}): string {
  const {
    projectRoot,
    importPath,
    exportName,
    localeParam,
    heading,
    localeAdapter,
    passSearchParams,
  } = opts;
  const withSetLocale = shouldEmitSetRequestLocale(
    projectRoot,
    localeAdapter,
  );
  const child =
    passSearchParams === true
      ? `<${exportName} searchParams={searchParams} />`
      : `<${exportName} />`;
  const render =
    heading != null
      ? `  return (
    <main className="container mx-auto py-16">
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">${heading}</h1>
      ${child}
    </main>
  );`
      : `  return ${child};`;

  const pageProps =
    passSearchParams === true
      ? `{
  params,
  searchParams,
}: {
  params: Promise<{ ${localeParam}: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}`
      : `{
  params,
}: {
  params: Promise<{ ${localeParam}: string }>;
}`;

  return `${withSetLocale ? `import { setRequestLocale } from "next-intl/server";\n` : ""}import { ${exportName} } from "${importPath}";

export default async function Page(${pageProps}) {
  const { ${localeParam} } = await params;
${withSetLocale ? `  setRequestLocale(${localeParam});\n` : ""}${render}
}
`;
}

function nextLocaleSlugPage(opts: {
  projectRoot: string;
  importPath: string;
  exportName: string;
  localeParam: string;
  localeAdapter?: string;
}): string {
  const {
    projectRoot,
    importPath,
    exportName,
    localeParam,
    localeAdapter,
  } = opts;
  const withSetLocale = shouldEmitSetRequestLocale(
    projectRoot,
    localeAdapter,
  );

  return `${withSetLocale ? `import { setRequestLocale } from "next-intl/server";\n` : ""}import { ${exportName} } from "${importPath}";

export default async function Page({
  params,
}: {
  params: Promise<{ ${localeParam}: string; slug: string }>;
}) {
  const { ${localeParam}, slug } = await params;
${withSetLocale ? `  setRequestLocale(${localeParam});\n` : ""}  return <${exportName} slug={slug} />;
}
`;
}

function nextLocaleCategoryPage(opts: {
  projectRoot: string;
  importPath: string;
  exportName: string;
  localeParam: string;
  localeAdapter?: string;
}): string {
  const {
    projectRoot,
    importPath,
    exportName,
    localeParam,
    localeAdapter,
  } = opts;
  const withSetLocale = shouldEmitSetRequestLocale(
    projectRoot,
    localeAdapter,
  );

  return `${withSetLocale ? `import { setRequestLocale } from "next-intl/server";\n` : ""}import { ${exportName} } from "${importPath}";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ ${localeParam}: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { ${localeParam}, slug } = await params;
${withSetLocale ? `  setRequestLocale(${localeParam});\n` : ""}  return (
    <${exportName} searchParams={searchParams} categorySlug={slug} />
  );
}
`;
}

function humanizeModuleId(moduleId: string): string {
  return moduleId
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

/** contact-form → Contact (page title for visitors). */
function formPageHeading(moduleId: string): string {
  return humanizeModuleId(moduleId).replace(/\s+Form$/i, "") || "Contact";
}
