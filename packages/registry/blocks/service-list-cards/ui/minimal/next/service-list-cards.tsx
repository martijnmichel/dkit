import { getServices, serviceImageUrl } from "@/lib/dkit/services";
import { moduleHref } from "@/lib/dkit/paths";

/** Minimal kit — uses shared .dkit-card / type primitives. */
export async function ServiceListCards() {
  const services = await getServices();
  const hrefById = Object.fromEntries(
    await Promise.all(
      services.map(async (service) => [service.id, await moduleHref("services", service.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-service-cards {
          display: grid;
          gap: 1.25rem;
          grid-template-columns: 1fr;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        @media (min-width: 640px) {
          .dkit-service-cards {
            grid-template-columns: 1fr 1fr;
          }
        }
        .dkit-service-cards__media,
        .dkit-service-cards__placeholder {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 10;
          object-fit: cover;
          background: #eee;
        }
        .dkit-service-cards__placeholder {
          display: flex;
          align-items: center;
          justify-content: center;
          color: #bbb;
          font-size: 2rem;
        }
        .dkit-service-cards__title {
          margin: 0;
          font-size: 1.25rem;
        }
        .dkit-service-cards__price {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-service-cards__summary {
          margin: 0.75rem 0 0;
          flex: 1;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .dkit-card__body .dkit-link {
          margin-top: 1rem;
        }
      `}</style>

      <header>
        <p className="dkit-label">What we offer</p>
        <h1 className="dkit-headline">Services</h1>
        <p className="dkit-subtitle">Browse offerings.</p>
      </header>

      {services.length === 0 ? (
        <p>No published services yet.</p>
      ) : (
        <ul className="dkit-service-cards">
          {services.map((service) => {
            const imageUrl = serviceImageUrl(service);
            return (
              <li key={service.id}>
                <a
                  className="dkit-card dkit-card--media"
                  href={hrefById[service.id]!}
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-service-cards__media"
                      src={imageUrl}
                      alt=""
                    />
                  ) : (
                    <span
                      className="dkit-service-cards__placeholder"
                      aria-hidden
                    >
                      ✦
                    </span>
                  )}
                  <div className="dkit-card__body">
                    <h2 className="dkit-service-cards__title">
                      {service.title}
                    </h2>
                    {service.price_label ? (
                      <p className="dkit-service-cards__price">
                        {service.price_label}
                      </p>
                    ) : null}
                    {service.summary ? (
                      <p className="dkit-service-cards__summary">
                        {service.summary}
                      </p>
                    ) : (
                      <span className="dkit-service-cards__summary" />
                    )}
                    <span className="dkit-link">Learn more →</span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
