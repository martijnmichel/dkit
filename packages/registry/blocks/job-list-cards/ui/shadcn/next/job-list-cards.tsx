import { getCareersJobs } from "@/lib/dkit/careers";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export async function JobListCards() {
  const jobs = await getCareersJobs();
  const hrefById = Object.fromEntries(
    await Promise.all(
      jobs.map(async (job) => [job.id, await moduleHref("careers", job.slug)] as const),
    ),
  );

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <header className="mb-12 dkit-shell--narrow mx-auto">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Careers
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Open roles
        </h1>
        <p className="mt-4 text-muted-foreground">
          Explore current openings and apply.
        </p>
      </header>

      {jobs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No open positions at the moment.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {jobs.map((job) => (
            <a
              key={job.id}
              href={hrefById[job.id]!}
              className="group block h-full no-underline transition hover:-translate-y-0.5"
            >
              <Card className="h-full shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
                <CardHeader>
                  <div className="mb-1 flex flex-wrap gap-2">
                    {job.employment_type ? (
                      <Badge variant="secondary">
                        {job.employment_type.replace("-", "‑")}
                      </Badge>
                    ) : null}
                    {job.location_label ? (
                      <Badge variant="outline">{job.location_label}</Badge>
                    ) : null}
                  </div>
                  <CardTitle className="text-xl transition-colors group-hover:text-primary">
                    {job.title}
                  </CardTitle>
                </CardHeader>
                {job.summary ? (
                  <CardContent className="flex-1">
                    <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                      {job.summary}
                    </p>
                  </CardContent>
                ) : (
                  <div className="flex-1" />
                )}
                <CardFooter className="mt-auto">
                  <span className="text-sm font-medium text-primary">
                    View role →
                  </span>
                </CardFooter>
              </Card>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
