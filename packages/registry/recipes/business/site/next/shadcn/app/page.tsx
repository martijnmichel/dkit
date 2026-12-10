import Link from "next/link";
import { getServices } from "@/lib/dkit/services";
import { getTeamMembers, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { getTestimonials } from "@/lib/dkit/testimonials";
import { getFaqItems } from "@/lib/dkit/faq";
import { getLocations } from "@/lib/dkit/locations";
import { getCareersJobs } from "@/lib/dkit/careers";
import { modulePath } from "@/lib/dkit/paths";

export default async function HomePage() {
  const [services, team, quotes, faqs, locations, jobs] = await Promise.all([
    getServices({ limit: 4 }),
    getTeamMembers({ limit: 4 }),
    getTestimonials({ limit: 3 }),
    getFaqItems({ limit: 5 }),
    getLocations({ limit: 3 }),
    getCareersJobs({ limit: 3 }),
  ]);

  return (
    <main>
      <section className="relative overflow-hidden border-b">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 20% 10%, color-mix(in oklab, var(--primary) 35%, transparent), transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl px-6 py-24 md:py-32">
          <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-display)] text-4xl tracking-tight md:text-6xl">
            Work that moves your business forward
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Practical services, a team you can trust, and outcomes that stick.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/contact"
              className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Talk to us
            </Link>
            <Link
              href="/services"
              className="inline-flex h-11 items-center justify-center rounded-md border px-5 text-sm font-medium transition hover:bg-muted"
            >
              Our services
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-16 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
            Services
          </h2>
          <Link
            href="/services"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            All services
          </Link>
        </div>
        {services.length === 0 ? (
          <p className="mt-10 text-muted-foreground">No services published yet.</p>
        ) : (
          <ul className="mt-10 divide-y divide-border">
            {services.map((service) => (
              <li key={service.id}>
                <Link
                  href={modulePath("services", service.slug)}
                  className="group flex flex-wrap items-baseline justify-between gap-3 py-6"
                >
                  <span>
                    <span className="block font-[family-name:var(--font-display)] text-xl tracking-tight transition group-hover:text-primary">
                      {service.title}
                    </span>
                    {service.summary ? (
                      <span className="mt-1 line-clamp-2 block max-w-xl text-sm text-muted-foreground">
                        {service.summary}
                      </span>
                    ) : null}
                  </span>
                  {service.price_label ? (
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {service.price_label}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {team.length > 0 ? (
        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
                Team
              </h2>
              <Link
                href="/team"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Meet everyone
              </Link>
            </div>
            <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {team.map((member) => {
                const photo = teamMemberPhotoUrl(member);
                return (
                  <li key={member.id}>
                    <Link
                      href={modulePath("team", member.slug)}
                      className="group block"
                    >
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photo}
                          alt=""
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <span className="flex aspect-square items-end bg-muted p-3 text-sm text-muted-foreground">
                          {member.name}
                        </span>
                      )}
                      <span className="mt-3 block font-medium transition group-hover:text-primary">
                        {member.name}
                      </span>
                      {member.role ? (
                        <span className="text-sm text-muted-foreground">
                          {member.role}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      {locations.length > 0 ? (
        <section className="border-t">
          <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
                Locations
              </h2>
              <Link
                href="/locations"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                All locations
              </Link>
            </div>
            <ul className="mt-10 divide-y divide-border">
              {locations.map((loc) => (
                <li key={loc.id}>
                  <Link
                    href={modulePath("locations", loc.slug)}
                    className="group flex flex-wrap items-baseline justify-between gap-3 py-6"
                  >
                    <span>
                      <span className="block font-[family-name:var(--font-display)] text-xl tracking-tight transition group-hover:text-primary">
                        {loc.name}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {[loc.city, loc.country].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {jobs.length > 0 ? (
        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
                Careers
              </h2>
              <Link
                href="/careers"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Open roles
              </Link>
            </div>
            <ul className="mt-10 divide-y divide-border">
              {jobs.map((job) => (
                <li key={job.id}>
                  <Link
                    href={modulePath("careers", job.slug)}
                    className="group flex flex-wrap items-baseline justify-between gap-3 py-6"
                  >
                    <span>
                      <span className="block font-[family-name:var(--font-display)] text-xl tracking-tight transition group-hover:text-primary">
                        {job.title}
                      </span>
                      {job.summary ? (
                        <span className="mt-1 line-clamp-2 block max-w-xl text-sm text-muted-foreground">
                          {job.summary}
                        </span>
                      ) : null}
                    </span>
                    {job.location_label ? (
                      <span className="text-sm text-muted-foreground">
                        {job.location_label}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {quotes.length > 0 ? (
        <section className="border-t">
          <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
            <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
              What clients say
            </h2>
            <ul className="mt-12 grid gap-10 md:grid-cols-3">
              {quotes.map((t) => (
                <li key={t.id}>
                  <blockquote className="text-base leading-relaxed">
                    “{t.quote}”
                  </blockquote>
                  <p className="mt-4 text-sm text-muted-foreground">
                    {t.author_name}
                    {t.company ? ` · ${t.company}` : null}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {faqs.length > 0 ? (
        <section className="border-t">
          <div className="mx-auto max-w-3xl px-6 py-16 md:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
                FAQ
              </h2>
              <Link
                href="/faq"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                More answers
              </Link>
            </div>
            <ul className="mt-10 space-y-8">
              {faqs.map((item) => (
                <li key={item.id}>
                  <h3 className="font-medium tracking-tight">{item.question}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.answer}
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
