import { redirect } from "next/navigation";
import { getEnvConfig } from "@/lib/env";
import { getAuthenticatedSession } from "@/lib/server-auth";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getAuthenticatedSession();
  if (session) {
    redirect("/");
  }

  const config = getEnvConfig();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-8 safe-pt safe-pb">
      <LoginForm
        supportsPasscode={Boolean(config.authPasscode)}
        supportsPassword={Boolean(config.authPassword)}
      />
    </main>
  );
}
