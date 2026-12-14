import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { moduleHref } from "@/lib/dkit/paths";

export async function ProjectList() {
  const projects = await getProjects();
  const hrefById = Object.fromEntries(
    await Promise.all(
      projects.map(async (project) => [project.id, await moduleHref("projects", project.slug)] as const),
    ),
  );

  return (
    <div className="relative container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Portfolio
        </p>
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Projects
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Selected work and case studies.
        </p>
      </header>

      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No published projects yet.
        </p>
      ) : (
        <ul className="space-y-1">
          {projects.map((project, i) => {
            const imageUrl = projectImageUrl(project);
            return (
              <li key={project.id}>
                <a
                  href={hrefById[project.id]!}
                  className="group flex gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60"
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt=""
                      className="mt-0.5 h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="mt-1 w-8 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="font-heading block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {project.title}
                    </span>
                    {project.summary ? (
                      <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                        {project.summary}
                      </span>
                    ) : null}
                    <span className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      {project.client ? <span>{project.client}</span> : null}
                      {project.client && project.location ? (
                        <span aria-hidden>·</span>
                      ) : null}
                      {project.location ? <span>{project.location}</span> : null}
                      <span className="ml-auto text-primary opacity-0 transition group-hover:opacity-100">
                        View →
                      </span>
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </div>
  );
}
