import { randomBytes } from "node:crypto";

export function randomSecret(byteLength = 24): string {
  return randomBytes(byteLength).toString("base64url");
}

export function randomPassword(byteLength = 18): string {
  return randomBytes(byteLength).toString("base64url");
}
