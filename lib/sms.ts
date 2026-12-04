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
