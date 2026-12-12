import fs from "node:fs";
import path from "node:path";

/** Read DIRECTUS_* from project `.env.local` / `.env` / process.env. */
export function getDirectusCredsFromEnv(projectRoot: string): {
  DIRECTUS_URL?: string;
  DIRECTUS_TOKEN?: string;
} {
  const fileEnv = {
    ...parseEnvFile(path.join(projectRoot, ".env")),
    ...parseEnvFile(path.join(projectRoot, ".env.local")),
  };
  const url =
    process.env.DIRECTUS_URL?.trim() ||
    fileEnv.DIRECTUS_URL?.trim() ||
    undefined;
  const token =
    process.env.DIRECTUS_TOKEN?.trim() ||
    fileEnv.DIRECTUS_TOKEN?.trim() ||
    undefined;
  return {
    ...(url ? { DIRECTUS_URL: url } : {}),
    ...(token ? { DIRECTUS_TOKEN: token } : {}),
  };
}

function parseEnvFile(file: string): Record<string, string> {
  if (!fs.existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}
