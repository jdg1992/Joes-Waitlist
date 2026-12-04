import type { TextingMode } from "./types";

export function textingMode(): TextingMode {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  return sid && token && from ? "twilio" : "device";
}

export async function sendTwilio(to: string, body: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  const token = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const from = process.env.TWILIO_FROM_NUMBER?.trim() ?? "";
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: from, Body: body }),
    },
  );
  if (response.ok) return;
  let detail = "Twilio refused the text.";
  try {
    const data = (await response.json()) as { message?: string };
    if (data.message) detail = data.message.slice(0, 180);
  } catch {
    detail = "Twilio refused the text.";
  }
  throw new Error(detail);
}
