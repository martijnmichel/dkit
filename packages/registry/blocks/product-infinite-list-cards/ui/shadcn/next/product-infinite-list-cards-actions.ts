"use server";

import {
  formatProductPrice,
  getProductsPage,
  productImageUrl,
  type Paginated,
  type Product,
} from "@/lib/dkit/products";
import { DEFAULT_PAGE_SIZE } from "@/lib/dkit/helpers";
import { moduleHref } from "@/lib/dkit/paths";

export type ProductInfiniteCardRow = {
  id: string;
  title: string;
  href: string;
  summary: string | null;
  price: string | null;
  imageUrl: string | null;
};

export type ProductInfiniteFilters = {
  category?: string;
  search?: string;
  sort?: "manual" | "title" | "price_asc" | "price_desc" | "newest";
};

export async function loadProductInfiniteCardPage(
  page: number,
  filters: ProductInfiniteFilters = {},
): Promise<{
  rows: ProductInfiniteCardRow[];
  pagination: Paginated<Product>["pagination"];
}> {
  const result = await getProductsPage({ page, limit: DEFAULT_PAGE_SIZE, ...filters });
  const rows = await Promise.all(
    result.data.map(async (product) => ({
      id: product.id,
      title: product.title,
      href: await moduleHref("products", product.slug),
      summary: product.summary ?? null,
      price: formatProductPrice(product),
      imageUrl: productImageUrl(product),
    })),
  );
  return { rows, pagination: result.pagination };
}
