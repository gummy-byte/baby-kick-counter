import { NextResponse, type NextRequest } from "next/server";
import {
  applyWidgetOperations,
  type WidgetActionOp,
  type WidgetActionOpType,
} from "@/lib/sessions-repo";
import { verifyWidgetTokenOrError } from "@/lib/widget-auth";

export const dynamic = "force-dynamic";

const VALID_OP_TYPES = new Set<WidgetActionOpType>(["tap", "undo", "finish", "discard"]);

interface WidgetActionBody {
  id?: unknown;
  action?: unknown;
  ts?: unknown;
  ops?: unknown;
  date?: unknown;
  tzOffsetMinutes?: unknown;
}

function parseWidgetOps(body: WidgetActionBody): WidgetActionOp[] | null {
  if (Array.isArray(body.ops)) {
    const parsed: WidgetActionOp[] = [];
    for (const rawOp of body.ops.slice(0, 50)) {
      if (typeof rawOp !== "object" || rawOp === null) {
        return null;
      }
      const record = rawOp as { id?: unknown; type?: unknown; ts?: unknown };
      if (
        typeof record.type !== "string" ||
        !VALID_OP_TYPES.has(record.type as WidgetActionOpType)
      ) {
        return null;
      }
      parsed.push({
        id: typeof record.id === "string" ? record.id : undefined,
        type: record.type as WidgetActionOpType,
        ts: typeof record.ts === "number" && Number.isFinite(record.ts) ? record.ts : undefined,
      });
    }
    return parsed.length > 0 ? parsed : null;
  }

  if (
    typeof body.action === "string" &&
    VALID_OP_TYPES.has(body.action as WidgetActionOpType)
  ) {
    return [
      {
        id: typeof body.id === "string" ? body.id : undefined,
        type: body.action as WidgetActionOpType,
        ts: typeof body.ts === "number" && Number.isFinite(body.ts) ? body.ts : undefined,
      },
    ];
  }

  return null;
}

/**
 * Executes one or more interactive iPhone widget actions (tap, undo, finish, discard)
 * and returns the updated widget summary payload.
 */
export async function POST(request: NextRequest) {
  const authError = verifyWidgetTokenOrError(request);
  if (authError) {
    return authError;
  }

  let body: WidgetActionBody;
  try {
    body = (await request.json()) as WidgetActionBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const ops = parseWidgetOps(body);
  if (!ops) {
    return NextResponse.json(
      { error: "Provide a valid action ('tap', 'undo', 'finish', 'discard') or ops array" },
      { status: 400 }
    );
  }

  const dateParam =
    typeof body.date === "string"
      ? body.date
      : (request.nextUrl.searchParams.get("date") ?? undefined);
  const rawTz =
    typeof body.tzOffsetMinutes === "number"
      ? body.tzOffsetMinutes
      : Number.parseInt(request.nextUrl.searchParams.get("tzOffsetMinutes") ?? "", 10);

  const result = applyWidgetOperations(ops, {
    referenceDate: dateParam,
    tzOffsetMinutes: Number.isFinite(rawTz) ? rawTz : undefined,
  });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
