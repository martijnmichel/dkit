import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";
import {
  ProjectsCarouselClient,
  type ProjectSlide,
} from "./projects-carousel-client";

/** Minimal kit — CSS scroll-snap carousel with tiny prev/next JS. */
export async function ProjectsCarousel({
  basePath = moduleBasePath("projects", "/projects"),
}: {
  basePath?: string;
}) {
  const projects = await getProjects();
  const slides: ProjectSlide[] = projects.map((project) => ({
    id: project.id,
    title: project.title,
    href: joinModulePath(basePath, project.slug),
    summary: project.summary,
    client: project.client,
    location: project.location,
    imageUrl: projectImageUrl(project),
  }));

  return <ProjectsCarouselClient slides={slides} />;
}
