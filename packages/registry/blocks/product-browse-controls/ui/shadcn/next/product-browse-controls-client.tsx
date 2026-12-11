"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export function ProductBrowseControlsClient({
  basePath,
  categorySlug = "",
  categories = [],
}: {
  basePath: string;
  categorySlug?: string;
  categories?: Array<{ slug: string; title: string }>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentSearch = searchParams.get("search") ?? "";
  const currentSort = searchParams.get("sort") ?? "";
  const currentCategory = categorySlug;

  // Base UI Select shows the raw value unless Root gets `items` with labels.
  const categoryItems = [
    { value: "all", label: "All categories" },
    ...categories.map((c) => ({ value: c.slug, label: c.title })),
  ];
  const sortItems = [
    { value: "manual", label: "Manual" },
    { value: "title", label: "Title" },
    { value: "price_asc", label: "Price: low → high" },
    { value: "price_desc", label: "Price: high → low" },
    { value: "newest", label: "Newest first" },
  ];

  const pushPath = useCallback(
    (path: string, overrides: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("category");
      params.delete("page");
      for (const [key, value] of Object.entries(overrides)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      const qs = params.toString();
      startTransition(() => {
        router.push(qs ? `${path}?${qs}` : path);
      });
    },
    [router, searchParams],
  );

  const catalogPath = (slug: string) =>
    slug ? `${basePath.replace(/\/$/, "")}/category/${encodeURIComponent(slug)}` : basePath;

  return (
    <div
      className="mb-8 flex flex-wrap items-end gap-3"
      data-pending={isPending ? "" : undefined}
    >
      <div className="min-w-[180px] flex-1">
        <label
          htmlFor="product-search"
          className="mb-1 block text-xs font-medium text-muted-foreground"
        >
          Search
        </label>
        <Input
          id="product-search"
          type="search"
          placeholder="Search products…"
          defaultValue={currentSearch}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              pushPath(catalogPath(currentCategory), {
                search: (e.target as HTMLInputElement).value,
              });
            }
          }}
        />
      </div>

      {categories.length > 0 ? (
        <div className="min-w-[160px]">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Category
          </label>
          <Select
            items={categoryItems}
            value={currentCategory || "all"}
            onValueChange={(value) => {
              const slug = value === "all" ? "" : String(value ?? "");
              pushPath(catalogPath(slug), {});
            }}
          >
            <SelectTrigger className="w-full min-w-[160px]">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              {categoryItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="min-w-[140px]">
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          Sort
        </label>
        <Select
          items={sortItems}
          value={currentSort || "manual"}
          onValueChange={(value) =>
            pushPath(catalogPath(currentCategory), {
              sort: value === "manual" ? "" : String(value ?? ""),
            })
          }
        >
          <SelectTrigger className="w-full min-w-[140px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            {sortItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {currentSearch || currentCategory || currentSort ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            pushPath(basePath, { search: "", sort: "" })
          }
        >
          Clear
        </Button>
      ) : null}
    </div>
  );
}
