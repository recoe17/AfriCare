import Link from "next/link";
import { redirect } from "next/navigation";

import { EncounterDetailView } from "@/components/encounters/encounter-detail";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { getRequestAuthMeta, requireCurrentUser } from "@/lib/auth/current-user";
import { EncounterServiceError } from "@/server/domain/encounter-errors";
import { getEncounterById } from "@/server/services/encounter.service";

type PageProps = { params: Promise<{ id: string }> };

export default async function EncounterDetailPage({ params }: PageProps) {
  const { id } = await params;
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect(`/login?next=/encounters/${id}`);
  }

  if (!user.permissions.includes(PERMISSIONS.ENCOUNTER_READ)) {
    redirect("/dashboard");
  }

  let encounter;
  try {
    const meta = await getRequestAuthMeta();
    encounter = await getEncounterById(user, id, meta);
  } catch (error) {
    if (error instanceof EncounterServiceError && error.status === 404) {
      redirect("/patients");
    }
    redirect("/patients");
  }

  return (
    <AppShell user={user} current="patients" width="narrow">
      <div>
        <Link
          href={`/patients/${encounter.patient.id}`}
          className="text-sm text-brand hover:underline"
        >
          ← Patient profile
        </Link>
      </div>
      <EncounterDetailView
        initialEncounter={encounter}
        canUpdate={user.permissions.includes(PERMISSIONS.ENCOUNTER_UPDATE)}
        canReadVitals={user.permissions.includes(PERMISSIONS.VITAL_READ)}
        canCreateVitals={user.permissions.includes(PERMISSIONS.VITAL_CREATE)}
        canReadDiagnoses={user.permissions.includes(PERMISSIONS.DIAGNOSIS_READ)}
        canCreateDiagnoses={user.permissions.includes(PERMISSIONS.DIAGNOSIS_CREATE)}
        canReadMedications={user.permissions.includes(PERMISSIONS.MEDICATION_READ)}
        canCreateMedications={user.permissions.includes(PERMISSIONS.MEDICATION_CREATE)}
        canReadLabs={user.permissions.includes(PERMISSIONS.LAB_RESULT_READ)}
        canCreateLabs={user.permissions.includes(PERMISSIONS.LAB_RESULT_CREATE)}
      />
    </AppShell>
  );
}
