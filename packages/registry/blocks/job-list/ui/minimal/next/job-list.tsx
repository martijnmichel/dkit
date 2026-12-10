import { getCareersJobs } from "@/lib/dkit/careers";
import { moduleHref } from "@/lib/dkit/paths";

export async function JobList() {
  const jobs = await getCareersJobs();
  const hrefById = Object.fromEntries(
    await Promise.all(
      jobs.map(async (job) => [job.id, await moduleHref("careers", job.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-job-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-job-list > li {
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-job-list > li:last-child {
          border-bottom: 0;
        }
        .dkit-job-list__title {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .dkit-job-list__meta {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .dkit-job-list__meta span + span::before {
          content: " · ";
        }
        .dkit-job-list__summary {
          margin: 0.5rem 0 0;
          color: var(--dkit-muted, #555);
        }
      `}</style>

      <header>
        <p className="dkit-label">Careers</p>
        <h1 className="dkit-headline">Open roles</h1>
        <p className="dkit-subtitle">
          Join our team and help build what&apos;s next.
        </p>
      </header>

      {jobs.length === 0 ? (
        <p>No open positions at the moment.</p>
      ) : (
        <ul className="dkit-job-list">
          {jobs.map((job) => (
            <li key={job.id}>
              <h2 className="dkit-job-list__title">
                <a href={hrefById[job.id]!}>{job.title}</a>
              </h2>
              <p className="dkit-job-list__meta">
                {job.employment_type ? (
                  <span>{job.employment_type.replace("-", "‑")}</span>
                ) : null}
                {job.location_label ? (
                  <span>{job.location_label}</span>
                ) : null}
              </p>
              {job.summary ? (
                <p className="dkit-job-list__summary">{job.summary}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
