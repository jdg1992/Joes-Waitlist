import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { WaitlistBoard } from "@/components/waitlist-board";
import { listParties } from "@/lib/parties";
import { SESSION_COOKIE, verifyToken } from "@/lib/session";
import { textingMode } from "@/lib/texting";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function WaitlistPage() {
  const jar = await cookies();
  if (!verifyToken(jar.get(SESSION_COOKIE)?.value)) redirect("/login");

  try {
    const parties = await listParties();
    return <WaitlistBoard initialParties={parties} initialNow={Date.now()} texting={textingMode()} />;
  } catch (error) {
    console.error("waitlist load failed", error instanceof Error ? error.message : "error");
    return (
      <main className="login-screen">
        <div className="login-main">
          <div className="trouble">
            <h1>Waitlist unavailable</h1>
            <p>
              The database did not open. On this computer, stop the app and start it again. On the internet, check the
              database URL and token, then redeploy.
            </p>
          </div>
        </div>
      </main>
    );
  }
}
