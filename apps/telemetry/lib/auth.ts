import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "dkit_telemetry_session";
const MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days

function sessionSecret(): string {
  const s = process.env.TELEMETRY_SESSION_SECRET;
  if (!s || s.length < 16) {
    throw new Error("TELEMETRY_SESSION_SECRET missing or too short");
  }
  return s;
}

function operatorEmail(): string {
  return (process.env.TELEMETRY_EMAIL || "").trim().toLowerCase();
}

function passwordHash(): string {
  return (process.env.TELEMETRY_PASSWORD_HASH || "").trim();
}

/** Format: scrypt$N$r$p$saltB64$hashB64 */
export function hashPassword(password: string): string {
  const N = 16384;
  const r = 8;
  const p = 1;
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4]!, "base64");
  const expected = Buffer.from(parts[5]!, "base64");
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
  const actual = scryptSync(password, salt, expected.length, { N, r, p });
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function sign(payloadB64: string): string {
  return createHmac("sha256", sessionSecret()).update(payloadB64).digest("base64url");
}

export function createSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: email.toLowerCase(),
      exp: Math.floor(Date.now() / 1000) + MAX_AGE_SEC,
    }),
    "utf8",
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string): { email: string } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: string;
      exp?: number;
    };
    if (!data.email || typeof data.exp !== "number") return null;
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    return { email: data.email.toLowerCase() };
  } catch {
    return null;
  }
}

export async function login(email: string, password: string): Promise<boolean> {
  const expectedEmail = operatorEmail();
  const hash = passwordHash();
  if (!expectedEmail || !hash) return false;
  if (email.trim().toLowerCase() !== expectedEmail) {
    // Burn time roughly like a hash verify
    verifyPassword(password, hashPassword("dummy-password-for-timing"));
    return false;
  }
  return verifyPassword(password, hash);
}

export async function setSessionCookie(email: string): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, createSessionToken(email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SEC,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSession(): Promise<{ email: string } | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const session = readSessionToken(token);
  if (!session) return null;
  if (session.email !== operatorEmail()) return null;
  return session;
}

export function fingerprintSecret(): string {
  return createHash("sha256").update(sessionSecret()).digest("hex").slice(0, 12);
}
