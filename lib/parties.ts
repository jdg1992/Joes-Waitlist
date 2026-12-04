import { parseNewParty } from "./party-input";
import { formatPhone } from "./phone";
import { joinedWaitlistMessage, joinedWaitlistSmsHref, tableReadyMessage, tableReadySmsHref } from "./sms";
import type { Party } from "./types";
import { getDb, ready } from "./db";

function toParty(row: Record<string, unknown>): Party {
  const name = String(row.name);
  const phone = String(row.phone);
  return {
    id: String(row.id),
    name,
    phoneDisplay: formatPhone(phone),
    phoneE164: phone,
    partySize: row.party_size == null ? null : Number(row.party_size),
    quotedMinutes: Number(row.quoted_minutes),
    createdAt: Number(row.created_at),
    readyMessage: tableReadyMessage(name),
    smsHref: tableReadySmsHref(phone, name),
    joinedMessage: joinedWaitlistMessage(name, Number(row.quoted_minutes)),
    joinedSmsHref: joinedWaitlistSmsHref(phone, name, Number(row.quoted_minutes)),
  };
}

const PARTY_COLUMNS = "id, name, phone, party_size, quoted_minutes, created_at";

export async function listParties(): Promise<Party[]> {
  await ready();
  const db = await getDb();
  await db.run(
    "DELETE FROM parties WHERE status != 'waiting' AND closed_at IS NOT NULL AND closed_at < ?",
    [Date.now() - 60 * 60 * 1000],
  );
  const rows = await db.all(
    `SELECT ${PARTY_COLUMNS} FROM parties WHERE status = 'waiting' ORDER BY created_at ASC, rowid ASC`,
  );
  return rows.map(toParty);
}

export async function getWaitingParty(id: string): Promise<Party | null> {
  await ready();
  const db = await getDb();
  const row = await db.get(
    `SELECT ${PARTY_COLUMNS} FROM parties WHERE id = ? AND status = 'waiting'`,
    [id],
  );
  return row ? toParty(row) : null;
}

export async function createParty(
  input: unknown,
): Promise<{ ok: true; parties: Party[]; party: Party | null } | { ok: false; error: string }> {
  const parsed = parseNewParty(input);
  if (!parsed.ok) return parsed;
  await ready();
  const db = await getDb();
  const { name, phone, quotedMinutes, partySize } = parsed.value;
  const id = crypto.randomUUID();
  await db.run(
    `INSERT INTO parties (id, name, phone, party_size, quoted_minutes, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'waiting', ?)`,
    [id, name, phone, partySize, quotedMinutes, Date.now()],
  );
  const parties = await listParties();
  const party = parties.find((item) => item.id === id) ?? null;
  return { ok: true, parties, party };
}

export async function closeParty(
  id: string,
  status: "seated" | "removed",
): Promise<{ ok: true; parties: Party[] } | { ok: false; error: string }> {
  await ready();
  const db = await getDb();
  const result = await db.run(
    "UPDATE parties SET status = ?, closed_at = ? WHERE id = ? AND status = 'waiting'",
    [status, Date.now(), id],
  );
  if (result.changes === 0) return { ok: false, error: "That party is no longer waiting." };
  return { ok: true, parties: await listParties() };
}

export async function reopenParty(
  id: string,
): Promise<{ ok: true; parties: Party[] } | { ok: false; error: string }> {
  await ready();
  const db = await getDb();
  const result = await db.run(
    "UPDATE parties SET status = 'waiting', closed_at = NULL WHERE id = ? AND status IN ('seated', 'removed')",
    [id],
  );
  if (result.changes === 0) return { ok: false, error: "That party can't be put back on the list." };
  return { ok: true, parties: await listParties() };
}
