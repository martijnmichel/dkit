"use server";

import {
  formatProductPrice,
  getProductsByIds,
  productImageUrl,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";

export type ViewedProductSlide = {
  id: string;
  title: string;
  href: string;
  price: string | null;
  imageUrl: string | null;
};

export async function loadViewedProducts(
  ids: string[],
): Promise<ViewedProductSlide[]> {
  if (!ids.length) return [];
  const products = await getProductsByIds(ids);
  return Promise.all(
    products.map(async (product) => ({
      id: product.id,
      title: product.title,
      href: await moduleHref("products", product.slug),
      price: formatProductPrice(product),
      imageUrl: productImageUrl(product),
    })),
  );
}
