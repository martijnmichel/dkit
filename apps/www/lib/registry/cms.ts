/**
 * Kurbo Directus (cms.kurbo.dev) — license store + customer users.
 * Token: same APP_ADMIN static token as kurbo web (`KURBO_ADMIN_APP_TOKEN`).
 */

export function cmsConfigured(): boolean {
  return Boolean(process.env.KURBO_ADMIN_APP_TOKEN?.trim());
}

export function cmsUrl(): string {
  return (
    process.env.DKIT_CMS_URL?.trim() ||
    process.env.KURBO_CMS_URL?.trim() ||
    "https://cms.kurbo.dev"
  ).replace(/\/$/, "");
}

export function cmsToken(): string {
  const token = process.env.KURBO_ADMIN_APP_TOKEN?.trim();
  if (!token) {
    throw new Error("KURBO_ADMIN_APP_TOKEN is not set");
  }
  return token;
}

/** Kurbo storefront customer role (same as theme purchases). */
export const KURBO_CUSTOMER_ROLE_ID =
  process.env.KURBO_CUSTOMER_ROLE_ID?.trim() ||
  "72eac9a1-bf6a-49ef-b802-766540239f00";

type CmsResult<T> = { data: T };

export async function cmsRequest<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${cmsUrl()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${cmsToken()}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json()) as CmsResult<T> & {
    errors?: { message?: string }[];
  };
  if (!res.ok) {
    const msg =
      json.errors?.map((e) => e.message).filter(Boolean).join("; ") ||
      `CMS ${method} ${path} → ${res.status}`;
    throw new Error(msg);
  }
  return json.data;
}
