import { getLocations } from "@/lib/dkit/locations";
import { moduleHref } from "@/lib/dkit/paths";

export async function LocationListCards() {
  const locations = await getLocations();
  const hrefById = Object.fromEntries(
    await Promise.all(
      locations.map(async (loc) => [loc.id, await moduleHref("locations", loc.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-location-cards-header {
          text-align: center;
          margin-bottom: 2rem;
        }
        .dkit-location-cards {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          gap: 2rem;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-location-cards .dkit-card {
          text-align: left;
        }
        .dkit-location-cards__icon {
          font-size: 1.5rem;
          margin-bottom: 0.75rem;
        }
        .dkit-location-cards__name {
          margin: 0;
          font-size: 1.125rem;
        }
        .dkit-location-cards__address {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #666);
        }
        .dkit-location-cards__contact {
          margin: 0.75rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #666);
          line-height: 1.5;
        }
      `}</style>

      <div className="dkit-location-cards-header">
        <p className="dkit-label">Find us</p>
        <h2 className="dkit-headline">Our locations</h2>
      </div>

      {locations.length === 0 ? (
        <p>No locations yet.</p>
      ) : (
        <ul className="dkit-location-cards">
          {locations.map((loc) => {
            const addressParts = [loc.address_line, loc.city, loc.country].filter(Boolean);
            return (
              <li key={loc.id}>
                <a href={hrefById[loc.id]!} className="dkit-card">
                  <span className="dkit-location-cards__icon">📍</span>
                  <h3 className="dkit-location-cards__name">{loc.name}</h3>
                  {addressParts.length > 0 ? (
                    <p className="dkit-location-cards__address">
                      {addressParts.join(", ")}
                    </p>
                  ) : null}
                  {loc.phone || loc.email ? (
                    <p className="dkit-location-cards__contact">
                      {[loc.phone, loc.email].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
