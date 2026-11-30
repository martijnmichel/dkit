import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";

/** Minimal kit — plain HTML card grid (no Tailwind / shadcn). */
export async function ProjectListCards({
  basePath = moduleBasePath("projects", "/projects"),
}: {
  basePath?: string;
}) {
  const projects = await getProjects();

  return (
    <section>
      <style>{`
        .dkit-project-cards {
          display: grid;
          gap: 1.25rem;
          grid-template-columns: 1fr;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        @media (min-width: 640px) {
          .dkit-project-cards {
            grid-template-columns: 1fr 1fr;
          }
        }
        .dkit-project-cards__card {
          display: flex;
          flex-direction: column;
          border: 1px solid #ccc;
          overflow: hidden;
          color: inherit;
          text-decoration: none;
          height: 100%;
        }
        .dkit-project-cards__media,
        .dkit-project-cards__placeholder {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 10;
          object-fit: cover;
          background: #eee;
        }
        .dkit-project-cards__placeholder {
          display: flex;
          align-items: center;
          justify-content: center;
          color: #bbb;
          font-size: 2rem;
        }
        .dkit-project-cards__body {
          display: flex;
          flex-direction: column;
          flex: 1;
          padding: 0.75rem 1rem 1rem;
        }
        .dkit-project-cards__meta {
          margin: 0 0 0.25rem;
          font-size: 0.875rem;
          color: #666;
        }
        .dkit-project-cards__title {
          margin: 0;
          font-size: 1.25rem;
        }
        .dkit-project-cards__summary {
          margin: 0.75rem 0 0;
          flex: 1;
          font-size: 0.875rem;
          color: #555;
        }
        .dkit-project-cards__cta {
          margin-top: 1rem;
          font-size: 0.875rem;
          font-weight: 600;
        }
      `}</style>

      <header>
        <h1>Projects</h1>
        <p>Browse work.</p>
      </header>

      {projects.length === 0 ? (
        <p>No published projects yet.</p>
      ) : (
        <ul className="dkit-project-cards">
          {projects.map((project) => {
            const imageUrl = projectImageUrl(project);
            return (
              <li key={project.id}>
                <a
                  className="dkit-project-cards__card"
                  href={joinModulePath(basePath, project.slug)}
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-project-cards__media"
                      src={imageUrl}
                      alt=""
                    />
                  ) : (
                    <span
                      className="dkit-project-cards__placeholder"
                      aria-hidden
                    >
                      ◇
                    </span>
                  )}
                  <div className="dkit-project-cards__body">
                    {project.client || project.location ? (
                      <p className="dkit-project-cards__meta">
                        {[project.client, project.location]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    <h2 className="dkit-project-cards__title">
                      {project.title}
                    </h2>
                    {project.summary ? (
                      <p className="dkit-project-cards__summary">
                        {project.summary}
                      </p>
                    ) : (
                      <span className="dkit-project-cards__summary" />
                    )}
                    <span className="dkit-project-cards__cta">
                      View project →
                    </span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
