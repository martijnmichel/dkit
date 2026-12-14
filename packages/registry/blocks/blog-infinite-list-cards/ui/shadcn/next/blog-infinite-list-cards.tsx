import { loadBlogInfinitePage } from "./blog-infinite-list-cards-actions";
import { BlogInfiniteListCardsClient } from "./blog-infinite-list-cards-client";

export async function BlogInfiniteListCards() {
  const first = await loadBlogInfinitePage(1);

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <header className="mb-12 dkit-shell--narrow mx-auto">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Journal
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Blog
        </h1>
        <p className="mt-4 text-muted-foreground">Browse posts in a card grid.</p>
      </header>
      <BlogInfiniteListCardsClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </div>
  );
}
