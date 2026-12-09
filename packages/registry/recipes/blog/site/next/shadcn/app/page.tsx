import Link from "next/link";
import {
  authorName,
  featuredImageUrl,
  getBlogPosts,
} from "@/lib/dkit/blog";
import { modulePath } from "@/lib/dkit/paths";

export default async function HomePage() {
  const posts = await getBlogPosts({ limit: 3 });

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
            Stories worth sharing
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Essays, notes, and long-form writing from the editorial desk.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/blog"
              className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Read the blog
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-11 items-center justify-center rounded-md border px-5 text-sm font-medium transition hover:bg-muted"
            >
              Get in touch
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">
            Latest posts
          </h2>
          <Link
            href="/blog"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            View all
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
              const date = post.published_at
                ? new Date(post.published_at).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })
                : null;

              return (
                <li key={post.id}>
                  <Link
                    href={href}
                    className="group flex gap-5 transition-colors"
                  >
                    {imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt=""
                        className="h-20 w-20 shrink-0 rounded-md object-cover ring-1 ring-border"
                      />
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block font-[family-name:var(--font-display)] text-xl tracking-tight transition-colors group-hover:text-primary">
                        {post.title}
                      </span>
                      {post.excerpt ? (
                        <span className="mt-2 line-clamp-2 block text-sm leading-relaxed text-muted-foreground">
                          {post.excerpt}
                        </span>
                      ) : null}
                      <span className="mt-3 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                        {name ? <span>{name}</span> : null}
                        {name && date ? <span aria-hidden>·</span> : null}
                        {date ? <time dateTime={post.published_at!}>{date}</time> : null}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
