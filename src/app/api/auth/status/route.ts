import { NextResponse } from "next/server";
import { getEnvConfig } from "@/lib/env";
import { getAuthenticatedSession } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

/**
 * Returns authentication status and supported household sign-in modes without exposing secrets.
 */
export async function GET() {
  const config = getEnvConfig();
  const session = await getAuthenticatedSession();
  return NextResponse.json({
    authenticated: Boolean(session),
    subject: session?.sub ?? null,
    authModes: {
      passcode: Boolean(config.authPasscode),
      password: Boolean(config.authPassword),
    },
  });
}
