import { getCareersJobBySlug } from "@/lib/dkit/careers";
import { moduleHref } from "@/lib/dkit/paths";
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
      <div>
        <p>Position not found.</p>
        <p>
          <a href={basePath}>← Back to careers</a>
        </p>
      </div>
    );
  }

  return (
    <article>
      <p>
        <a href={basePath}>← All open roles</a>
      </p>
      <h1>{job.title}</h1>
      <p>
        {job.employment_type ? (
          <strong>{job.employment_type.replace("-", "‑")}</strong>
        ) : null}
        {job.employment_type && job.location_label ? " · " : null}
        {job.location_label ?? null}
      </p>
      {job.summary ? <p>{job.summary}</p> : null}
      {job.body ? (
        <div
          className="dkit-prose dkit-prose--compact"
          dangerouslySetInnerHTML={{ __html: job.body }}
        />
      ) : null}

      <hr />
      <h2>Apply for this role</h2>
      <CareersApplyForm jobId={job.id} />
    </article>
  );
}
