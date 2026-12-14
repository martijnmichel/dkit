import { getLocations } from "@/lib/dkit/locations";
import { moduleHref } from "@/lib/dkit/paths";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export async function LocationListCards() {
  const locations = await getLocations();
  const hrefById = Object.fromEntries(
    await Promise.all(
      locations.map(async (loc) => [loc.id, await moduleHref("locations", loc.slug)] as const),
    ),
  );

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <header className="mb-12 text-center">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Find us
        </p>
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Our locations
        </h2>
      </header>

      {locations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No locations yet.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((loc) => {
            const addressParts = [loc.address_line, loc.city, loc.country].filter(Boolean);
            return (
              <a
                key={loc.id}
                href={hrefById[loc.id]!}
                className="group block no-underline transition hover:-translate-y-0.5"
              >
                <Card className="h-full shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                    </div>
                    <CardTitle className="text-lg transition-colors group-hover:text-primary">
                      {loc.name}
                    </CardTitle>
                    {addressParts.length > 0 ? (
                      <CardDescription>
                        {addressParts.join(", ")}
                      </CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-1 text-sm text-muted-foreground">
                      {loc.phone ? <p>{loc.phone}</p> : null}
                      {loc.email ? <p>{loc.email}</p> : null}
                    </div>
                  </CardContent>
                </Card>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
