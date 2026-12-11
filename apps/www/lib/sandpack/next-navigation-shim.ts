/**
 * Sandpack (CRA) has no Next.js runtime. Blocks that call
 * `next/navigation` get this shim rewritten in at preview time.
 */
export const NEXT_NAVIGATION_SHIM = `import { useMemo, useSyncExternalStore } from "react";

function subscribe(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function getSearch() {
  return typeof window !== "undefined" ? window.location.search : "";
}

export function useRouter() {
  return {
    push(href: string) {
      if (typeof window === "undefined") return;
      const url = href.startsWith("?")
        ? \`\${window.location.pathname}\${href}\`
        : href;
      window.history.pushState({}, "", url);
      window.dispatchEvent(new PopStateEvent("popstate"));
    },
    replace(href: string) {
      if (typeof window === "undefined") return;
      const url = href.startsWith("?")
        ? \`\${window.location.pathname}\${href}\`
        : href;
      window.history.replaceState({}, "", url);
      window.dispatchEvent(new PopStateEvent("popstate"));
    },
    refresh() {},
    back() {
      if (typeof window !== "undefined") window.history.back();
    },
    forward() {
      if (typeof window !== "undefined") window.history.forward();
    },
    prefetch() {},
  };
}

export function useSearchParams() {
  const search = useSyncExternalStore(subscribe, getSearch, () => "");
  return useMemo(() => {
    const q = search.startsWith("?") ? search.slice(1) : search;
    return new URLSearchParams(q);
  }, [search]);
}

export function usePathname() {
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== "undefined" ? window.location.pathname : "/"),
    () => "/",
  );
}
`;
