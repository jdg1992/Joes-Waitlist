import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifyToken } from "./session";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function requireAuth() {
  const jar = await cookies();
  if (!verifyToken(jar.get(SESSION_COOKIE)?.value)) {
    return json({ error: "Sign in required." }, 401);
  }
  return null;
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const raw = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  return raw.slice(0, 64);
}
