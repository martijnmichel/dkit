import { getServiceBySlug, serviceImageUrl } from "@/lib/dkit/services";
import { moduleHref } from "@/lib/dkit/paths";

/** Minimal kit — semantic HTML + dkit-prose only. */
export async function ServiceDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("services");
  const service = await getServiceBySlug(slug);
  if (!service) {
    return (
      <div>
        <p>Service not found.</p>
        <p>
          <a href={basePath}>← Back to services</a>
        </p>
      </div>
    );
  }

  const imageUrl = serviceImageUrl(service);

  return (
    <article>
      <p>
        <a href={basePath}>← All services</a>
      </p>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" style={{ maxWidth: "100%" }} />
      ) : null}
      <h1>{service.title}</h1>
      {service.price_label ? (
        <p>
          <strong>{service.price_label}</strong>
        </p>
      ) : null}
      {service.summary ? <p>{service.summary}</p> : null}
      {service.body ? (
        <div
          className="dkit-prose dkit-prose--compact"
          dangerouslySetInnerHTML={{ __html: service.body }}
        />
      ) : null}
    </article>
  );
}
