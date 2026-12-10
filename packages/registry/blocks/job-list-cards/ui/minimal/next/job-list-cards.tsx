import { getCareersJobs } from "@/lib/dkit/careers";
import { moduleHref } from "@/lib/dkit/paths";

export async function JobListCards() {
  const jobs = await getCareersJobs();
  const hrefById = Object.fromEntries(
    await Promise.all(
      jobs.map(async (job) => [job.id, await moduleHref("careers", job.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-job-cards {
          display: grid;
          gap: 1.25rem;
          grid-template-columns: 1fr;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        @media (min-width: 640px) {
          .dkit-job-cards {
            grid-template-columns: 1fr 1fr;
          }
        }
        .dkit-job-cards__title {
          margin: 0;
          font-size: 1.25rem;
        }
        .dkit-job-cards__meta {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-job-cards__meta span + span::before {
          content: " · ";
        }
        .dkit-job-cards__summary {
          margin: 0.75rem 0 0;
          flex: 1;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .dkit-card__body .dkit-link {
          margin-top: 1rem;
        }
      `}</style>

      <header>
        <p className="dkit-label">Careers</p>
        <h1 className="dkit-headline">Open roles</h1>
        <p className="dkit-subtitle">Explore current openings and apply.</p>
      </header>

      {jobs.length === 0 ? (
        <p>No open positions at the moment.</p>
      ) : (
        <ul className="dkit-job-cards">
          {jobs.map((job) => (
            <li key={job.id}>
              <a className="dkit-card" href={hrefById[job.id]!}>
                <div className="dkit-card__body">
                  <h2 className="dkit-job-cards__title">{job.title}</h2>
                  <p className="dkit-job-cards__meta">
                    {job.employment_type ? (
                      <span>{job.employment_type.replace("-", "‑")}</span>
                    ) : null}
                    {job.location_label ? (
                      <span>{job.location_label}</span>
                    ) : null}
                  </p>
                  {job.summary ? (
                    <p className="dkit-job-cards__summary">{job.summary}</p>
                  ) : (
                    <span className="dkit-job-cards__summary" />
                  )}
                  <span className="dkit-link">View role →</span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
