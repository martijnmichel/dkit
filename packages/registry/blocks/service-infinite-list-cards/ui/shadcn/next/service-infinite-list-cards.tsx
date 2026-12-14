import { loadServiceInfinitePage } from "./service-infinite-list-cards-actions";
import { ServiceInfiniteListCardsClient } from "./service-infinite-list-cards-client";

export async function ServiceInfiniteListCards() {
  const first = await loadServiceInfinitePage(1);

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <header className="mb-12 dkit-shell--narrow mx-auto">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          What we offer
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Services
        </h1>
        <p className="mt-4 text-muted-foreground">
          Browse offerings in a card grid.
        </p>
      </header>
      <ServiceInfiniteListCardsClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </div>
  );
}
