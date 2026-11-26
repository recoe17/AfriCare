import { Suspense } from "react";
import { redirect } from "next/navigation";

import { PatientList } from "@/components/patients/patient-list";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { requireCurrentUser } from "@/lib/auth/current-user";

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
          Click a green name, then Run risk assessment. Ordinary records cannot be scored because required research
          fields are missing.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-foreground/60">Loading patients…</p>}>
        <PatientList canCreate={user.permissions.includes(PERMISSIONS.PATIENT_CREATE)} />
      </Suspense>
    </AppShell>
  );
}
