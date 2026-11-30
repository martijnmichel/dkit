import { getServices, serviceImageUrl } from "@/lib/dkit/services";
import { moduleHref } from "@/lib/dkit/paths";

/** Minimal kit — stacked list (shared type primitives). */
export async function ServiceList() {
  const services = await getServices();
  const hrefById = Object.fromEntries(
    await Promise.all(
      services.map(async (service) => [service.id, await moduleHref("services", service.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-service-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-service-list > li {
          display: flex;
          gap: 1rem;
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-service-list > li:last-child {
          border-bottom: 0;
        }
        .dkit-service-list__thumb {
          flex: 0 0 auto;
          width: 4rem;
          height: 4rem;
          object-fit: cover;
        }
        .dkit-service-list__body {
          min-width: 0;
          flex: 1;
        }
        .dkit-service-list__title {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .dkit-service-list__price {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-service-list__summary {
          margin: 0.5rem 0 0;
          color: var(--dkit-muted, #555);
        }
      `}</style>

      <header>
        <p className="dkit-label">What we offer</p>
        <h1 className="dkit-headline">Services</h1>
      </header>

      {services.length === 0 ? (
        <p>No published services yet.</p>
      ) : (
        <ul className="dkit-service-list">
          {services.map((service) => {
            const imageUrl = serviceImageUrl(service);
            return (
              <li key={service.id}>
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="dkit-service-list__thumb"
                    src={imageUrl}
                    alt=""
                    width={64}
                    height={64}
                  />
                ) : null}
                <div className="dkit-service-list__body">
                  <h2 className="dkit-service-list__title">
                    <a href={hrefById[service.id]!}>
                      {service.title}
                    </a>
                  </h2>
                  {service.price_label ? (
                    <p className="dkit-service-list__price">
                      {service.price_label}
                    </p>
                  ) : null}
                  {service.summary ? (
                    <p className="dkit-service-list__summary">
                      {service.summary}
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
