import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/server-auth";
import {
  deleteSessionById,
  getSessionWithEvents,
  updateSessionDetails,
} from "@/lib/sessions-repo";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Fetches a single session and its individual kick events.
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  const { id } = await context.params;
  const session = getSessionWithEvents(id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  return NextResponse.json({ session });
}

/**
 * Updates tags or notes on an existing kick session.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  const { id } = await context.params;
  let body: { tags?: unknown; notes?: unknown };
  try {
    body = (await request.json()) as { tags?: unknown; notes?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const updated = updateSessionDetails(id, body);
  if (!updated) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  return NextResponse.json({ session: updated });
}

/**
 * Deletes a kick session and its associated kick events.
 */
export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  const { id } = await context.params;
  const deleted = deleteSessionById(id);
  if (!deleted) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
