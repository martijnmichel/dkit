/* auto-generated — do not edit */
import type { ComponentType, ReactNode } from "react";
import {
  matchPreviewPath,
  normalizePreviewPath,
  type PreviewRoutePattern,
} from "@/preview/match-route";

export type RecipePreviewModule = {
  Page: ComponentType<{ params?: Promise<Record<string, string>> }>;
  Layout: ComponentType<{ children: ReactNode }>;
  params: Record<string, string>;
  path: string;
};

export const PREVIEW_RECIPE_IDS = ["artist","blog","business","influencer","restaurant"] as const;
export type PreviewRecipeId = (typeof PREVIEW_RECIPE_IDS)[number];

const ROUTES: Record<string, PreviewRoutePattern[]> = {
  "artist": [
    {
      "pattern": "/",
      "importPath": "page"
    },
    {
      "pattern": "/contact",
      "importPath": "contact/page"
    },
    {
      "pattern": "/pages/:slug",
      "importPath": "pages/[slug]/page"
    },
    {
      "pattern": "/testimonials",
      "importPath": "testimonials/page"
    },
    {
      "pattern": "/work",
      "importPath": "work/page"
    },
    {
      "pattern": "/work/:slug",
      "importPath": "work/[slug]/page"
    }
  ],
  "blog": [
    {
      "pattern": "/",
      "importPath": "page"
    },
    {
      "pattern": "/blog",
      "importPath": "blog/page"
    },
    {
      "pattern": "/blog/:slug",
      "importPath": "blog/[slug]/page"
    },
    {
      "pattern": "/contact",
      "importPath": "contact/page"
    },
    {
      "pattern": "/pages/:slug",
      "importPath": "pages/[slug]/page"
    }
  ],
  "business": [
    {
      "pattern": "/",
      "importPath": "page"
    },
    {
      "pattern": "/careers",
      "importPath": "careers/page"
    },
    {
      "pattern": "/careers/:slug",
      "importPath": "careers/[slug]/page"
    },
    {
      "pattern": "/contact",
      "importPath": "contact/page"
    },
    {
      "pattern": "/faq",
      "importPath": "faq/page"
    },
    {
      "pattern": "/locations",
      "importPath": "locations/page"
    },
    {
      "pattern": "/locations/:slug",
      "importPath": "locations/[slug]/page"
    },
    {
      "pattern": "/pages/:slug",
      "importPath": "pages/[slug]/page"
    },
    {
      "pattern": "/services",
      "importPath": "services/page"
    },
    {
      "pattern": "/services/:slug",
      "importPath": "services/[slug]/page"
    },
    {
      "pattern": "/team",
      "importPath": "team/page"
    },
    {
      "pattern": "/team/:slug",
      "importPath": "team/[slug]/page"
    },
    {
      "pattern": "/testimonials",
      "importPath": "testimonials/page"
    }
  ],
  "influencer": [
    {
      "pattern": "/",
      "importPath": "page"
    },
    {
      "pattern": "/blog",
      "importPath": "blog/page"
    },
    {
      "pattern": "/blog/:slug",
      "importPath": "blog/[slug]/page"
    },
    {
      "pattern": "/book",
      "importPath": "book/page"
    },
    {
      "pattern": "/collabs",
      "importPath": "collabs/page"
    },
    {
      "pattern": "/collabs/:slug",
      "importPath": "collabs/[slug]/page"
    },
    {
      "pattern": "/contact",
      "importPath": "contact/page"
    },
    {
      "pattern": "/pages/:slug",
      "importPath": "pages/[slug]/page"
    },
    {
      "pattern": "/testimonials",
      "importPath": "testimonials/page"
    }
  ],
  "restaurant": [
    {
      "pattern": "/",
      "importPath": "page"
    },
    {
      "pattern": "/book",
      "importPath": "book/page"
    },
    {
      "pattern": "/contact",
      "importPath": "contact/page"
    },
    {
      "pattern": "/faq",
      "importPath": "faq/page"
    },
    {
      "pattern": "/menu",
      "importPath": "menu/page"
    },
    {
      "pattern": "/menu/:slug",
      "importPath": "menu/[slug]/page"
    },
    {
      "pattern": "/pages/:slug",
      "importPath": "pages/[slug]/page"
    }
  ]
};

async function importPage(recipeId: string, importPath: string) {
  switch (`${recipeId}:${importPath}`) {
    case "artist:page":
      return (await import("@/preview/recipes/artist/page")).default;
    case "artist:contact/page":
      return (await import("@/preview/recipes/artist/contact/page")).default;
    case "artist:pages/[slug]/page":
      return (await import("@/preview/recipes/artist/pages/[slug]/page")).default;
    case "artist:testimonials/page":
      return (await import("@/preview/recipes/artist/testimonials/page")).default;
    case "artist:work/page":
      return (await import("@/preview/recipes/artist/work/page")).default;
    case "artist:work/[slug]/page":
      return (await import("@/preview/recipes/artist/work/[slug]/page")).default;
    case "blog:page":
      return (await import("@/preview/recipes/blog/page")).default;
    case "blog:blog/page":
      return (await import("@/preview/recipes/blog/blog/page")).default;
    case "blog:blog/[slug]/page":
      return (await import("@/preview/recipes/blog/blog/[slug]/page")).default;
    case "blog:contact/page":
      return (await import("@/preview/recipes/blog/contact/page")).default;
    case "blog:pages/[slug]/page":
      return (await import("@/preview/recipes/blog/pages/[slug]/page")).default;
    case "business:page":
      return (await import("@/preview/recipes/business/page")).default;
    case "business:careers/page":
      return (await import("@/preview/recipes/business/careers/page")).default;
    case "business:careers/[slug]/page":
      return (await import("@/preview/recipes/business/careers/[slug]/page")).default;
    case "business:contact/page":
      return (await import("@/preview/recipes/business/contact/page")).default;
    case "business:faq/page":
      return (await import("@/preview/recipes/business/faq/page")).default;
    case "business:locations/page":
      return (await import("@/preview/recipes/business/locations/page")).default;
    case "business:locations/[slug]/page":
      return (await import("@/preview/recipes/business/locations/[slug]/page")).default;
    case "business:pages/[slug]/page":
      return (await import("@/preview/recipes/business/pages/[slug]/page")).default;
    case "business:services/page":
      return (await import("@/preview/recipes/business/services/page")).default;
    case "business:services/[slug]/page":
      return (await import("@/preview/recipes/business/services/[slug]/page")).default;
    case "business:team/page":
      return (await import("@/preview/recipes/business/team/page")).default;
    case "business:team/[slug]/page":
      return (await import("@/preview/recipes/business/team/[slug]/page")).default;
    case "business:testimonials/page":
      return (await import("@/preview/recipes/business/testimonials/page")).default;
    case "influencer:page":
      return (await import("@/preview/recipes/influencer/page")).default;
    case "influencer:blog/page":
      return (await import("@/preview/recipes/influencer/blog/page")).default;
    case "influencer:blog/[slug]/page":
      return (await import("@/preview/recipes/influencer/blog/[slug]/page")).default;
    case "influencer:book/page":
      return (await import("@/preview/recipes/influencer/book/page")).default;
    case "influencer:collabs/page":
      return (await import("@/preview/recipes/influencer/collabs/page")).default;
    case "influencer:collabs/[slug]/page":
      return (await import("@/preview/recipes/influencer/collabs/[slug]/page")).default;
    case "influencer:contact/page":
      return (await import("@/preview/recipes/influencer/contact/page")).default;
    case "influencer:pages/[slug]/page":
      return (await import("@/preview/recipes/influencer/pages/[slug]/page")).default;
    case "influencer:testimonials/page":
      return (await import("@/preview/recipes/influencer/testimonials/page")).default;
    case "restaurant:page":
      return (await import("@/preview/recipes/restaurant/page")).default;
    case "restaurant:book/page":
      return (await import("@/preview/recipes/restaurant/book/page")).default;
    case "restaurant:contact/page":
      return (await import("@/preview/recipes/restaurant/contact/page")).default;
    case "restaurant:faq/page":
      return (await import("@/preview/recipes/restaurant/faq/page")).default;
    case "restaurant:menu/page":
      return (await import("@/preview/recipes/restaurant/menu/page")).default;
    case "restaurant:menu/[slug]/page":
      return (await import("@/preview/recipes/restaurant/menu/[slug]/page")).default;
    case "restaurant:pages/[slug]/page":
      return (await import("@/preview/recipes/restaurant/pages/[slug]/page")).default;
    default: return null;
  }
}

async function loadLayout(id: string): Promise<ComponentType<{ children: ReactNode }> | null> {
  switch (id) {
    case "artist":
      return (await import("@/preview/recipes/artist/layout")).default;
    case "blog":
      return (await import("@/preview/recipes/blog/layout")).default;
    case "business":
      return (await import("@/preview/recipes/business/layout")).default;
    case "influencer":
      return (await import("@/preview/recipes/influencer/layout")).default;
    case "restaurant":
      return (await import("@/preview/recipes/restaurant/layout")).default;
    default: return null;
  }
}

export async function loadRecipePreview(
  id: string,
  pathname: string = "/",
): Promise<RecipePreviewModule | null> {
  const routes = ROUTES[id];
  if (!routes) return null;
  const path = normalizePreviewPath(pathname);
  const matched = matchPreviewPath(path, routes) ?? matchPreviewPath("/", routes);
  if (!matched) return null;
  const Page = await importPage(id, matched.importPath);
  const Layout = await loadLayout(id);
  if (!Page || !Layout) return null;
  return { Page, Layout, params: matched.params, path };
}

export { normalizePreviewPath };
