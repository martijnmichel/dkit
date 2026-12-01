"use server";

import {
  getServicesPage,
  serviceImageUrl,
  type Paginated,
  type Service,
} from "@/lib/dkit/services";
import { DEFAULT_PAGE_SIZE } from "@/lib/dkit/helpers";
import { moduleHref } from "@/lib/dkit/paths";

export type ServiceInfiniteRow = {
  id: string;
  title: string;
  href: string;
  summary: string | null;
  price_label: string | null;
  imageUrl: string | null;
};

export async function loadServiceInfinitePage(page: number): Promise<{
  rows: ServiceInfiniteRow[];
  pagination: Paginated<Service>["pagination"];
}> {
  const result = await getServicesPage({ page, limit: DEFAULT_PAGE_SIZE });
  const rows = await Promise.all(
    result.data.map(async (service) => ({
      id: service.id,
      title: service.title,
      href: await moduleHref("services", service.slug),
      summary: service.summary ?? null,
      price_label: service.price_label ?? null,
      imageUrl: serviceImageUrl(service),
    })),
  );
  return { rows, pagination: result.pagination };
}
