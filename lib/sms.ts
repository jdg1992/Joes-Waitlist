export const RESTAURANT_NAME = "Brooklyn Joes Pizza";

export function greetingName(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first || "there";
}

export function tableReadyMessage(name: string): string {
  return `Hi ${greetingName(name)}, your table at ${RESTAURANT_NAME} is ready! Please come to the host stand.`;
}

export function tableReadySmsHref(e164: string, name: string): string {
  return `sms:${e164}?&body=${encodeURIComponent(tableReadyMessage(name))}`;
}

export function joinedWaitlistMessage(name: string, quotedMinutes?: number | null): string {
  const who = greetingName(name);
  const minutes =
    typeof quotedMinutes === "number" && Number.isFinite(quotedMinutes) && quotedMinutes > 0
      ? Math.round(quotedMinutes)
      : 0;
  const quote =
    minutes > 0
      ? ` Your quoted wait is about ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`
      : "";
  return `Hi ${who}, you're on the waitlist at ${RESTAURANT_NAME}!${quote} We'll text you when your table is ready.`;
}

export function joinedWaitlistSmsHref(e164: string, name: string, quotedMinutes?: number | null): string {
  return `sms:${e164}?&body=${encodeURIComponent(joinedWaitlistMessage(name, quotedMinutes))}`;
}
