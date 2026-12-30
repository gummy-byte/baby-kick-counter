import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";

/**
 * Health check endpoint verifying application boot and SQLite connectivity.
 */
export async function GET() {
  try {
    const db = getDb();
    db.get(sql`SELECT 1 AS ok`);
    return NextResponse.json({ ok: true, db: "connected" });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
