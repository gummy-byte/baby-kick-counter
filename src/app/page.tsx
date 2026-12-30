import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/lib/server-auth";
import { getActiveSession, getSettings, listSessions } from "@/lib/sessions-repo";
import { ThemeSync, type ThemePreference } from "@/components/ThemeSync";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { KickCounterView } from "@/components/KickCounterView";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect("/login");
  }

  const settings = getSettings();
  const recent = listSessions(1);
  const latestSession = recent[0] ?? null;
  const initialActiveSession = getActiveSession();

  return (
    <div className="flex min-h-dvh flex-col">
      <ThemeSync preference={settings.themePreference as ThemePreference} />
      <AppHeader
        dueDate={settings.dueDate}
        babyName={settings.babyName}
        subtitle="Count-to-10 Session"
      />
      <main className="flex flex-1 flex-col">
        <KickCounterView
          targetKicks={settings.targetKicks}
          hapticsEnabled={settings.hapticsEnabled}
          latestSession={latestSession}
          initialActiveSession={initialActiveSession}
        />
      </main>
      <BottomNav />
    </div>
  );
}
