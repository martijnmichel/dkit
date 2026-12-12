import fs from "node:fs";
import path from "node:path";

/** Read a single key from `.env.local` then `.env` in projectRoot. */
export function readEnvFileToken(
  projectRoot: string,
  keys: string[],
): string | null {
  for (const file of [".env.local", ".env"]) {
    const full = path.join(projectRoot, file);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, "utf8");
    for (const key of keys) {
      const value = parseEnvKey(text, key);
      if (value) return value;
    }
  }
  return null;
}

function parseEnvKey(text: string, key: string): string | null {
  const re = new RegExp(`^\\s*${escapeRegExp(key)}\\s*=\\s*(.*)$`, "m");
  const m = text.match(re);
  if (!m) return null;
  let v = m[1]?.trim() ?? "";
  if (!v || v.startsWith("#")) return null;
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1);
  }
  return v.trim() || null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
