import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/lib/server-auth";
import { getSettings, listSessions } from "@/lib/sessions-repo";
import { ThemeSync, type ThemePreference } from "@/components/ThemeSync";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { HistoryView } from "@/components/HistoryView";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect("/login");
  }

  const settings = getSettings();
  const sessions = listSessions();

  return (
    <div className="flex min-h-dvh flex-col">
      <ThemeSync preference={settings.themePreference as ThemePreference} />
      <AppHeader
        dueDate={settings.dueDate}
        babyName={settings.babyName}
        subtitle="History & Patterns"
      />
      <main className="flex flex-1 flex-col">
        <HistoryView initialSessions={sessions} />
      </main>
      <BottomNav />
    </div>
  );
}
