import Link from "next/link";
import { BlogList } from "@/components/dkit/blog/list";

export default async function HomePage() {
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
          <p className="text-sm font-medium tracking-wide text-muted-foreground">Sample content</p>
          <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-display)] text-4xl tracking-tight md:text-6xl">
            Stories worth sharing
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Sample editorial site — replace seed posts and pages with your content.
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
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">Latest posts</h2>
          <a href="/blog" className="text-sm text-muted-foreground underline-offset-4 hover:underline">View all</a>
        </div>
        <div className="mt-8">
          <BlogList />
        </div>
      </section>
    </main>
  );
}
