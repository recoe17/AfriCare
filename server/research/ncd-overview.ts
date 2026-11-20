import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { prisma } from "@/lib/db/prisma";
import { canReadResearch } from "@/lib/research/access";
import {
  NCD_OVERVIEW_SNAPSHOT_FLAG,
  type DemoDiseaseId,
  type DemoOverviewPerson,
} from "@/lib/research/demo-prediction-overview";

function asDisease(value: string): DemoDiseaseId | null {
  if (value === "DIABETES" || value === "HYPERTENSION" || value === "CARDIOVASCULAR_DISEASE") return value;
  return null;
}

export async function loadClinicNcdOverview(user: AuthenticatedUser): Promise<DemoOverviewPerson[]> {
  if (!canReadResearch(user.permissions) || user.facilities.length === 0) return [];
  const facilityIds = user.facilities.map((facility) => facility.id);
  const predictions = await prisma.riskPrediction.findMany({
    where: {
      patient: { registeredFacilityId: { in: facilityIds } },
      featureSnapshot: { path: [NCD_OVERVIEW_SNAPSHOT_FLAG], equals: true },
    },
    include: {
      patient: {
        select: {
          id: true,
          firstName: true,
          surname: true,
          sex: true,
          identifiers: {
            where: { identifierType: "FACILITY_MRN", isPrimary: true },
            select: { identifierValue: true },
          },
        },
      },
    },
  });

  const byPatient = new Map<string, DemoOverviewPerson>();
  for (const row of predictions) {
    const disease = asDisease(row.disease);
    if (!disease) continue;
    const code = row.patient.identifiers[0]?.identifierValue ?? row.patientId;
    const current = byPatient.get(row.patientId) ?? {
      code,
      firstName: row.patient.firstName,
      surname: row.patient.surname,
      displayName: `${row.patient.firstName} ${row.patient.surname}`,
      sex: row.patient.sex === "MALE" ? "MALE" : "FEMALE",
      scores: {
        DIABETES: { modelId: "LR-DIABETES-001", probability: 0, predictedClass: 0 },
        HYPERTENSION: { modelId: "LR-HYPERTENSION-001", probability: 0, predictedClass: 0 },
        CARDIOVASCULAR_DISEASE: { modelId: "LR-CVD-001", probability: 0, predictedClass: 0 },
      },
    };
    const probability = row.probabilityScore ? Number(row.probabilityScore) : 0;
    current.scores[disease] = {
      modelId: row.modelName,
      probability,
      predictedClass: row.riskClassification === "HIGH" || probability >= 0.5 ? 1 : 0,
    };
    byPatient.set(row.patientId, current);
  }
  return [...byPatient.values()].sort((left, right) => left.surname.localeCompare(right.surname) || left.firstName.localeCompare(right.firstName));
}

