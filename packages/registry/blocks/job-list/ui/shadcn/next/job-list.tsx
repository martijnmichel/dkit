import { getCareersJobs } from "@/lib/dkit/careers";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";

export async function JobList() {
  const jobs = await getCareersJobs();
  const hrefById = Object.fromEntries(
    await Promise.all(
      jobs.map(async (job) => [job.id, await moduleHref("careers", job.slug)] as const),
    ),
  );

  return (
    <div className="relative container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Careers
        </p>
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Open roles
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Join our team and help build what&apos;s next.
        </p>
      </header>

      {jobs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No open positions at the moment.
        </p>
      ) : (
        <ul className="space-y-1">
          {jobs.map((job) => (
            <li key={job.id}>
              <a
                href={hrefById[job.id]!}
                className="group flex gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-heading block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                    {job.title}
                  </span>
                  {job.summary ? (
                    <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                      {job.summary}
                    </span>
                  ) : null}
                  <span className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {job.employment_type ? (
                      <Badge variant="secondary">
                        {job.employment_type.replace("-", "‑")}
                      </Badge>
                    ) : null}
                    {job.location_label ? (
                      <Badge variant="outline">{job.location_label}</Badge>
                    ) : null}
                    <span className="ml-auto text-primary opacity-0 transition group-hover:opacity-100">
                      View role →
                    </span>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
    </div>
  );
}
