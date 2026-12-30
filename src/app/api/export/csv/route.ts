import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/server-auth";
import { listSessions } from "@/lib/sessions-repo";
import { sessionsToCsv } from "@/lib/trends";
import { getLocalPlainDateString } from "@/lib/gestational";

export const dynamic = "force-dynamic";

/**
 * Downloads all recorded kick sessions as an OB-GYN friendly CSV file.
 */
export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  const sessions = listSessions();
  const csv = sessionsToCsv(sessions);
  const dateStamp = getLocalPlainDateString();

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="baby-kick-sessions-${dateStamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
