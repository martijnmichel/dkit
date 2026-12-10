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
    <section>
      <style>{`
        .dkit-location-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-location-list > li {
          display: flex;
          gap: 1rem;
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-location-list > li:last-child {
          border-bottom: 0;
        }
        .dkit-location-list__icon {
          flex: 0 0 auto;
          width: 2.5rem;
          height: 2.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 9999px;
          background: rgba(15, 118, 110, 0.1);
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-location-list__body {
          min-width: 0;
          flex: 1;
        }
        .dkit-location-list__name {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .dkit-location-list__address {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .dkit-location-list__contact {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
      `}</style>

      <header>
        <p className="dkit-label">Find us</p>
        <h1 className="dkit-headline">Locations</h1>
      </header>

      {locations.length === 0 ? (
        <p>No locations yet.</p>
      ) : (
        <ul className="dkit-location-list">
          {locations.map((loc) => {
            const addressParts = [loc.address_line, loc.city, loc.country].filter(Boolean);
            return (
              <li key={loc.id}>
                <span className="dkit-location-list__icon">📍</span>
                <div className="dkit-location-list__body">
                  <h2 className="dkit-location-list__name">
                    <a href={hrefById[loc.id]!}>{loc.name}</a>
                  </h2>
                  {addressParts.length > 0 ? (
                    <p className="dkit-location-list__address">
                      {addressParts.join(", ")}
                    </p>
                  ) : null}
                  {loc.phone || loc.email ? (
                    <p className="dkit-location-list__contact">
                      {[loc.phone, loc.email].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
