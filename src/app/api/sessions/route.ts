import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/server-auth";
import {
  createSession,
  listSessions,
  type CreateSessionInput,
} from "@/lib/sessions-repo";

export const dynamic = "force-dynamic";

/**
 * Lists stored kick sessions ordered from newest to oldest.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  const limitParam = request.nextUrl.searchParams.get("limit");
  const limit = limitParam ? Number.parseInt(limitParam, 10) : undefined;
  const sessions = listSessions(Number.isFinite(limit) ? limit : undefined);

  return NextResponse.json({ sessions });
}

/**
 * Persists a finished Count-to-10 session and its individual kick timestamps.
 */
export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  let body: CreateSessionInput;
  try {
    body = (await request.json()) as CreateSessionInput;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const session = createSession(body);
    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save session" },
      { status: 400 }
    );
  }
}
