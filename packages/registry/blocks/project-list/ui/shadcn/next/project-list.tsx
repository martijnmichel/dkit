import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";

/** Styled with shadcn theme tokens — inherits your app theme (Next shadcn/ui). */
export async function ProjectList({
  basePath = moduleBasePath("projects", "/projects"),
}: {
  basePath?: string;
}) {
  const projects = await getProjects();

  return (
    <div className="relative mx-auto max-w-3xl px-6 py-16 sm:py-20">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Portfolio
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Projects
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
          Selected work and case studies.
        </p>
      </header>

      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No published projects yet.
        </p>
      ) : (
        <ul className="grid gap-8 sm:grid-cols-2">
          {projects.map((project) => {
            const imageUrl = projectImageUrl(project);
            return (
              <li key={project.id}>
                <a
                  href={joinModulePath(basePath, project.slug)}
                  className="group block overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md"
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt=""
                      className="aspect-[16/10] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[16/10] w-full items-center justify-center bg-muted/60">
                      <span className="text-3xl text-muted-foreground/40">◇</span>
                    </div>
                  )}
                  <div className="p-5">
                    <h2 className="text-lg font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {project.title}
                    </h2>
                    {project.client || project.location ? (
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        {project.client ? <span>{project.client}</span> : null}
                        {project.client && project.location ? (
                          <span aria-hidden>·</span>
                        ) : null}
                        {project.location ? <span>{project.location}</span> : null}
                      </p>
                    ) : null}
                    {project.summary ? (
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                        {project.summary}
                      </p>
                    ) : null}
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
