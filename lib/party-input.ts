import { normalizePhone } from "./phone";

export const QUOTE_PRESETS = [10, 15, 20, 30, 45] as const;

export type NewParty = {
  name: string;
  phone: string;
  quotedMinutes: number;
  partySize: number | null;
};

export function parseNewParty(
  body: unknown,
): { ok: true; value: NewParty } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Enter the party details." };
  }
  const record = body as Record<string, unknown>;
  const name =
    typeof record.name === "string"
      ? record.name.replace(/[\u0000-\u001F]/g, " ").trim().replace(/\s+/g, " ")
      : "";
  if (!name) return { ok: false, error: "Enter a name." };
  if (name.length > 80) return { ok: false, error: "That name is too long." };

  if (typeof record.phone !== "string") {
    return { ok: false, error: "Enter a phone number with an area code." };
  }
  const phone = normalizePhone(record.phone);
  if (!phone) return { ok: false, error: "Enter a phone number with an area code." };

  const quoted =
    typeof record.quotedMinutes === "number"
      ? record.quotedMinutes
      : typeof record.quotedMinutes === "string" && record.quotedMinutes.trim()
        ? Number(record.quotedMinutes)
        : Number.NaN;
  if (!Number.isInteger(quoted) || quoted < 1 || quoted > 180) {
    return { ok: false, error: "Choose a quoted wait from 1 to 180 minutes." };
  }

  let partySize: number | null = null;
  const rawSize = record.partySize;
  if (rawSize !== null && rawSize !== undefined && rawSize !== "") {
    const size = typeof rawSize === "number" ? rawSize : Number(rawSize);
    if (!Number.isInteger(size) || size < 1 || size > 30) {
      return { ok: false, error: "Party size should be from 1 to 30, or left blank." };
    }
    partySize = size;
  }

  return { ok: true, value: { name, phone, quotedMinutes: quoted, partySize } };
}
