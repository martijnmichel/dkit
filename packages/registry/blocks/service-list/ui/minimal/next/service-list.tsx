import { getServices, serviceImageUrl } from "@/lib/dkit/services";
import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";

/** Minimal kit — semantic HTML + small inlined layout CSS (no Tailwind). */
export async function ServiceList({
  basePath = moduleBasePath("services", "/services"),
}: {
  basePath?: string;
}) {
  const services = await getServices();

  return (
    <section>
      <style>{`
        .dkit-service-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 2rem;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        }
        .dkit-service-list__card {
          display: block;
          text-decoration: none;
          color: inherit;
          border: 1px solid #ddd;
          border-radius: 0.5rem;
          overflow: hidden;
        }
        .dkit-service-list__thumb {
          width: 100%;
          aspect-ratio: 16 / 10;
          object-fit: cover;
          display: block;
        }
        .dkit-service-list__placeholder {
          width: 100%;
          aspect-ratio: 16 / 10;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f5f5f5;
          color: #bbb;
          font-size: 2rem;
        }
        .dkit-service-list__body {
          padding: 1rem;
        }
        .dkit-service-list__title {
          margin: 0 0 0.25rem;
          font-size: 1.125rem;
        }
        .dkit-service-list__price {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          font-weight: 600;
          color: #0F766E;
        }
        .dkit-service-list__summary {
          margin: 0.75rem 0 0;
          font-size: 0.875rem;
          color: #444;
        }
      `}</style>

      <header>
        <h1>Services</h1>
        <p>Explore our capabilities.</p>
      </header>

      {services.length === 0 ? (
        <p>No published services yet.</p>
      ) : (
        <ul className="dkit-service-list">
          {services.map((service) => {
            const imageUrl = serviceImageUrl(service);
            return (
              <li key={service.id}>
                <a
                  className="dkit-service-list__card"
                  href={joinModulePath(basePath, service.slug)}
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-service-list__thumb"
                      src={imageUrl}
                      alt=""
                      width={480}
                      height={300}
                    />
                  ) : (
                    <div className="dkit-service-list__placeholder">✦</div>
                  )}
                  <div className="dkit-service-list__body">
                    <h2 className="dkit-service-list__title">{service.title}</h2>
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
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
