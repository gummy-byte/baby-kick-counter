import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/lib/server-auth";
import { getSettings } from "@/lib/sessions-repo";
import { ThemeSync, type ThemePreference } from "@/components/ThemeSync";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { SettingsView } from "@/components/SettingsView";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect("/login");
  }

  const settings = getSettings();

  return (
    <div className="flex min-h-dvh flex-col">
      <ThemeSync preference={settings.themePreference as ThemePreference} />
      <AppHeader
        dueDate={settings.dueDate}
        babyName={settings.babyName}
        subtitle="Settings & Due Date"
      />
      <main className="flex flex-1 flex-col">
        <SettingsView
          initialDueDate={settings.dueDate}
          initialBabyName={settings.babyName}
          initialTheme={settings.themePreference as ThemePreference}
          initialHaptics={settings.hapticsEnabled}
          initialTargetKicks={settings.targetKicks}
          initialWidgetToken={settings.widgetToken}
        />
      </main>
      <BottomNav />
    </div>
  );
}
