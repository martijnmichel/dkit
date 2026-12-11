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
  categories = [],
}: {
  categories?: Array<{ slug: string; title: string }>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentSearch = searchParams.get("search") ?? "";
  const currentCategory = searchParams.get("category") ?? "";
  const currentSort = searchParams.get("sort") ?? "";

  const navigate = useCallback(
    (overrides: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(overrides)) {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      }
      params.delete("page");
      startTransition(() => {
        router.push(`?${params.toString()}`);
      });
    },
    [router, searchParams],
  );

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
              navigate({ search: (e.target as HTMLInputElement).value });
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
            value={currentCategory || "all"}
            onValueChange={(value) =>
              navigate({ category: value === "all" ? "" : String(value ?? "") })
            }
          >
            <SelectTrigger className="w-full min-w-[160px]">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.slug} value={cat.slug}>
                  {cat.title}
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
          value={currentSort || "manual"}
          onValueChange={(value) =>
            navigate({
              sort: value === "manual" ? "" : String(value ?? ""),
            })
          }
        >
          <SelectTrigger className="w-full min-w-[140px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="manual">Manual</SelectItem>
            <SelectItem value="title">Title</SelectItem>
            <SelectItem value="price_asc">Price: low → high</SelectItem>
            <SelectItem value="price_desc">Price: high → low</SelectItem>
            <SelectItem value="newest">Newest first</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {currentSearch || currentCategory || currentSort ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate({ search: "", category: "", sort: "" })}
        >
          Clear
        </Button>
      ) : null}
    </div>
  );
}
