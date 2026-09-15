import Link from "next/link";
import { redirect } from "next/navigation";

import { EncounterCreateForm } from "@/components/encounters/encounter-create-form";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { getRequestAuthMeta, requireCurrentUser } from "@/lib/auth/current-user";
import { PatientServiceError } from "@/server/domain/patient-errors";
import { getPatientById } from "@/server/services/patient.service";

type PageProps = { params: Promise<{ id: string }> };

export default async function NewEncounterPage({ params }: PageProps) {
  const { id: patientId } = await params;
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect(`/login?next=/patients/${patientId}/encounters/new`);
  }

  if (!user.permissions.includes(PERMISSIONS.ENCOUNTER_CREATE)) {
    redirect(`/patients/${patientId}`);
  }

  let patient;
  try {
    const meta = await getRequestAuthMeta();
    patient = await getPatientById(user, patientId, meta);
  } catch (error) {
    if (error instanceof PatientServiceError) {
      redirect("/patients");
    }
    redirect("/patients");
  }

  return (
    <AppShell user={user} current="patients" width="narrow">
      <div>
        <Link
          href={`/patients/${patientId}`}
          className="text-sm text-brand hover:underline"
        >
          ← {patient.surname}, {patient.firstName}
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">New encounter</h1>
        <p className="mt-1 text-sm text-foreground/70">
          Record a clinical visit for this patient.
        </p>
      </div>
      <EncounterCreateForm
        patientId={patientId}
        defaultFacilityId={patient.registeredFacility.id}
      />
    </AppShell>
  );
}
