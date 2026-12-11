import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";

export type DocsGuideMeta = {
  title: string;
  description: string;
  /** Optional override for the visible H1 (defaults to title). */
  heading?: string;
  /** Optional comma-separated keywords in frontmatter → string[]. */
  keywords?: string[];
};

export type DocsGuide = DocsGuideMeta & {
  slug: string;
  body: string;
  /** H2 headings for the on-this-page rail. */
  toc: Array<{ id: string; label: string }>;
};

const CONTENT_DIR = join(process.cwd(), "content", "guides");

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseFrontmatter(raw: string): { meta: DocsGuideMeta; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error("Guide markdown must start with YAML frontmatter (---).");
  }

  const yaml = match[1]!;
  const body = match[2]!.trimStart();
  const meta: Record<string, string> = {};

  for (const line of yaml.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf(":");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    meta[key] = value;
  }

  if (!meta.title || !meta.description) {
    throw new Error("Guide frontmatter requires title and description.");
  }

  const keywords = meta.keywords
    ? meta.keywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean)
    : undefined;

  return {
    meta: {
      title: meta.title,
      description: meta.description,
      heading: meta.heading,
      keywords,
    },
    body,
  };
}

function extractToc(body: string): Array<{ id: string; label: string }> {
  const toc: Array<{ id: string; label: string }> = [];
  for (const line of body.split(/\r?\n/)) {
    const m = line.match(/^##\s+(.+)$/);
    if (!m) continue;
    const label = m[1]!.replace(/[`*_]/g, "").trim();
    toc.push({ id: slugifyHeading(label), label });
  }
  return toc;
}

/**
 * Markdown SEO / long guides: `content/guides/<slug>.md` → `/docs/<slug>/`.
 * Not the same as sidebar `DOCS_GUIDES` (those can stay TSX-only).
 */
export function listDocsGuides(): Array<{
  slug: string;
  href: string;
  lastModified: Date;
}> {
  let names: string[];
  try {
    names = readdirSync(CONTENT_DIR);
  } catch {
    return [];
  }

  return names
    .filter((name) => name.endsWith(".md"))
    .map((name) => {
      const slug = name.slice(0, -3);
      const file = join(CONTENT_DIR, name);
      return {
        slug,
        href: `/docs/${slug}/`,
        lastModified: statSync(file).mtime,
      };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

/** Load a markdown guide from `content/guides/<slug>.md` (build-time). */
export function loadDocsGuide(slug: string): DocsGuide {
  const file = join(CONTENT_DIR, `${slug}.md`);
  const raw = readFileSync(file, "utf8");
  const { meta, body } = parseFrontmatter(raw);
  return {
    slug,
    ...meta,
    body,
    toc: extractToc(body),
  };
}

export function headingIdFromChildren(children: ReactNode): string {
  const text = flattenText(children);
  return slugifyHeading(text);
}

function flattenText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join("");
  if (typeof node === "object" && "props" in node) {
    const props = (node as { props?: { children?: ReactNode } }).props;
    return flattenText(props?.children);
  }
  return "";
}
