import { clientIp, json } from "@/lib/http";
import { LoginLockedError, assertCanAttempt, clearLoginFailures, recordLoginFailure } from "@/lib/login-guard";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
  createSessionToken,
  hostPin,
  isHttps,
  pinsMatch,
} from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let pin = "";
  try {
    const body = (await req.json()) as { pin?: unknown };
    pin = typeof body?.pin === "string" ? body.pin.trim() : "";
  } catch {
    return json({ error: "Enter the PIN." }, 400);
  }

  const ip = clientIp(req);
  try {
    await assertCanAttempt(ip);
  } catch (error) {
    if (error instanceof LoginLockedError) return json({ error: error.message }, 429);
    console.error("login check failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not check the PIN. Try again." }, 500);
  }

  let expected = "";
  try {
    expected = hostPin();
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "HOST_PIN is not valid." }, 500);
  }

  if (!pinsMatch(pin, expected)) {
    try {
      await recordLoginFailure(ip);
    } catch {
      // Still reject a wrong PIN if the lockout counter cannot be saved.
    }
    return json({ error: "That PIN is not right." }, 401);
  }

  try {
    await clearLoginFailures(ip);
    const response = json({ ok: true });
    response.cookies.set({
      name: SESSION_COOKIE,
      value: createSessionToken(),
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps(req),
      path: "/",
      maxAge: SESSION_MAX_AGE_SEC,
    });
    return response;
  } catch (error) {
    console.error("login failed", error instanceof Error ? error.message : "error");
    const message =
      error instanceof Error && error.message.includes("AUTH_SECRET")
        ? "The server needs AUTH_SECRET before anyone can sign in."
        : "Could not sign in. Try again.";
    return json({ error: message }, 500);
  }
}
