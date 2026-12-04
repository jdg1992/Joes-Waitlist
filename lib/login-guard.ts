import { getDb, ready } from "./db";

const LOCK_MS = 5 * 60 * 1000;

export class LoginLockedError extends Error {
  readonly minutes: number;

  constructor(minutes: number) {
    super(`Too many tries. Wait ${minutes} minute${minutes === 1 ? "" : "s"} and try again.`);
    this.name = "LoginLockedError";
    this.minutes = minutes;
  }
}

export async function assertCanAttempt(ip: string): Promise<void> {
  await ready();
  const row = await (await getDb()).get("SELECT locked_until FROM login_attempts WHERE ip = ?", [ip]);
  if (!row || row.locked_until == null) return;
  const until = Number(row.locked_until);
  if (until > Date.now()) {
    throw new LoginLockedError(Math.max(1, Math.ceil((until - Date.now()) / 60_000)));
  }
}

export async function recordLoginFailure(ip: string): Promise<void> {
  await ready();
  const db = await getDb();
  const existing = await db.get("SELECT fails FROM login_attempts WHERE ip = ?", [ip]);
  const fails = (existing ? Number(existing.fails) : 0) + 1;
  if (fails >= 5) {
    await db.run(
      `INSERT INTO login_attempts (ip, fails, locked_until) VALUES (?, 0, ?)
       ON CONFLICT(ip) DO UPDATE SET fails = 0, locked_until = excluded.locked_until`,
      [ip, Date.now() + LOCK_MS],
    );
    return;
  }
  await db.run(
    `INSERT INTO login_attempts (ip, fails, locked_until) VALUES (?, ?, NULL)
     ON CONFLICT(ip) DO UPDATE SET fails = excluded.fails, locked_until = NULL`,
    [ip, fails],
  );
}

export async function clearLoginFailures(ip: string): Promise<void> {
  await ready();
  await (await getDb()).run("DELETE FROM login_attempts WHERE ip = ?", [ip]);
}
