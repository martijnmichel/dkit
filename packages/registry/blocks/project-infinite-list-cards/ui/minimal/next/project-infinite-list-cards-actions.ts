"use server";

import {
  getProjectsPage,
  projectImageUrl,
  type Paginated,
  type Project,
} from "@/lib/dkit/projects";
import { DEFAULT_PAGE_SIZE } from "@/lib/dkit/helpers";
import { moduleHref } from "@/lib/dkit/paths";

export type ProjectInfiniteRow = {
  id: string;
  title: string;
  href: string;
  summary: string | null;
  imageUrl: string | null;
};

export async function loadProjectInfinitePage(page: number): Promise<{
  rows: ProjectInfiniteRow[];
  pagination: Paginated<Project>["pagination"];
}> {
  const result = await getProjectsPage({ page, limit: DEFAULT_PAGE_SIZE });
  const rows = await Promise.all(
    result.data.map(async (project) => ({
      id: project.id,
      title: project.title,
      href: await moduleHref("projects", project.slug),
      summary: project.summary ?? null,
      imageUrl: projectImageUrl(project),
    })),
  );
  return { rows, pagination: result.pagination };
}
