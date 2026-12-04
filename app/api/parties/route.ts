import { json, requireAuth } from "@/lib/http";
import { createParty, listParties } from "@/lib/parties";
import { textingMode } from "@/lib/texting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    return json({ parties: await listParties(), texting: textingMode() });
  } catch (error) {
    console.error("list failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not load the waitlist." }, 500);
  }
}

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Enter the party details." }, 400);
  }
  try {
    const result = await createParty(body);
    if (!result.ok) return json({ error: result.error }, 400);
    return json({ parties: result.parties, party: result.party, texting: textingMode() }, 201);
  } catch (error) {
    console.error("create failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not add that party." }, 500);
  }
}
