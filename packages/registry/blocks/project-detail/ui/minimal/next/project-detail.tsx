import { getProjectBySlug, projectImageUrl } from "@/lib/dkit/projects";
import { moduleBasePath } from "@/lib/dkit/config";

/** Minimal kit — semantic HTML + dkit-prose only. */
export async function ProjectDetail({
  slug,
  basePath = moduleBasePath("projects", "/projects"),
}: {
  slug: string;
  basePath?: string;
}) {
  const project = await getProjectBySlug(slug);
  if (!project) {
    return (
      <div>
        <p>Project not found.</p>
        <p>
          <a href={basePath}>← Back to projects</a>
        </p>
      </div>
    );
  }

  const imageUrl = projectImageUrl(project);

  return (
    <article>
      <p>
        <a href={basePath}>← All projects</a>
      </p>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" style={{ maxWidth: "100%" }} />
      ) : null}
      <h1>{project.title}</h1>
      <p>
        {[project.client, project.location].filter(Boolean).join(" · ")}
        {project.completed_on ? (
          <>
            {(project.client || project.location) && " · "}
            <time dateTime={project.completed_on}>
              {new Date(project.completed_on + "T00:00:00").toLocaleDateString(
                undefined,
                { year: "numeric", month: "long" },
              )}
            </time>
          </>
        ) : null}
      </p>
      {project.summary ? <p>{project.summary}</p> : null}
      {project.body ? (
        <div
          className="dkit-prose dkit-prose--compact"
          dangerouslySetInnerHTML={{ __html: project.body }}
        />
      ) : null}
    </article>
  );
}
