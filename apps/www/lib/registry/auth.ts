import { findLicense, type LicenseRecord } from "./licenses";

export async function bearerLicense(
  request: Request,
): Promise<LicenseRecord | null> {
  const auth = request.headers.get("authorization") || "";
  const key = auth.replace(/^Bearer\s+/i, "").trim();
  if (!key) return null;
  return findLicense(key);
}
