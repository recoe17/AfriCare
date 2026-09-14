import Link from "next/link";
import { redirect } from "next/navigation";

import { PatientProfile } from "@/components/patients/patient-profile";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { getRequestAuthMeta, requireCurrentUser } from "@/lib/auth/current-user";
import { getPatientById } from "@/server/services/patient.service";
import { PatientServiceError } from "@/server/domain/patient-errors";

type PageProps = { params: Promise<{ id: string }> };

export default async function PatientDetailPage({ params }: PageProps) {
  const { id } = await params;
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect(`/login?next=/patients/${id}`);
  }

  if (!user.permissions.includes(PERMISSIONS.PATIENT_READ)) {
    redirect("/dashboard");
  }

  let patient;
  try {
    const meta = await getRequestAuthMeta();
    patient = await getPatientById(user, id, meta);
  } catch (error) {
    if (error instanceof PatientServiceError && error.status === 404) {
      redirect("/patients");
    }
    redirect("/patients");
  }

  return (
    <AppShell user={user} current="patients" width="narrow">
      <div>
        <Link href="/patients" className="text-sm text-brand hover:underline">
          ← Patients
        </Link>
      </div>
      <PatientProfile
        initialPatient={patient}
        canUpdate={user.permissions.includes(PERMISSIONS.PATIENT_UPDATE)}
        canReadEncounters={user.permissions.includes(PERMISSIONS.ENCOUNTER_READ)}
        canCreateEncounters={user.permissions.includes(PERMISSIONS.ENCOUNTER_CREATE)}
        canReadVitals={user.permissions.includes(PERMISSIONS.VITAL_READ)}
        canReadDiagnoses={user.permissions.includes(PERMISSIONS.DIAGNOSIS_READ)}
        canReadMedications={user.permissions.includes(PERMISSIONS.MEDICATION_READ)}
        canReadAllergies={user.permissions.includes(PERMISSIONS.ALLERGY_READ)}
        canCreateAllergies={user.permissions.includes(PERMISSIONS.ALLERGY_CREATE)}
        canUpdateAllergies={user.permissions.includes(PERMISSIONS.ALLERGY_UPDATE)}
        canReadLabs={user.permissions.includes(PERMISSIONS.LAB_RESULT_READ)}
        canReadRisk={user.permissions.includes(PERMISSIONS.RISK_ASSESSMENT_READ)}
        canCreateRisk={user.permissions.includes(PERMISSIONS.RISK_ASSESSMENT_CREATE)}
      />
    </AppShell>
  );
}
