import { getCareersJobBySlug } from "@/lib/dkit/careers";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CareersApplyForm } from "@/components/dkit/careers/apply-form";

export async function JobDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("careers");
  const job = await getCareersJobBySlug(slug);
  if (!job) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">
          Position not found
        </p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to careers
        </a>
      </div>
    </div>
    );
  }

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <a
        href={basePath}
        className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
      >
        ← All open roles
      </a>

      <header className="border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
          {job.title}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {job.employment_type ? (
            <Badge variant="secondary">
              {job.employment_type.replace("-", "‑")}
            </Badge>
          ) : null}
          {job.location_label ? (
            <Badge variant="outline">{job.location_label}</Badge>
          ) : null}
        </div>
        {job.summary ? (
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {job.summary}
          </p>
        ) : null}
      </header>

      {job.body ? (
        <div
          className="dkit-prose mt-10"
          dangerouslySetInnerHTML={{ __html: job.body }}
        />
      ) : null}

      <section className="mt-16 border-t border-border pt-10">
        <h2 className="font-heading mb-6 text-2xl font-semibold tracking-tight text-foreground">
          Apply for this role
        </h2>
        <CareersApplyForm jobId={job.id} />
      </section>
    </div>
    </article>
  );
}
