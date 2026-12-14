import { getServiceBySlug, serviceImageUrl } from "@/lib/dkit/services";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function ServiceDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("services");
  const service = await getServiceBySlug(slug);
  if (!service) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">
          Service not found
        </p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to services
        </a>
      </div>
    </div>
    );
  }

  const imageUrl = serviceImageUrl(service);

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <a
        href={basePath}
        className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
      >
        ← All services
      </a>

      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="mb-10 aspect-[16/9] w-full rounded-xl object-cover ring-1 ring-border"
        />
      ) : null}

      <header className="border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
          {service.title}
        </h1>
        {service.price_label ? (
          <Badge variant="secondary" className="mt-4">
            {service.price_label}
          </Badge>
        ) : null}
        {service.summary ? (
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {service.summary}
          </p>
        ) : null}
      </header>

      {service.body ? (
        <div
          className="dkit-prose mt-10"
          dangerouslySetInnerHTML={{ __html: service.body }}
        />
      ) : null}
    </div>
    </article>
  );
}
