import { getServices, serviceImageUrl } from "@/lib/dkit/services";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Uses your project's shadcn/ui components. */
export async function ServiceListCards() {
  const services = await getServices();
  const hrefById = Object.fromEntries(
    await Promise.all(
      services.map(async (service) => [service.id, await moduleHref("services", service.slug)] as const),
    ),
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">
      <header className="mb-12 max-w-xl">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          What we offer
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Services
        </h1>
        <p className="mt-4 text-muted-foreground">
          Browse offerings in a card grid.
        </p>
      </header>

      {services.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published services yet.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {services.map((service) => {
            const imageUrl = serviceImageUrl(service);
            return (
              <a
                key={service.id}
                href={hrefById[service.id]!}
                className="group block h-full no-underline transition hover:-translate-y-0.5"
              >
                <Card className="h-full overflow-hidden pt-0 shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt=""
                      className="aspect-[16/10] w-full object-cover"
                    />
                  ) : (
                    <div className="aspect-[16/10] w-full bg-muted" />
                  )}
                  <CardHeader>
                    {service.price_label ? (
                      <Badge variant="secondary" className="mb-1 w-fit">
                        {service.price_label}
                      </Badge>
                    ) : null}
                    <CardTitle className="text-xl transition-colors group-hover:text-primary">
                      {service.title}
                    </CardTitle>
                  </CardHeader>
                  {service.summary ? (
                    <CardContent className="flex-1">
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {service.summary}
                      </p>
                    </CardContent>
                  ) : (
                    <div className="flex-1" />
                  )}
                  <CardFooter className="mt-auto">
                    <span className="text-sm font-medium text-primary">
                      Learn more →
                    </span>
                  </CardFooter>
                </Card>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
