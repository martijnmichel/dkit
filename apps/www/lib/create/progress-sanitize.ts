/**
 * Strip host/server paths from create-job progress so the mock terminal
 * looks like a local CLI, not a dump of www disk layout.
 */
export function sanitizeCreateProgressMessage(message: string): string {
  let s = String(message ?? "");
  if (!s) return s;

  // Unix absolute paths → basename (keep leading punctuation/spacing)
  s = s.replace(
    /(^|[\s="'`(])(\/(?:Users|Volumes|home|var|tmp|private|opt|root|mnt)\/[^\s"'`)\]]+)/g,
    (_m, prefix: string, abs: string) => {
      const base = abs.replace(/\/+$/, "").split("/").pop() || "file";
      return `${prefix}${base}`;
    },
  );

  // Any other long absolute path (e.g. /app/… in containers)
  s = s.replace(
    /(^|[\s="'`(])(\/(?:[\w.-]+\/){2,}[\w.-]+)/g,
    (_m, prefix: string, abs: string) => {
      if (abs.includes("://")) return `${prefix}${abs}`;
      const base = abs.replace(/\/+$/, "").split("/").pop() || "file";
      return `${prefix}${base}`;
    },
  );

  // Windows paths
  s = s.replace(/[A-Za-z]:\\[^\s"'`)\]]+/g, (abs) => {
    const parts = abs.replace(/\\+$/, "").split(/\\+/);
    return parts[parts.length - 1] || "file";
  });

  s = s.replace(/create-jobs\/[^\s"'`)\]]+/g, "project");
  s = s.replace(/create-recipe-cache\/[^\s"'`)\]]+/g, "cache");

  return s;
}
