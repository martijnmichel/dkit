import { findLicense, type LicenseRecord } from "./licenses";

export function bearerLicense(
  request: Request,
): LicenseRecord | null {
  const auth = request.headers.get("authorization") || "";
  const key = auth.replace(/^Bearer\s+/i, "").trim();
  if (!key) return null;
  return findLicense(key);
}
