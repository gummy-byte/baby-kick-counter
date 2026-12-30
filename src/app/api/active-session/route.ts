import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedSession } from "@/lib/server-auth";
import {
  getActiveSession,
  listSessions,
  saveServerActiveSession,
} from "@/lib/sessions-repo";
import type { ActiveSessionState } from "@/lib/session-timer";

export const dynamic = "force-dynamic";

/**
 * Returns the server-synced active Count-to-10 session and the latest completed session.
 */
export async function GET() {
  const auth = await getAuthenticatedSession();
  if (!auth) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const active = getActiveSession();
  const latest = listSessions(1)[0] ?? null;

  return NextResponse.json(
    { activeSession: active, latestSession: latest },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * Updates or clears the server-synced active Count-to-10 session from the PWA.
 */
export async function PUT(request: NextRequest) {
  const auth = await getAuthenticatedSession();
  if (!auth) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: { activeSession?: ActiveSessionState | null };
  try {
    body = (await request.json()) as { activeSession?: ActiveSessionState | null };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const saved = saveServerActiveSession(body.activeSession ?? null);
  return NextResponse.json(
    { activeSession: saved },
    { headers: { "Cache-Control": "no-store" } }
  );
}
