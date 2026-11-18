import { redirect } from "next/navigation";

import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AppShell } from "@/components/shared/app-shell";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { uniqueDistricts } from "@/lib/dashboard/scope";
import { canReadResearch } from "@/lib/research/access";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import { listScopedFacilities } from "@/server/repositories/dashboard.repository";
import { getDashboardReport } from "@/server/services/dashboard.service";

export default async function DashboardPage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/dashboard");
  }

  let report;
  let assigned;
  try {
    assigned = await listScopedFacilities(authorizedFacilityIds(user));
    report = await getDashboardReport(user, {});
  } catch {
    redirect("/login?next=/dashboard");
  }

  return (
    <AppShell user={user} current="dashboard">
      <DashboardHome
        initial={report}
        facilities={assigned.map((facility) => ({
          id: facility.id,
          name: facility.name,
          districtId: facility.districtId,
        }))}
        districts={uniqueDistricts(assigned)}
        canOpenResearch={canReadResearch(user.permissions)}
      />
    </AppShell>
  );
}
