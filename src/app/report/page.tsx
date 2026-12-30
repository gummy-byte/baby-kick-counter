import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/lib/server-auth";
import { getSettings, listSessions } from "@/lib/sessions-repo";
import { getLocalPlainDateString } from "@/lib/gestational";
import { ThemeSync, type ThemePreference } from "@/components/ThemeSync";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { DoctorReportView } from "@/components/DoctorReportView";

export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect("/login");
  }

  const settings = getSettings();
  const sessions = listSessions();
  const generatedDate = getLocalPlainDateString();

  return (
    <div className="flex min-h-dvh flex-col">
      <ThemeSync preference={settings.themePreference as ThemePreference} />
      <AppHeader
        dueDate={settings.dueDate}
        babyName={settings.babyName}
        subtitle="OB-GYN Doctor Export"
      />
      <main className="flex flex-1 flex-col">
        <DoctorReportView
          sessions={sessions}
          dueDate={settings.dueDate}
          babyName={settings.babyName}
          generatedDate={generatedDate}
        />
      </main>
      <BottomNav />
    </div>
  );
}
