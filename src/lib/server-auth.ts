import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getEnvConfig } from "./env";
import { SESSION_COOKIE_NAME, verifySessionToken, type SessionTokenPayload } from "./auth";

/**
 * Checks whether the incoming request arrived over HTTPS (directly or via reverse proxy).
 */
export function isRequestHttps(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    const firstProto = forwardedProto.split(",")[0]?.trim().toLowerCase();
    if (firstProto === "https") {
      return true;
    }
    if (firstProto === "http") {
      return false;
    }
  }
  return request.nextUrl.protocol === "https:";
}

/**
 * Reads and verifies the current session cookie in Server Components and Route Handlers.
 */
export async function getAuthenticatedSession(): Promise<SessionTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  const config = getEnvConfig();
  return verifySessionToken(token, config.authSecret);
}

/**
 * Verifies session auth for API Route Handlers, returning either the payload or a 401 response.
 */
export async function requireApiAuth(): Promise<
  { session: SessionTokenPayload; error?: never } | { session?: never; error: NextResponse }
> {
  const session = await getAuthenticatedSession();
  if (!session) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { session };
}
