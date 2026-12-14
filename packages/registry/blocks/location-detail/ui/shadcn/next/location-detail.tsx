import { getLocationBySlug } from "@/lib/dkit/locations";
import { moduleHref } from "@/lib/dkit/paths";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function LocationDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("locations");
  const location = await getLocationBySlug(slug);
  if (!location) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">
          Location not found
        </p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to locations
        </a>
      </div>
    </div>
    );
  }

  const addressLines = [
    location.address_line,
    location.address_line_2,
    [location.city, location.region, location.postal_code].filter(Boolean).join(", "),
    location.country,
  ].filter(Boolean);

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <a
        href={basePath}
        className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
      >
        ← All locations
      </a>

      <header className="border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {location.name}
        </h1>
        {addressLines.length > 0 ? (
          <address className="mt-4 space-y-0.5 text-base not-italic leading-relaxed text-muted-foreground">
            {addressLines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </address>
        ) : null}
      </header>

      <div className="mt-10 space-y-8">
        {location.phone || location.email ? (
          <section>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Contact
            </h2>
            <div className="space-y-1 text-base text-foreground">
              {location.phone ? (
                <p>
                  <a href={`tel:${location.phone}`} className="underline-offset-4 hover:underline">
                    {location.phone}
                  </a>
                </p>
              ) : null}
              {location.email ? (
                <p>
                  <a href={`mailto:${location.email}`} className="underline-offset-4 hover:underline">
                    {location.email}
                  </a>
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

        {location.hours ? (
          <section>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Hours
            </h2>
            <p className="whitespace-pre-line text-base leading-relaxed text-foreground">
              {location.hours}
            </p>
          </section>
        ) : null}

        {location.map_url ? (
          <section>
            <a
              href={location.map_url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              View on map ↗
            </a>
          </section>
        ) : null}

        {location.description ? (
          <section>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              About
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              {location.description}
            </p>
          </section>
        ) : null}
      </div>
    </div>
    </article>
  );
}
