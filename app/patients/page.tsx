import { Suspense } from "react";
import { redirect } from "next/navigation";

import { PatientList } from "@/components/patients/patient-list";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { DEMO_SCORABLE_MRN } from "@/lib/risk/demo-scorable-chart";

export default async function PatientsPage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/patients");
  }

  if (!user.permissions.includes(PERMISSIONS.PATIENT_READ)) {
    redirect("/dashboard");
  }

  return (
    <AppShell user={user} current="patients" width="content">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Records</h1>
        <p className="mt-2 text-foreground/75">
          Ten demonstration charts ({DEMO_SCORABLE_MRN} to DEMO-CHART-010) have every research field and can be scored.
          Ordinary clinic records do not have those fields, so a live score stops.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-foreground/60">Loading patients…</p>}>
        <PatientList canCreate={user.permissions.includes(PERMISSIONS.PATIENT_CREATE)} />
      </Suspense>
    </AppShell>
  );
}
