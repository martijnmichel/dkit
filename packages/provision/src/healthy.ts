export type WaitHealthyOpts = {
  url: string;
  timeoutMs?: number;
  intervalMs?: number;
  signal?: AbortSignal;
};

/** True when a response body looks like Railway's edge 404, not Directus. */
export function isRailwayApplicationNotFound(body: string): boolean {
  return (
    /Application not found/i.test(body) ||
    (/"code"\s*:\s*404/.test(body) && /"status"\s*:\s*"error"/.test(body))
  );
}

/** True when JSON looks like a Directus API envelope. */
export function looksLikeDirectusJson(body: string): boolean {
  if (isRailwayApplicationNotFound(body)) return false;
  try {
    const json = JSON.parse(body) as {
      data?: unknown;
      errors?: unknown;
      public?: unknown;
    };
    return (
      json != null &&
      typeof json === "object" &&
      ("data" in json || "errors" in json || "public" in json)
    );
  } catch {
    return false;
  }
}

/** Poll until Directus server endpoints respond (not Railway edge 404). */
export async function waitDirectusHealthy(
  opts: WaitHealthyOpts,
): Promise<void> {
  const timeoutMs = opts.timeoutMs ?? 5 * 60_000;
  const intervalMs = opts.intervalMs ?? 3_000;
  const base = opts.url.replace(/\/$/, "");
  const paths = ["/server/health", "/server/ping", "/server/info"];
  const deadline = Date.now() + timeoutMs;
  let lastErr = "not started";

  while (Date.now() < deadline) {
    if (opts.signal?.aborted) {
      throw new Error("Aborted while waiting for Directus");
    }
    for (const path of paths) {
      try {
        const res = await fetch(`${base}${path}`, {
          signal: opts.signal,
        });
        const text = await res.text();
        if (isRailwayApplicationNotFound(text)) {
          lastErr = `Railway edge not ready (${path})`;
          continue;
        }
        if (res.ok) return;
        // /server/info often 200 with Directus JSON; accept Directus-shaped bodies
        if (looksLikeDirectusJson(text)) return;
        lastErr = `HTTP ${res.status} on ${path}`;
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e);
      }
    }
    await sleep(intervalMs);
  }

  throw new Error(
    `Directus not healthy at ${base} within ${timeoutMs}ms (${lastErr})`,
  );
}

/**
 * Wait until POST /auth/login reaches Directus (success or Directus auth error),
 * not Railway's "Application not found".
 */
export async function waitDirectusAuthReady(
  opts: WaitHealthyOpts & { adminEmail?: string },
): Promise<void> {
  const timeoutMs = opts.timeoutMs ?? 5 * 60_000;
  const intervalMs = opts.intervalMs ?? 3_000;
  const base = opts.url.replace(/\/$/, "");
  const deadline = Date.now() + timeoutMs;
  let lastErr = "not started";
  const email = opts.adminEmail ?? "probe@example.com";

  while (Date.now() < deadline) {
    if (opts.signal?.aborted) {
      throw new Error("Aborted while waiting for Directus auth");
    }
    try {
      const res = await fetch(`${base}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "__dkit_probe__" }),
        signal: opts.signal,
      });
      const text = await res.text();
      if (isRailwayApplicationNotFound(text)) {
        lastErr = "Railway edge not ready (/auth/login)";
      } else if (looksLikeDirectusJson(text)) {
        // Directus answered (invalid creds or success) — auth stack is up
        return;
      } else {
        lastErr = `HTTP ${res.status} on /auth/login: ${text.slice(0, 120)}`;
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
    await sleep(intervalMs);
  }

  throw new Error(
    `Directus auth not ready at ${base} within ${timeoutMs}ms (${lastErr})`,
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
