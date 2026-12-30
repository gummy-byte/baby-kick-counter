import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/server-auth";
import {
  getSettings,
  updateSettings,
  type UpdateSettingsInput,
} from "@/lib/sessions-repo";

export const dynamic = "force-dynamic";

/**
 * Retrieves current household settings including EDD and UI preferences.
 */
export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  const current = getSettings();
  return NextResponse.json({ settings: current });
}

/**
 * Updates Estimated Due Date (EDD) and counter preferences.
 */
export async function PUT(request: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.error) {
    return auth.error;
  }

  let body: UpdateSettingsInput;
  try {
    body = (await request.json()) as UpdateSettingsInput;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const updated = updateSettings(body);
    return NextResponse.json({ settings: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid settings" },
      { status: 400 }
    );
  }
}
