import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "bj_session";
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 14;

export function authSecret(): string | null {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "brooklyn-joes-dev-secret";
  return null;
}

export function hostPin(): string {
  const pin = (process.env.HOST_PIN || "4821").trim();
  if (!/^\d{4,8}$/.test(pin)) {
    throw new Error("HOST_PIN must be 4 to 8 digits.");
  }
  return pin;
}

export function pinsMatch(input: string, expected: string): boolean {
  const left = Buffer.from(input);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}

export function createSessionToken(expiresAt = Date.now() + SESSION_MAX_AGE_SEC * 1000): string {
  const secret = authSecret();
  if (!secret) throw new Error("AUTH_SECRET is required in production.");
  const payload = `v1.${expiresAt}`;
  const mac = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

export function verifyToken(token: string | undefined | null): boolean {
  const secret = authSecret();
  if (!secret || !token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [version, expRaw, mac] = parts;
  if (version !== "v1" || !expRaw || !mac) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = createHmac("sha256", secret).update(`v1.${expRaw}`).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function isHttps(req: Request): boolean {
  const forwarded = req.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return new URL(req.url).protocol === "https:";
}
