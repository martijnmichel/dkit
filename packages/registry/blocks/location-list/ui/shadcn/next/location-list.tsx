import { getLocations } from "@/lib/dkit/locations";
import { moduleHref } from "@/lib/dkit/paths";

export async function LocationList() {
  const locations = await getLocations();
  const hrefById = Object.fromEntries(
    await Promise.all(
      locations.map(async (loc) => [loc.id, await moduleHref("locations", loc.slug)] as const),
    ),
  );

  return (
    <div className="relative container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Find us
        </p>
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Locations
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Visit one of our offices.
        </p>
      </header>

      {locations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No locations yet.
        </p>
      ) : (
        <ul className="space-y-1">
          {locations.map((loc) => {
            const addressParts = [loc.address_line, loc.city, loc.country].filter(Boolean);
            return (
              <li key={loc.id}>
                <a
                  href={hrefById[loc.id]!}
                  className="group flex gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60"
                >
                  <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-heading block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {loc.name}
                    </span>
                    {addressParts.length > 0 ? (
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {addressParts.join(", ")}
                      </span>
                    ) : null}
                    <span className="mt-3 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                      {loc.phone ? <span>{loc.phone}</span> : null}
                      {loc.email ? <span>{loc.email}</span> : null}
                      <span className="ml-auto text-primary opacity-0 transition group-hover:opacity-100">
                        Details →
                      </span>
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </div>
  );
}
