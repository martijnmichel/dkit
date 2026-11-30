import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { moduleHref } from "@/lib/dkit/paths";
import {
  ProjectsCarouselClient,
  type ProjectSlide,
} from "./projects-carousel-client";

/** Uses your project's shadcn carousel — full-bleed, one project per slide. */
export async function ProjectsCarousel() {
  const projects = await getProjects();
  const slides: ProjectSlide[] = await Promise.all(
    projects.map(async (project) => ({
      id: project.id,
      title: project.title,
      href: await moduleHref("projects", project.slug),
      summary: project.summary,
      client: project.client,
      location: project.location,
      imageUrl: projectImageUrl(project),
    })),
  );

  return <ProjectsCarouselClient slides={slides} />;
}
