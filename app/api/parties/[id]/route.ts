import { json, requireAuth } from "@/lib/http";
import { closeParty, reopenParty } from "@/lib/parties";
import { textingMode } from "@/lib/texting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Missing party." }, 400);

  let action = "";
  try {
    const body = (await req.json()) as { action?: unknown };
    action = typeof body?.action === "string" ? body.action : "";
  } catch {
    return json({ error: "Missing action." }, 400);
  }

  try {
    const result =
      action === "seat"
        ? await closeParty(id, "seated")
        : action === "remove"
          ? await closeParty(id, "removed")
          : action === "restore"
            ? await reopenParty(id)
            : null;
    if (!result) return json({ error: "Unknown action." }, 400);
    if (!result.ok) return json({ error: result.error }, 409);
    return json({ parties: result.parties, texting: textingMode() });
  } catch (error) {
    console.error("update failed", error instanceof Error ? error.message : "error");
    return json({ error: "Could not update that party." }, 500);
  }
}
