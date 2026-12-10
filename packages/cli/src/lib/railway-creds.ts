import { randomSecret } from "@dkit/provision";

export type RailwayAdminCreds = {
  projectName: string;
  projectSlug: string;
  adminEmail: string;
  adminPassword: string;
  /** Cryptographically random Directus static token (not derived from names). */
  staticToken: string;
};

/** Slug for emails / passwords: lowercase alnum + hyphens. */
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
 * Admin email/password from Railway project + folder name (memorable for first login).
 * Static token is always a fresh random secret.
 */
export function generateRailwayAdminCreds(opts: {
  projectName: string;
  folderName: string;
}): RailwayAdminCreds {
  const projectName = opts.projectName.trim() || "dkit";
  const projectSlug = slugifyName(projectName);
  const folderSlug = slugifyName(opts.folderName || projectName);

  // Use example.com — Directus rejects reserved TLDs like .local
  const adminEmail = `admin@${projectSlug}.example.com`;
  let adminPassword =
    projectSlug === folderSlug
      ? `${projectSlug}-admin`
      : `${projectSlug}-${folderSlug}`;
  if (adminPassword.length < 8) {
    adminPassword = `${adminPassword}-${randomSecret(6)}`;
  }

  return {
    projectName,
    projectSlug,
    adminEmail,
    adminPassword,
    staticToken: randomSecret(32),
  };
}
