import { randomPassword, randomSecret } from "@dkit/provision";

export type RailwayAdminCreds = {
  projectName: string;
  projectSlug: string;
  adminEmail: string;
  adminPassword: string;
  /** Cryptographically random Directus static token (not derived from names). */
  staticToken: string;
};

/** Slug for admin email local-part host: lowercase alnum + hyphens. */
export function slugifyName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "dkit"
  );
}

/**
 * Admin email from Railway project name; password + static token are random secrets.
 * `folderName` is accepted for call-site compatibility (no longer used for password).
 */
export function generateRailwayAdminCreds(opts: {
  projectName: string;
  folderName: string;
}): RailwayAdminCreds {
  const projectName = opts.projectName.trim() || "dkit";
  const projectSlug = slugifyName(projectName);

  // Use example.com — Directus rejects reserved TLDs like .local
  const adminEmail = `admin@${projectSlug}.example.com`;

  return {
    projectName,
    projectSlug,
    adminEmail,
    adminPassword: randomPassword(18),
    staticToken: randomSecret(32),
  };
}
