export type TextingMode = "device" | "twilio";

export type Party = {
  id: string;
  name: string;
  phoneDisplay: string;
  phoneE164: string;
  partySize: number | null;
  quotedMinutes: number;
  createdAt: number;
  readyMessage: string;
  smsHref: string;
  joinedMessage: string;
  joinedSmsHref: string;
};
