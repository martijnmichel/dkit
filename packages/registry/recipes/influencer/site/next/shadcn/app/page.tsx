import Link from "next/link";
import {
  authorName,
  featuredImageUrl,
  getBlogPosts,
} from "@/lib/dkit/blog";
import { getProjects, projectImageUrl } from "@/lib/dkit/projects";
import { getTestimonials } from "@/lib/dkit/testimonials";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { modulePath } from "@/lib/dkit/paths";

export default async function HomePage() {
  const [posts, collabs, quotes] = await Promise.all([
    getBlogPosts({ limit: 3 }),
    getProjects({ limit: 4 }),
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
            Create with intention
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Stories, collaborations, and brand partnerships from the studio.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/book"
              className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Book a collab
            </Link>
            <Link
              href="/blog"
              className="inline-flex h-11 items-center justify-center rounded-md border px-5 text-sm font-medium transition hover:bg-muted"
            >
              Read the blog
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-10">
        <SocialLinks />
      </section>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
            Latest
          </h2>
          <Link
            href="/blog"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            All posts
          </Link>
        </div>
        {posts.length === 0 ? (
          <p className="mt-8 text-muted-foreground">No published posts yet.</p>
        ) : (
          <ul className="mt-8 space-y-8">
            {posts.map((post) => {
              const imageUrl = featuredImageUrl(post);
              const name = authorName(post);
              const href = modulePath("blog", post.slug);
              return (
                <li key={post.id}>
                  <Link href={href} className="group flex gap-5">
                    {imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt=""
                        className="h-20 w-20 shrink-0 object-cover"
                      />
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block font-[family-name:var(--font-display)] text-xl tracking-tight transition group-hover:text-primary">
                        {post.title}
                      </span>
                      {post.excerpt ? (
                        <span className="mt-2 line-clamp-2 block text-sm text-muted-foreground">
                          {post.excerpt}
                        </span>
                      ) : null}
                      {name ? (
                        <span className="mt-2 block text-xs text-muted-foreground">
                          {name}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
              Collabs
            </h2>
            <Link
              href="/collabs"
              className="text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              All collabs
            </Link>
          </div>
          {collabs.length === 0 ? (
            <p className="mt-10 text-muted-foreground">No collabs yet.</p>
          ) : (
            <ul className="mt-10 grid gap-8 sm:grid-cols-2">
              {collabs.map((project) => {
                const imageUrl = projectImageUrl(project);
                return (
                  <li key={project.id}>
                    <Link
                      href={modulePath("projects", project.slug)}
                      className="group block"
                    >
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl}
                          alt=""
                          className="aspect-[16/10] w-full object-cover"
                        />
                      ) : null}
                      <span className="mt-4 block font-[family-name:var(--font-display)] text-xl tracking-tight transition group-hover:text-primary">
                        {project.title}
                      </span>
                      {project.client ? (
                        <span className="mt-1 block text-sm text-muted-foreground">
                          {project.client}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {quotes.length > 0 ? (
        <section className="border-t">
          <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
            <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight md:text-3xl">
              Brands say
            </h2>
            <ul className="mt-12 space-y-10">
              {quotes.map((t) => (
                <li key={t.id} className="max-w-2xl">
                  <blockquote className="text-lg leading-relaxed md:text-xl">
                    “{t.quote}”
                  </blockquote>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {t.author_name}
                    {t.company ? ` · ${t.company}` : null}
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
