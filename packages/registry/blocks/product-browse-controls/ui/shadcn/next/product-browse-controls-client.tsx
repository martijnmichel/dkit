"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

const SEARCH_DEBOUNCE_MS = 350;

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
  const [searchDraft, setSearchDraft] = useState(currentSearch);

  useEffect(() => {
    setSearchDraft(currentSearch);
  }, [currentSearch]);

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

  const navigate = useCallback(
    (
      path: string,
      overrides: Record<string, string>,
      mode: "push" | "replace" = "push",
    ) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("category");
      params.delete("page");
      for (const [key, value] of Object.entries(overrides)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      const qs = params.toString();
      const href = qs ? `${path}?${qs}` : path;
      startTransition(() => {
        if (mode === "replace") router.replace(href);
        else router.push(href);
      });
    },
    [router, searchParams],
  );

  const catalogPath = (slug: string) =>
    slug
      ? `${basePath.replace(/\/$/, "")}/category/${encodeURIComponent(slug)}`
      : basePath;

  useEffect(() => {
    const next = searchDraft.trim();
    if (next === currentSearch) return;
    const timer = window.setTimeout(() => {
      navigate(catalogPath(currentCategory), { search: next }, "replace");
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
    // catalogPath/navigate are stable enough via deps below
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce only on draft
  }, [searchDraft, currentSearch, currentCategory, basePath, navigate]);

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
          value={searchDraft}
          onChange={(e) => setSearchDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              navigate(
                catalogPath(currentCategory),
                { search: searchDraft.trim() },
                "replace",
              );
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
              navigate(catalogPath(slug), { search: searchDraft.trim() });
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
            navigate(catalogPath(currentCategory), {
              search: searchDraft.trim(),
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

      {currentSearch || currentCategory || currentSort || searchDraft ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSearchDraft("");
            navigate(basePath, { search: "", sort: "" });
          }}
        >
          Clear
        </Button>
      ) : null}
    </div>
  );
}
