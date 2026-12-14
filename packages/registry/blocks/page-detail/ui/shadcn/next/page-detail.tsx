import { getPageBySlug } from "@/lib/dkit/pages";
import { moduleHref } from "@/lib/dkit/paths";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function PageDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("pages");
  const page = await getPageBySlug(slug);
  if (!page) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">Page not found</p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back
        </a>
      </div>
    </div>
    );
  }

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
          {page.title}
        </h1>
        {page.published_at ? (
          <time
            dateTime={page.published_at}
            className="mt-6 block text-sm text-muted-foreground"
          >
            {new Date(page.published_at).toLocaleDateString(undefined, {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </time>
        ) : null}
        {page.excerpt ? (
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {page.excerpt}
          </p>
        ) : null}
      </header>

      {page.body ? (
        <div
          className="dkit-prose mt-10"
          dangerouslySetInnerHTML={{ __html: page.body }}
        />
      ) : null}
    </div>
    </article>
  );
}
