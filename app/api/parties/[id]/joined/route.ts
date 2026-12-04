import { json, requireAuth } from "@/lib/http";
import { getWaitingParty } from "@/lib/parties";
import { sendTwilio, textingMode } from "@/lib/texting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { id } = await context.params;
  const party = await getWaitingParty(id);
  if (!party) return json({ error: "That party is no longer waiting." }, 404);

  if (textingMode() !== "twilio") {
    return json({ ok: true, mode: "device", message: party.joinedMessage, smsHref: party.joinedSmsHref });
  }

  try {
    await sendTwilio(party.phoneE164, party.joinedMessage);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Could not send the text.";
    return json({ error: `Couldn't send the text. ${detail}` }, 502);
  }
  return json({ ok: true, mode: "twilio", message: party.joinedMessage });
}
