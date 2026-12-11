import { HomeSections } from "./_components/home-sections";

export default async function HomePage() {
  return (
    <>
      <main className="container mx-auto px-6 py-16">
        <div className="dkit-shell--narrow">
          <h1 className="font-serif text-4xl tracking-tight text-stone-900">
            Next.js example
          </h1>
          <p className="mt-3 text-stone-500">
            Installed dkit modules render below. Add more with{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-sm">
              dkit add …
            </code>
            .
          </p>
          <p className="mt-8">
            <a
              href="/products"
              className="text-sm font-medium text-teal-800 underline-offset-4 hover:underline"
            >
              Open /products →
            </a>
          </p>
        </div>
      </main>
      <HomeSections />
    </>
  );
}
