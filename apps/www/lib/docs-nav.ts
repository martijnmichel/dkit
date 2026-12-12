export type DocsNavIcon =
  | "compass"
  | "rocket"
  | "terminal"
  | "library"
  | "palette"
  | "languages"
  | "bot"
  | "module"
  | "recipe";

export type DocsNavLink = {
  href: string;
  title: string;
  description?: string;
  icon?: DocsNavIcon;
  /** Directus Material Symbol when icon === "module" */
  directusIcon?: string;
  /** Premium module / recipe — small sidebar chip */
  premium?: boolean;
};

export type DocsNavModuleGroup = {
  id: string;
  title: string;
  items: DocsNavLink[];
};

export type DocsNavSection = {
  title: string;
  items: DocsNavLink[];
  /** When set, rendered as collapsible groups under `items` (e.g. Overview). */
  moduleGroups?: DocsNavModuleGroup[];
};

/** Module docs sidebar categories (order = display order). */
export const MODULE_CATEGORIES = [
  { id: "site-chrome", title: "Site chrome" },
  { id: "content", title: "Content" },
  { id: "commerce", title: "Commerce" },
  { id: "hospitality", title: "Hospitality" },
  { id: "people-places", title: "People & places" },
  { id: "forms", title: "Forms" },
] as const;

export type ModuleNavCategory = (typeof MODULE_CATEGORIES)[number]["id"];

export const DOCS_GUIDES: DocsNavLink[] = [
  {
    href: "/docs/why/",
    title: "Why dkit",
    description: "What the CLI is for",
    icon: "compass",
  },
  {
    href: "/docs/getting-started/",
    title: "Getting started",
    description: "From empty folder to first module",
    icon: "rocket",
  },
  {
    href: "/docs/cli/",
    title: "CLI reference",
    description: "create, setup, init, add, deploy, list, doctor",
    icon: "terminal",
  },
  {
    href: "/docs/services/",
    title: "Services",
    description: "Fetch helpers in lib/dkit",
    icon: "library",
  },
  {
    href: "/docs/localization/",
    title: "Localization",
    description: "Multilocale + Directus translations",
    icon: "languages",
  },
  {
    href: "/docs/ui-kits/",
    title: "UI kits",
    description: "shadcn, minimal, themes",
    icon: "palette",
  },
  {
    href: "/docs/mcp/",
    title: "MCP server",
    description: "Agent tooling for dkit",
    icon: "bot",
  },
  {
    href: "/docs/premium/",
    title: "Premium modules",
    description: "Open core + page-builder, cart, and recipes",
    icon: "library",
  },
];

function moduleLink(m: {
  id: string;
  title: string;
  icon?: string;
  premium?: boolean;
}): DocsNavLink {
  return {
    href: `/docs/modules/${m.id}/`,
    title: m.title,
    description: m.id,
    icon: "module",
    directusIcon: m.icon,
    premium: m.premium,
  };
}

export function docsNavSections(
  modules: Array<{
    id: string;
    title: string;
    icon?: string;
    category?: string | null;
    premium?: boolean;
  }>,
  recipes: Array<{ id: string; title: string; premium?: boolean }> = [],
): DocsNavSection[] {
  const byCat = new Map<string, typeof modules>();
  const uncategorized: typeof modules = [];

  for (const m of modules) {
    const cat = m.category?.trim();
    if (!cat) {
      uncategorized.push(m);
      continue;
    }
    const list = byCat.get(cat) ?? [];
    list.push(m);
    byCat.set(cat, list);
  }

  const moduleGroups: DocsNavModuleGroup[] = MODULE_CATEGORIES.filter((c) =>
    byCat.has(c.id),
  ).map((c) => {
    const items = (byCat.get(c.id) ?? [])
      .slice()
      .sort((a, b) => a.title.localeCompare(b.title))
      .map(moduleLink);
    return { id: c.id, title: c.title, items };
  });

  if (uncategorized.length) {
    moduleGroups.push({
      id: "other",
      title: "Other",
      items: uncategorized
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title))
        .map(moduleLink),
    });
  }

  return [
    { title: "Guides", items: DOCS_GUIDES },
    {
      title: "Modules",
      items: [
        {
          href: "/docs/modules/",
          title: "Overview",
          description: "Browse installable modules",
          icon: "module",
          directusIcon: "widgets",
        },
      ],
      moduleGroups,
    },
    {
      title: "Recipes",
      items: [
        {
          href: "/docs/recipes/",
          title: "Overview",
          description: "Full-site starters",
          icon: "recipe",
          directusIcon: "auto_awesome_mosaic",
        },
        ...recipes.map((r) => ({
          href: `/docs/recipes/${r.id}/`,
          title: r.title,
          description: r.id,
          icon: "recipe" as const,
          directusIcon: "auto_awesome_mosaic",
          premium: r.premium,
        })),
      ],
    },
  ];
}
