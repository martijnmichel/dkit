import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { moduleHref } from "@/lib/dkit/paths";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Uses your project's shadcn/ui components. */
export async function ProjectListCards() {
  const projects = await getProjects();
  const hrefById = Object.fromEntries(
    await Promise.all(
      projects.map(async (project) => [project.id, await moduleHref("projects", project.slug)] as const),
    ),
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">
      <header className="mb-12 max-w-xl">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Portfolio
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Projects
        </h1>
        <p className="mt-4 text-muted-foreground">
          Browse work in a card grid.
        </p>
      </header>

      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published projects yet.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {projects.map((project) => {
            const imageUrl = projectImageUrl(project);
            return (
              <a
                key={project.id}
                href={hrefById[project.id]!}
                className="group block h-full no-underline transition hover:-translate-y-0.5"
              >
                <Card className="h-full overflow-hidden pt-0 shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt=""
                      className="aspect-[16/10] w-full object-cover"
                    />
                  ) : (
                    <div className="aspect-[16/10] w-full bg-muted" />
                  )}
                  <CardHeader>
                    {project.client || project.location ? (
                      <CardDescription>
                        {[project.client, project.location]
                          .filter(Boolean)
                          .join(" · ")}
                      </CardDescription>
                    ) : null}
                    <CardTitle className="text-xl transition-colors group-hover:text-primary">
                      {project.title}
                    </CardTitle>
                  </CardHeader>
                  {project.summary ? (
                    <CardContent className="flex-1">
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {project.summary}
                      </p>
                    </CardContent>
                  ) : (
                    <div className="flex-1" />
                  )}
                  <CardFooter className="mt-auto">
                    <span className="text-sm font-medium text-primary">
                      View project →
                    </span>
                  </CardFooter>
                </Card>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
