import Link from "next/link";
import { ServiceList } from "@/components/dkit/services/list";
import { TeamList } from "@/components/dkit/team/list";
import { TestimonialsList } from "@/components/dkit/testimonials/list";
import { FaqList } from "@/components/dkit/faq/list";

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
            Work that moves your business forward
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Sample company site — services, team, and proof ready to replace with yours.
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
      
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">Services</h2>
        <div className="mt-8"><ServiceList /></div>
      </section>
      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">Team</h2>
          <div className="mt-8"><TeamList /></div>
        </div>
      </section>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">What clients say</h2>
        <div className="mt-8"><TestimonialsList /></div>
      </section>
      <section className="border-t">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">FAQ</h2>
          <div className="mt-8"><FaqList /></div>
        </div>
      </section>
    </main>
  );
}
