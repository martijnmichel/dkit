import type { MetadataRoute } from "next";
import { RECIPE_STATIC_PATHS } from "@/lib/seo";
import { modules, joinModulePath, moduleBasePath } from "@/lib/dkit/config";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = RECIPE_STATIC_PATHS.map((p) => ({
    url: new URL(p, siteUrl).toString(),
    changeFrequency: p === "/" ? "weekly" : "monthly",
    priority: p === "/" ? 1 : 0.7,
  }));

  try {
    if ("blog" in modules) {
      const { getBlogPosts } = await import("@/lib/dkit/blog");
      const posts = await getBlogPosts({ limit: 100 });
      for (const post of posts) {
        if (!post.slug) continue;
        entries.push({
          url: new URL(joinModulePath(moduleBasePath("blog"), post.slug), siteUrl).toString(),
          changeFrequency: "weekly",
          priority: 0.6,
        });
      }
    }
  } catch {
    /* optional */
  }

  try {
    if ("projects" in modules) {
      const { getProjects } = await import("@/lib/dkit/projects");
      const rows = await getProjects({ limit: 100 });
      for (const row of rows) {
        if (!row.slug) continue;
        entries.push({
          url: new URL(joinModulePath(moduleBasePath("projects"), row.slug), siteUrl).toString(),
          changeFrequency: "monthly",
          priority: 0.6,
        });
      }
    }
  } catch {
    /* optional */
  }

  try {
    if ("pages" in modules) {
      const { getPages } = await import("@/lib/dkit/pages");
      const rows = await getPages({ limit: 100 });
      for (const row of rows) {
        if (!row.slug) continue;
        entries.push({
          url: new URL(joinModulePath(moduleBasePath("pages"), row.slug), siteUrl).toString(),
          changeFrequency: "monthly",
          priority: 0.5,
        });
      }
    }
  } catch {
    /* optional */
  }

  return entries;
}
