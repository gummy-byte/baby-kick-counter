import { NextResponse, type NextRequest } from "next/server";
import { getEnvConfig } from "@/lib/env";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyHouseholdCredentials,
  type LoginAttemptInput,
} from "@/lib/auth";
import { isRequestHttps } from "@/lib/server-auth";

/**
 * Authenticates household credentials and issues a long-lived HMAC-signed HttpOnly cookie.
 */
export async function POST(request: NextRequest) {
  let body: LoginAttemptInput;
  try {
    body = (await request.json()) as LoginAttemptInput;
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const config = getEnvConfig();
  const result = verifyHouseholdCredentials(body, config);

  if (!result.valid) {
    return NextResponse.json(
      { error: "Incorrect passcode or credentials. Please try again." },
      { status: 401 }
    );
  }

  const token = await createSessionToken(
    result.subject,
    config.authSecret,
    config.sessionMaxAgeSeconds
  );

  const response = NextResponse.json({
    ok: true,
    subject: result.subject,
  });

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isRequestHttps(request),
    path: "/",
    maxAge: config.sessionMaxAgeSeconds,
  });

  return response;
}
