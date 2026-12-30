import { NextResponse, type NextRequest } from "next/server";
import { getWidgetSummary } from "@/lib/sessions-repo";
import { verifyWidgetTokenOrError } from "@/lib/widget-auth";

export const dynamic = "force-dynamic";

/**
 * Returns compact pregnancy, active counting state, and recent kick summary for token-authenticated iOS widgets.
 */
export async function GET(request: NextRequest) {
  const authError = verifyWidgetTokenOrError(request);
  if (authError) {
    return authError;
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
