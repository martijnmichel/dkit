import type { ReactNode } from "react";
import { modules } from "@/lib/dkit/config";

type ModConfig = {
  blocks?: readonly string[];
};

function installed(moduleId: string): ModConfig | null {
  if (!(moduleId in modules)) return null;
  return (modules as Record<string, ModConfig>)[moduleId] ?? null;
}

function pickBlock(mod: ModConfig, preferred: string[]): string | null {
  const set = new Set(mod.blocks ?? []);
  for (const id of preferred) {
    if (set.has(id)) return id;
  }
  return null;
}

/**
 * Renders installed modules as homepage *sections* (not full list/detail pages).
 * Only import() paths for modules that exist under components/dkit —
 * Next still resolves those literals at build time even behind `if`.
 */
export async function HomeSections() {
  const sections: ReactNode[] = [];

  const products = installed("products");
  if (products) {
    // Featured / recommended carousel — not product-list* (those are /products pages).
    const block = pickBlock(products, ["product-carousel-recommended"]);
    if (block === "product-carousel-recommended") {
      const { ProductCarouselRecommended } = await import(
        "@/components/dkit/products/carousel-recommended"
      );
      sections.push(<ProductCarouselRecommended key="products" />);
    }
  }

  if (!sections.length) return null;

  return <div className="flex flex-col gap-4">{sections}</div>;
}
