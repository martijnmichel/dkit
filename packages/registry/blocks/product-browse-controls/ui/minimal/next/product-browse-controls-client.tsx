"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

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
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.75rem",
        alignItems: "flex-end",
        marginBottom: "1.5rem",
        opacity: isPending ? 0.7 : 1,
      }}
    >
      <div>
        <label
          htmlFor="product-search"
          style={{ display: "block", fontSize: "0.75rem", marginBottom: "0.25rem" }}
        >
          Search
        </label>
        <input
          id="product-search"
          type="search"
          placeholder="Search products…"
          defaultValue={currentSearch}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              navigate({ search: (e.target as HTMLInputElement).value });
            }
          }}
          style={{
            padding: "0.375rem 0.5rem",
            border: "1px solid var(--dkit-border, #ddd)",
            borderRadius: "0.25rem",
            fontSize: "0.875rem",
          }}
        />
      </div>

      {categories.length > 0 ? (
        <div>
          <label
            htmlFor="product-category"
            style={{ display: "block", fontSize: "0.75rem", marginBottom: "0.25rem" }}
          >
            Category
          </label>
          <select
            id="product-category"
            value={currentCategory}
            onChange={(e) =>
              navigate({ category: e.target.value === "all" ? "" : e.target.value })
            }
            style={{
              padding: "0.375rem 0.5rem",
              border: "1px solid var(--dkit-border, #ddd)",
              borderRadius: "0.25rem",
              fontSize: "0.875rem",
            }}
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.title}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div>
        <label
          htmlFor="product-sort"
          style={{ display: "block", fontSize: "0.75rem", marginBottom: "0.25rem" }}
        >
          Sort
        </label>
        <select
          id="product-sort"
          value={currentSort || "manual"}
          onChange={(e) =>
            navigate({ sort: e.target.value === "manual" ? "" : e.target.value })
          }
          style={{
            padding: "0.375rem 0.5rem",
            border: "1px solid var(--dkit-border, #ddd)",
            borderRadius: "0.25rem",
            fontSize: "0.875rem",
          }}
        >
          <option value="manual">Manual</option>
          <option value="title">Title</option>
          <option value="price_asc">Price: low → high</option>
          <option value="price_desc">Price: high → low</option>
          <option value="newest">Newest first</option>
        </select>
      </div>

      {currentSearch || currentCategory || currentSort ? (
        <button
          onClick={() => navigate({ search: "", category: "", sort: "" })}
          style={{
            padding: "0.375rem 0.75rem",
            border: "1px solid var(--dkit-border, #ddd)",
            borderRadius: "0.25rem",
            background: "transparent",
            cursor: "pointer",
            fontSize: "0.875rem",
          }}
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}
