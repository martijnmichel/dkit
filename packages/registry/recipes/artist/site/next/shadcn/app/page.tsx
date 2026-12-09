import Link from "next/link";
import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { getTestimonials } from "@/lib/dkit/testimonials";
import { modulePath } from "@/lib/dkit/paths";

export default async function HomePage() {
  const [projects, quotes] = await Promise.all([
    getProjects({ limit: 6 }),
    getTestimonials({ limit: 3 }),
  ]);

  return (
    <main>
      <section className="relative overflow-hidden border-b">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 20% 10%, color-mix(in oklab, var(--recipe-accent) 35%, transparent), transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl px-6 py-24 md:py-32">
          <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-display)] text-4xl tracking-tight md:text-6xl">
            Selected work
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            A curated look at recent commissions, studies, and exhibitions.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/work"
              className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              View work
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-11 items-center justify-center rounded-md border px-5 text-sm font-medium transition hover:bg-muted"
            >
              Commissions
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
            Projects
          </h2>
          <Link
            href="/work"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            All work
          </Link>
        </div>

        {projects.length === 0 ? (
          <p className="mt-10 text-muted-foreground">No published projects yet.</p>
        ) : (
          <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => {
              const imageUrl = projectImageUrl(project);
              const href = modulePath("projects", project.slug);
              return (
                <li key={project.id}>
                  <Link href={href} className="group block">
                    {imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt=""
                        className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:opacity-90"
                      />
                    ) : (
                      <span className="flex aspect-[4/5] w-full items-end bg-muted p-4 text-sm text-muted-foreground">
                        {project.title}
                      </span>
                    )}
                    <span className="mt-4 block font-[family-name:var(--font-display)] text-lg tracking-tight transition group-hover:text-primary">
                      {project.title}
                    </span>
                    {project.summary ? (
                      <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                        {project.summary}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {quotes.length > 0 ? (
        <section className="border-t">
          <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
            <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
              Kind words
            </h2>
            <ul className="mt-12 space-y-12">
              {quotes.map((t) => (
                <li key={t.id} className="max-w-2xl">
                  <blockquote className="font-[family-name:var(--font-display)] text-xl leading-snug tracking-tight md:text-2xl">
                    “{t.quote}”
                  </blockquote>
                  <p className="mt-4 text-sm text-muted-foreground">
                    {t.author_name}
                    {t.author_role || t.company ? (
                      <span>
                        {" "}
                        — {[t.author_role, t.company].filter(Boolean).join(", ")}
                      </span>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </main>
  );
}
