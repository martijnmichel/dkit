import { getProjectBySlug, projectImageUrl } from "@/lib/dkit/projects";
import { moduleHref } from "@/lib/dkit/paths";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function ProjectDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("projects");
  const project = await getProjectBySlug(slug);
  if (!project) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">
          Project not found
        </p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to projects
        </a>
      </div>
    </div>
    );
  }

  const imageUrl = projectImageUrl(project);

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <a
        href={basePath}
        className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
      >
        ← All projects
      </a>

      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="mb-10 aspect-[16/9] w-full rounded-xl object-cover ring-1 ring-border"
        />
      ) : null}

      <header className="border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
          {project.title}
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {project.client ? (
            <span className="font-medium text-foreground">
              {project.client}
            </span>
          ) : null}
          {project.client && project.location ? (
            <span aria-hidden>·</span>
          ) : null}
          {project.location ? <span>{project.location}</span> : null}
          {(project.client || project.location) && project.completed_on ? (
            <span aria-hidden>·</span>
          ) : null}
          {project.completed_on ? (
            <time dateTime={project.completed_on}>
              {new Date(project.completed_on + "T00:00:00").toLocaleDateString(
                undefined,
                { year: "numeric", month: "long" },
              )}
            </time>
          ) : null}
        </div>
        {project.summary ? (
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {project.summary}
          </p>
        ) : null}
      </header>

      {project.body ? (
        <div
          className="dkit-prose mt-10"
          dangerouslySetInnerHTML={{ __html: project.body }}
        />
      ) : null}
    </div>
    </article>
  );
}
