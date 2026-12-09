import Link from "next/link";
import { BlogList } from "@/components/dkit/blog/list";
import { ProjectList } from "@/components/dkit/projects/list";
import { TestimonialsList } from "@/components/dkit/testimonials/list";
import { SocialLinks } from "@/components/dkit/settings/social-links";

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
      
      <section className="mx-auto max-w-5xl px-6 py-12">
        <SocialLinks />
      </section>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">Latest</h2>
        <div className="mt-8"><BlogList /></div>
      </section>
      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">Collabs</h2>
          <div className="mt-8"><ProjectList /></div>
        </div>
      </section>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">Brands say</h2>
        <div className="mt-8"><TestimonialsList /></div>
      </section>
    </main>
  );
}
