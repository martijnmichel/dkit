import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";

/** Minimal kit — semantic HTML + small inlined layout CSS (no Tailwind). */
export async function ProjectList({
  basePath = moduleBasePath("projects", "/projects"),
}: {
  basePath?: string;
}) {
  const projects = await getProjects();

  return (
    <section>
      <style>{`
        .dkit-project-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 2rem;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        }
        .dkit-project-list__card {
          display: block;
          text-decoration: none;
          color: inherit;
          border: 1px solid #ddd;
          border-radius: 0.5rem;
          overflow: hidden;
        }
        .dkit-project-list__thumb {
          width: 100%;
          aspect-ratio: 16 / 10;
          object-fit: cover;
          display: block;
        }
        .dkit-project-list__placeholder {
          width: 100%;
          aspect-ratio: 16 / 10;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f5f5f5;
          color: #bbb;
          font-size: 2rem;
        }
        .dkit-project-list__body {
          padding: 1rem;
        }
        .dkit-project-list__title {
          margin: 0 0 0.25rem;
          font-size: 1.125rem;
        }
        .dkit-project-list__meta {
          margin: 0.25rem 0 0;
          font-size: 0.8125rem;
          color: #666;
        }
        .dkit-project-list__summary {
          margin: 0.75rem 0 0;
          font-size: 0.875rem;
          color: #444;
        }
      `}</style>

      <header>
        <h1>Projects</h1>
        <p>Selected work and case studies.</p>
      </header>

      {projects.length === 0 ? (
        <p>No published projects yet.</p>
      ) : (
        <ul className="dkit-project-list">
          {projects.map((project) => {
            const imageUrl = projectImageUrl(project);
            return (
              <li key={project.id}>
                <a
                  className="dkit-project-list__card"
                  href={joinModulePath(basePath, project.slug)}
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-project-list__thumb"
                      src={imageUrl}
                      alt=""
                      width={480}
                      height={300}
                    />
                  ) : (
                    <div className="dkit-project-list__placeholder">◇</div>
                  )}
                  <div className="dkit-project-list__body">
                    <h2 className="dkit-project-list__title">{project.title}</h2>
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
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
