/**
 * Parse `export type DirectusSchema = { … }` from a module types file.
 * Fields must use named types only (`Foo` or `Foo[]`) — no inline object types.
 */

export type DirectusSchemaField = {
  /** Logical collection key (e.g. `posts`, not `dkit_posts`). */
  logical: string;
  /** Exported type name from the same module types file. */
  typeName: string;
  /** Bare type = Directus singleton; `Type[]` = regular collection. */
  singleton: boolean;
};

const SCHEMA_START = /export\s+type\s+DirectusSchema\s*=\s*\{/m;
const FIELD =
  /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z_][A-Za-z0-9_]*)(\[\])?\s*;/;

/** Extract the `{ … }` body of DirectusSchema, respecting nested braces. */
function extractSchemaBody(source: string): string | null {
  const match = SCHEMA_START.exec(source);
  if (!match || match.index === undefined) return null;

  let i = match.index + match[0].length;
  let depth = 1;
  let body = "";
  while (i < source.length && depth > 0) {
    const ch = source[i]!;
    if (ch === "{") {
      depth++;
      body += ch;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) break;
      body += ch;
    } else {
      body += ch;
    }
    i++;
  }
  return depth === 0 ? body : null;
}

/** Strip // and /* *\/ comments so field lines parse cleanly. */
function stripComments(body: string): string {
  return body
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
}

/**
 * Parse DirectusSchema fields from module `types.ts` / `types.multilocale.ts` source.
 * Returns [] when the alias is missing or malformed.
 */
export function parseDirectusSchema(source: string): DirectusSchemaField[] {
  const body = extractSchemaBody(source);
  if (body == null) return [];

  const fields: DirectusSchemaField[] = [];
  const seen = new Set<string>();
  for (const line of stripComments(body).split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = FIELD.exec(trimmed);
    if (!m) continue;
    const logical = m[1]!;
    const typeName = m[2]!;
    const singleton = !m[3];
    if (seen.has(logical)) continue;
    seen.add(logical);
    fields.push({ logical, typeName, singleton });
  }
  return fields;
}
