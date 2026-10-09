import { redirect } from "next/navigation";

import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AppShell } from "@/components/shared/app-shell";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { canReadResearch } from "@/lib/research/access";
import { getDashboardReport } from "@/server/services/dashboard.service";

export default async function DashboardPage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/dashboard");
  }

  let report;
  try {
    report = await getDashboardReport(user, {});
  } catch {
    redirect("/login?next=/dashboard");
  }

  return (
    <AppShell user={user} current="dashboard">
      <DashboardHome
        initial={report}
        facilities={user.facilities.map((facility) => ({ id: facility.id, name: facility.name }))}
        canOpenResearch={canReadResearch(user.permissions)}
      />
    </AppShell>
  );
}
