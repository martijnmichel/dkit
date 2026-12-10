import { getLocationBySlug } from "@/lib/dkit/locations";
import { moduleHref } from "@/lib/dkit/paths";

export async function LocationDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("locations");
  const location = await getLocationBySlug(slug);
  if (!location) {
    return (
      <section>
        <p>Location not found</p>
        <p>
          <a href={basePath}>← Back to locations</a>
        </p>
      </section>
    );
  }

  const addressLines = [
    location.address_line,
    location.address_line_2,
    [location.city, location.region, location.postal_code].filter(Boolean).join(", "),
    location.country,
  ].filter(Boolean);

  return (
    <article>
      <style>{`
        .dkit-location-detail {
          max-width: 40rem;
          margin: 0 auto;
        }
        .dkit-location-detail__back {
          display: inline-block;
          margin-bottom: 2rem;
        }
        .dkit-location-detail__header {
          padding-bottom: 2rem;
          border-bottom: 1px solid #ddd;
        }
        .dkit-location-detail__header h1 {
          margin: 0;
          font-size: 2.25rem;
        }
        .dkit-location-detail__address {
          margin: 1rem 0 0;
          font-style: normal;
          line-height: 1.6;
          color: #555;
        }
        .dkit-location-detail__section {
          margin: 2rem 0 0;
        }
        .dkit-location-detail__section-title {
          font-size: 0.875rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #888;
          margin: 0 0 0.75rem;
        }
        .dkit-location-detail__hours {
          white-space: pre-line;
          line-height: 1.6;
        }
        .dkit-location-detail__description {
          line-height: 1.6;
          color: #555;
        }
      `}</style>

      <div className="dkit-location-detail">
        <a className="dkit-location-detail__back" href={basePath}>
          ← All locations
        </a>
        <header className="dkit-location-detail__header">
          <h1>{location.name}</h1>
          {addressLines.length > 0 ? (
            <address className="dkit-location-detail__address">
              {addressLines.map((line, i) => (
                <span key={i}>
                  {line}
                  {i < addressLines.length - 1 ? <br /> : null}
                </span>
              ))}
            </address>
          ) : null}
        </header>

        {location.phone || location.email ? (
          <div className="dkit-location-detail__section">
            <h2 className="dkit-location-detail__section-title">Contact</h2>
            {location.phone ? (
              <p>
                <a href={`tel:${location.phone}`}>{location.phone}</a>
              </p>
            ) : null}
            {location.email ? (
              <p>
                <a href={`mailto:${location.email}`}>{location.email}</a>
              </p>
            ) : null}
          </div>
        ) : null}

        {location.hours ? (
          <div className="dkit-location-detail__section">
            <h2 className="dkit-location-detail__section-title">Hours</h2>
            <p className="dkit-location-detail__hours">{location.hours}</p>
          </div>
        ) : null}

        {location.map_url ? (
          <div className="dkit-location-detail__section">
            <a href={location.map_url} target="_blank" rel="noopener noreferrer">
              View on map ↗
            </a>
          </div>
        ) : null}

        {location.description ? (
          <div className="dkit-location-detail__section">
            <h2 className="dkit-location-detail__section-title">About</h2>
            <p className="dkit-location-detail__description">
              {location.description}
            </p>
          </div>
        ) : null}
      </div>
    </article>
  );
}
