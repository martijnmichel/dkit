import { loadServiceInfinitePage } from "./service-infinite-list-actions";
import { ServiceInfiniteListClient } from "./service-infinite-list-client";

export async function ServiceInfiniteList() {
  const first = await loadServiceInfinitePage(1);

  return (
    <div className="relative container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          What we offer
        </p>
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Services
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Browse offerings.
        </p>
      </header>
      <ServiceInfiniteListClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </div>
    </div>
  );
}
