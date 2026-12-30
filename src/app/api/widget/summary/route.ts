import { NextResponse, type NextRequest } from "next/server";
import { constantTimeEqual } from "@/lib/auth";
import { getSettings, getWidgetSummary } from "@/lib/sessions-repo";

export const dynamic = "force-dynamic";

function extractBearerToken(request: NextRequest): string | null {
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
 * Returns compact pregnancy and recent kick summary for token-authenticated iOS widgets.
 */
export async function GET(request: NextRequest) {
  const currentSettings = getSettings();
  const expectedToken = currentSettings.widgetToken;

  if (!expectedToken) {
    return NextResponse.json(
      { error: "Widget access is not enabled" },
      { status: 401 }
    );
  }

  const providedToken = extractBearerToken(request);
  if (!providedToken || !constantTimeEqual(providedToken, expectedToken)) {
    return NextResponse.json({ error: "Invalid widget token" }, { status: 401 });
  }

  const dateParam = request.nextUrl.searchParams.get("date") ?? undefined;
  const tzParam = request.nextUrl.searchParams.get("tzOffsetMinutes");
  const tzOffsetMinutes = tzParam ? Number.parseInt(tzParam, 10) : undefined;

  const summary = getWidgetSummary({
    referenceDate: dateParam,
    tzOffsetMinutes: Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : undefined,
  });

  return NextResponse.json(summary, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
