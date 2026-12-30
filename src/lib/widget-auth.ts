import { NextResponse, type NextRequest } from "next/server";
import { constantTimeEqual } from "@/lib/auth";
import { getSettings } from "@/lib/sessions-repo";

/**
 * Extracts a widget bearer token from the Authorization header or query parameter.
 */
export function extractWidgetBearerToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  const queryToken = request.nextUrl.searchParams.get("token");
  return queryToken ? queryToken.trim() : null;
}

/**
 * Validates the incoming widget bearer token against the stored settings token.
 * Returns null when authorized, or a 401 NextResponse when rejected.
 */
export function verifyWidgetTokenOrError(request: NextRequest): NextResponse | null {
  const currentSettings = getSettings();
  const expectedToken = currentSettings.widgetToken;

  if (!expectedToken) {
    return NextResponse.json(
      { error: "Widget access is not enabled" },
      { status: 401 }
    );
  }

  const providedToken = extractWidgetBearerToken(request);
  if (!providedToken || !constantTimeEqual(providedToken, expectedToken)) {
    return NextResponse.json({ error: "Invalid widget token" }, { status: 401 });
  }

  return null;
}
