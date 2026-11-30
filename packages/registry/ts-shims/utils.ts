/** Authoring shim — installed apps use lib/utils.ts */
export function cn(
  ...inputs: Array<
    string | false | null | undefined | Record<string, boolean> | unknown
  >,
): string {
  return inputs
    .flatMap((input) => {
      if (!input || typeof input === "function") return [];
      if (typeof input === "string") return [input];
      if (typeof input === "object" && !Array.isArray(input)) {
        return Object.entries(input as Record<string, boolean>)
          .filter(([, on]) => on)
          .map(([key]) => key);
      }
      return [];
    })
    .join(" ");
}
