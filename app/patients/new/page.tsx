import Link from "next/link";
import { redirect } from "next/navigation";

import { PatientRegistrationForm } from "@/components/patients/patient-registration-form";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { requireCurrentUser } from "@/lib/auth/current-user";

export default async function NewPatientPage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/patients/new");
  }

  if (!user.permissions.includes(PERMISSIONS.PATIENT_CREATE)) {
    redirect("/patients");
  }

  return (
    <AppShell user={user} current="patients" width="narrow">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Register patient</h1>
          <p className="mt-2 text-foreground/75">
            Create a demographic record and facility medical record number.
          </p>
        </div>
        <Link href="/patients" className="text-sm text-brand hover:underline">
          Back to list
        </Link>
      </div>
      <div className="rounded-2xl border border-border bg-surface/90 p-6 shadow-sm">
        <PatientRegistrationForm />
      </div>
    </AppShell>
  );
}
