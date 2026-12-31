import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedSession } from "@/lib/server-auth";
import {
  applyWidgetOperations,
  getActiveSession,
  listSessions,
  saveServerActiveSession,
  type WidgetActionOp,
  type WidgetActionOpType,
} from "@/lib/sessions-repo";
import type { ActiveSessionState } from "@/lib/session-timer";

export const dynamic = "force-dynamic";

const VALID_PWA_OPS = new Set<WidgetActionOpType>([
  "tap",
  "undo",
  "pause",
  "resume",
  "discard",
]);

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
 * Applies an atomic counter operation (tap, undo, pause, resume, discard) from the PWA
 * so concurrent widget taps are never overwritten by stale browser snapshots.
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedSession();
  if (!auth) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: { action?: unknown; id?: unknown; ts?: unknown; ops?: unknown };
  try {
    body = (await request.json()) as {
      action?: unknown;
      id?: unknown;
      ts?: unknown;
      ops?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const ops: WidgetActionOp[] = [];
  if (Array.isArray(body.ops)) {
    for (const raw of body.ops.slice(0, 50)) {
      if (typeof raw !== "object" || raw === null) {
        return NextResponse.json({ error: "Invalid operation entry" }, { status: 400 });
      }
      const item = raw as { id?: unknown; type?: unknown; ts?: unknown };
      if (
        typeof item.type !== "string" ||
        !VALID_PWA_OPS.has(item.type as WidgetActionOpType)
      ) {
        return NextResponse.json({ error: "Unsupported operation type" }, { status: 400 });
      }
      ops.push({
        id: typeof item.id === "string" ? item.id : undefined,
        type: item.type as WidgetActionOpType,
        ts: typeof item.ts === "number" && Number.isFinite(item.ts) ? item.ts : undefined,
      });
    }
  } else if (
    typeof body.action === "string" &&
    VALID_PWA_OPS.has(body.action as WidgetActionOpType)
  ) {
    ops.push({
      id: typeof body.id === "string" ? body.id : undefined,
      type: body.action as WidgetActionOpType,
      ts: typeof body.ts === "number" && Number.isFinite(body.ts) ? body.ts : undefined,
    });
  }

  if (ops.length === 0) {
    return NextResponse.json({ error: "Provide a valid action or ops array" }, { status: 400 });
  }

  const result = applyWidgetOperations(ops, { autoComplete: false });
  const latest = listSessions(1)[0] ?? null;

  return NextResponse.json(
    { activeSession: result.summary.activeSession, latestSession: latest },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * Updates or clears the server-synced active Count-to-10 session from the PWA.
 * Protects against stale browser tabs overwriting a server session that already has more kicks.
 */
export async function PUT(request: NextRequest) {
  const auth = await getAuthenticatedSession();
  if (!auth) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: { activeSession?: ActiveSessionState | null; force?: boolean };
  try {
    body = (await request.json()) as {
      activeSession?: ActiveSessionState | null;
      force?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const incoming = body.activeSession ?? null;
  const existing = getActiveSession();

  // Never let a stale browser tab overwrite a server session with strictly more kicks unless forced.
  if (
    incoming &&
    existing &&
    !body.force &&
    existing.kicks.length > incoming.kicks.length
  ) {
    return NextResponse.json(
      { activeSession: existing },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const saved = saveServerActiveSession(incoming);
  return NextResponse.json(
    { activeSession: saved },
    { headers: { "Cache-Control": "no-store" } }
  );
}
