import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Header } from "@/components/brand";
import { PinForm } from "@/components/pin-form";
import { SESSION_COOKIE, hostPin, verifyToken } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const jar = await cookies();
  if (verifyToken(jar.get(SESSION_COOKIE)?.value)) redirect("/waitlist");

  let pinLength = 4;
  let configError = "";
  try {
    pinLength = hostPin().length;
  } catch (error) {
    configError = error instanceof Error ? error.message : "HOST_PIN is not valid.";
  }
  const showDemoHint = !configError && (process.env.HOST_PIN || "4821").trim() === "4821";

  return (
    <div className="login-screen">
      <Header />
      <main className="login-main">
        <PinForm pinLength={pinLength} showDemoHint={showDemoHint} configError={configError} />
      </main>
    </div>
  );
}
