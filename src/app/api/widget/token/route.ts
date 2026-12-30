import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/server-auth";
import { clearWidgetToken, rotateWidgetToken } from "@/lib/sessions-repo";

export const dynamic = "force-dynamic";

/**
 * Generates or rotates the read-only iOS widget bearer token.
 */
export async function POST() {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  const updated = rotateWidgetToken();
  return NextResponse.json({
    widgetToken: updated.widgetToken,
  });
}

/**
 * Disables iOS widget access by clearing the stored bearer token.
 */
export async function DELETE() {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  clearWidgetToken();
  return NextResponse.json({ ok: true, widgetToken: null });
}
