const TIME_ZONE = "America/New_York";

export function waitedMinutes(createdAt: number, now = Date.now()): number {
  return Math.max(0, Math.floor((now - createdAt) / 60_000));
}

export function isOverdue(createdAt: number, quotedMinutes: number, now = Date.now()): boolean {
  return now - createdAt > quotedMinutes * 60_000;
}

export function formatWaited(createdAt: number, now = Date.now()): string {
  const minutes = waitedMinutes(createdAt, now);
  if (minutes < 1) return "Just added";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (remainder === 0) return `${hours} hr`;
  return `${hours} hr ${remainder} min`;
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((item) => item.type === type)?.value ?? "";
}

export function formatAdded(ms: number, now = Date.now()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    month: "short",
    day: "numeric",
  }).formatToParts(new Date(ms));
  const period = part(parts, "dayPeriod").replace(/\./g, "").toUpperCase();
  const time = `${part(parts, "hour")}:${part(parts, "minute")}${period ? ` ${period}` : ""}`;
  const dayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  if (dayKey.format(new Date(ms)) === dayKey.format(new Date(now))) return time;
  return `${part(parts, "month")} ${part(parts, "day")} · ${time}`;
}
