"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";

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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce only on draft
  }, [searchDraft, currentSearch, currentCategory, basePath, navigate]);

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
            value={currentCategory || "all"}
            onChange={(e) => {
              const slug = e.target.value === "all" ? "" : e.target.value;
              navigate(catalogPath(slug), { search: searchDraft.trim() });
            }}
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
            navigate(catalogPath(currentCategory), {
              search: searchDraft.trim(),
              sort: e.target.value === "manual" ? "" : e.target.value,
            })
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

      {currentSearch || currentCategory || currentSort || searchDraft ? (
        <button
          onClick={() => {
            setSearchDraft("");
            navigate(basePath, { search: "", sort: "" });
          }}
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
