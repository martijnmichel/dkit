import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { moduleHref } from "@/lib/dkit/paths";

/** Minimal kit — stacked list (shared type primitives). */
export async function ProjectList() {
  const projects = await getProjects();
  const hrefById = Object.fromEntries(
    await Promise.all(
      projects.map(async (project) => [project.id, await moduleHref("projects", project.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-project-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-project-list > li {
          display: flex;
          gap: 1rem;
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-project-list > li:last-child {
          border-bottom: 0;
        }
        .dkit-project-list__thumb {
          flex: 0 0 auto;
          width: 4rem;
          height: 4rem;
          object-fit: cover;
        }
        .dkit-project-list__body {
          min-width: 0;
          flex: 1;
        }
        .dkit-project-list__title {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .dkit-project-list__meta {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #666);
        }
        .dkit-project-list__summary {
          margin: 0.5rem 0 0;
          color: var(--dkit-muted, #555);
        }
      `}</style>

      <header>
        <p className="dkit-label">Portfolio</p>
        <h1 className="dkit-headline">Projects</h1>
      </header>

      {projects.length === 0 ? (
        <p>No published projects yet.</p>
      ) : (
        <ul className="dkit-project-list">
          {projects.map((project) => {
            const imageUrl = projectImageUrl(project);
            return (
              <li key={project.id}>
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="dkit-project-list__thumb"
                    src={imageUrl}
                    alt=""
                    width={64}
                    height={64}
                  />
                ) : null}
                <div className="dkit-project-list__body">
                  <h2 className="dkit-project-list__title">
                    <a href={hrefById[project.id]!}>
                      {project.title}
                    </a>
                  </h2>
                  {project.client || project.location ? (
                    <p className="dkit-project-list__meta">
                      {[project.client, project.location]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  ) : null}
                  {project.summary ? (
                    <p className="dkit-project-list__summary">
                      {project.summary}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
