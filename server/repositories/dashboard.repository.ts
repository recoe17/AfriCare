import { monthKey } from "@/lib/dashboard/period";
import { prisma } from "@/lib/db/prisma";
import type { ScopedFacility } from "@/lib/dashboard/scope";

const RECENT_LIMIT = 8;

export async function listScopedFacilities(facilityIds: string[]): Promise<ScopedFacility[]> {
  if (facilityIds.length === 0) return [];
  const rows = await prisma.facility.findMany({
    where: { id: { in: facilityIds } },
    select: {
      id: true,
      code: true,
      name: true,
      districtId: true,
      district: { select: { code: true, name: true, provinceId: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    districtId: row.districtId,
    districtCode: row.district.code,
    districtName: row.district.name,
    provinceId: row.district.provinceId,
  }));
}

export async function countPatients(facilityIds: string[], createdAt?: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.patient.count({
    where: {
      deletedAt: null,
      registeredFacilityId: { in: facilityIds },
      ...(createdAt ? { createdAt } : {}),
    },
  });
}

export async function countEncounters(facilityIds: string[], encounterAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.encounter.count({
    where: { deletedAt: null, facilityId: { in: facilityIds }, encounterAt },
  });
}

export async function countVitals(facilityIds: string[], recordedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.vitalSign.count({
    where: { recordedAt, encounter: { deletedAt: null, facilityId: { in: facilityIds } } },
  });
}

export async function countDiagnoses(facilityIds: string[], diagnosedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.diagnosis.count({
    where: {
      deletedAt: null,
      diagnosedAt,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
  });
}

export async function countLaboratoryResults(facilityIds: string[], resultedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.laboratoryResult.count({
    where: {
      deletedAt: null,
      resultedAt,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
  });
}

const encounterScope = (facilityIds: string[], encounterAt: { gte: Date; lte: Date }) => ({
  deletedAt: null,
  facilityId: { in: facilityIds },
  encounterAt,
});

export async function countEncountersWithoutVitals(facilityIds: string[], encounterAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.encounter.count({
    where: { ...encounterScope(facilityIds, encounterAt), vitalSigns: { none: {} } },
  });
}

export async function countEncountersWithoutDiagnosis(facilityIds: string[], encounterAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.encounter.count({
    where: { ...encounterScope(facilityIds, encounterAt), diagnoses: { none: { deletedAt: null } } },
  });
}

export async function countEncountersMissingComplaint(facilityIds: string[], encounterAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.encounter.count({
    where: { ...encounterScope(facilityIds, encounterAt), OR: [{ chiefComplaint: null }, { chiefComplaint: "" }] },
  });
}

export async function countVitalsMissingBloodPressure(facilityIds: string[], recordedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.vitalSign.count({
    where: {
      recordedAt,
      OR: [{ systolicBp: null }, { diastolicBp: null }],
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
  });
}

export async function countDiagnosesMissingCode(facilityIds: string[], diagnosedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.diagnosis.count({
    where: {
      deletedAt: null,
      diagnosedAt,
      diagnosisCode: null,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
  });
}

export async function countMedications(facilityIds: string[], createdAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.medication.count({
    where: {
      deletedAt: null,
      createdAt,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
  });
}

export async function countMedicationsMissingDosage(facilityIds: string[], createdAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.medication.count({
    where: {
      deletedAt: null,
      createdAt,
      OR: [{ dosage: null }, { dosage: "" }],
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
  });
}

export async function countDuplicateIdentifierGroups(facilityIds: string[]) {
  if (facilityIds.length === 0) return 0;
  const groups = await prisma.patientIdentifier.groupBy({
    by: ["identifierType", "identifierValue"],
    where: { patient: { deletedAt: null, registeredFacilityId: { in: facilityIds } } },
    _count: { _all: true },
  });
  return groups.filter((group) => group._count._all > 1).length;
}

export async function encountersByFacility(facilityIds: string[], encounterAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  return prisma.encounter.groupBy({
    by: ["facilityId"],
    where: { deletedAt: null, facilityId: { in: facilityIds }, encounterAt },
    _count: { _all: true },
  });
}

export async function recentEncounters(facilityIds: string[], encounterAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  return prisma.encounter.findMany({
    where: { deletedAt: null, facilityId: { in: facilityIds }, encounterAt },
    orderBy: { encounterAt: "desc" },
    take: RECENT_LIMIT,
    select: {
      id: true,
      encounterType: true,
      status: true,
      encounterAt: true,
      facility: { select: { id: true, code: true, name: true } },
    },
  });
}

export async function countRiskAssessments(facilityIds: string[], assessedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return 0;
  return prisma.riskAssessment.count({
    where: {
      assessedAt,
      patient: { deletedAt: null, registeredFacilityId: { in: facilityIds } },
    },
  });
}

export async function riskAssessmentsByDisease(facilityIds: string[], assessedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  return prisma.riskAssessmentDisease.groupBy({
    by: ["disease"],
    where: {
      riskAssessment: {
        assessedAt,
        patient: { deletedAt: null, registeredFacilityId: { in: facilityIds } },
      },
    },
    _count: { _all: true },
  });
}

export async function riskPredictionsByClass(facilityIds: string[], predictedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  return prisma.riskPrediction.groupBy({
    by: ["disease", "modelName", "riskClassification"],
    where: {
      predictedAt,
      patient: { deletedAt: null, registeredFacilityId: { in: facilityIds } },
    },
    _count: { _all: true },
  });
}

export async function recentRiskAssessments(facilityIds: string[], assessedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  return prisma.riskAssessment.findMany({
    where: {
      assessedAt,
      patient: { deletedAt: null, registeredFacilityId: { in: facilityIds } },
    },
    orderBy: { assessedAt: "desc" },
    take: RECENT_LIMIT,
    select: {
      id: true,
      status: true,
      assessedAt: true,
      diseases: { select: { disease: true } },
      predictions: { select: { modelName: true, disease: true, riskClassification: true } },
    },
  });
}

export async function surveillanceCaseGroups(
  facilityIds: string[],
  reportDate: { gte: Date; lte: Date },
  disease?: "CHOLERA" | "TYPHOID",
) {
  if (facilityIds.length === 0) return [];
  return prisma.surveillanceCase.groupBy({
    by: ["disease", "caseClassification", "districtId", "provinceId", "reportDate"],
    where: {
      deletedAt: null,
      facilityId: { in: facilityIds },
      reportDate,
      ...(disease ? { disease } : {}),
    },
    _count: { _all: true },
  });
}

export async function surveillanceAlertGroups(
  districtIds: string[],
  provinceIds: string[],
  detectedAt: { gte: Date; lte: Date },
  filters: { disease?: "CHOLERA" | "TYPHOID"; alertStatus?: "ACTIVE" | "ACKNOWLEDGED" | "RESOLVED" | "DISMISSED" },
) {
  if (districtIds.length === 0 && provinceIds.length === 0) return [];
  return prisma.surveillanceAlert.groupBy({
    by: ["disease", "status", "alertLevel", "geoLevel"],
    where: {
      detectedAt,
      OR: [{ districtId: { in: districtIds } }, { provinceId: { in: provinceIds } }],
      ...(filters.disease ? { disease: filters.disease } : {}),
      ...(filters.alertStatus ? { status: filters.alertStatus } : {}),
    },
    _count: { _all: true },
  });
}

export async function recentSurveillanceAlerts(
  districtIds: string[],
  provinceIds: string[],
  detectedAt: { gte: Date; lte: Date },
  filters: { disease?: "CHOLERA" | "TYPHOID"; alertStatus?: "ACTIVE" | "ACKNOWLEDGED" | "RESOLVED" | "DISMISSED" },
) {
  if (districtIds.length === 0 && provinceIds.length === 0) return [];
  return prisma.surveillanceAlert.findMany({
    where: {
      detectedAt,
      OR: [{ districtId: { in: districtIds } }, { provinceId: { in: provinceIds } }],
      ...(filters.disease ? { disease: filters.disease } : {}),
      ...(filters.alertStatus ? { status: filters.alertStatus } : {}),
    },
    orderBy: { detectedAt: "desc" },
    take: RECENT_LIMIT,
    select: {
      id: true,
      disease: true,
      geoLevel: true,
      status: true,
      alertLevel: true,
      observedCaseCount: true,
      thresholdValue: true,
      detectedAt: true,
      district: { select: { code: true, name: true } },
      province: { select: { code: true, name: true } },
    },
  });
}

export function bucketCaseMonths(
  rows: Array<{ disease: string; caseClassification: string; reportDate: Date; _count: { _all: number } }>,
) {
  const buckets = new Map<string, { month: string; disease: string; eligibleCount: number }>();
  for (const row of rows) {
    if (row.caseClassification === "DISCARDED") continue;
    const month = monthKey(row.reportDate);
    const key = `${month}:${row.disease}`;
    const current = buckets.get(key) ?? { month, disease: row.disease, eligibleCount: 0 };
    current.eligibleCount += row._count._all;
    buckets.set(key, current);
  }
  return [...buckets.values()].sort((a, b) => a.month.localeCompare(b.month) || a.disease.localeCompare(b.disease));
}

export async function listPatientCreatedAt(facilityIds: string[], createdAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  const rows = await prisma.patient.findMany({
    where: { deletedAt: null, registeredFacilityId: { in: facilityIds }, createdAt },
    select: { createdAt: true },
  });
  return rows.map((row) => row.createdAt);
}

export async function listEncounterTimes(facilityIds: string[], encounterAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  const rows = await prisma.encounter.findMany({
    where: encounterScope(facilityIds, encounterAt),
    select: { encounterAt: true },
  });
  return rows.map((row) => row.encounterAt);
}

export async function listLaboratoryTimes(facilityIds: string[], resultedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  const rows = await prisma.laboratoryResult.findMany({
    where: {
      deletedAt: null,
      resultedAt,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
    select: { resultedAt: true },
  });
  return rows.map((row) => row.resultedAt);
}

export async function listMedicationTimes(facilityIds: string[], createdAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  const rows = await prisma.medication.findMany({
    where: {
      deletedAt: null,
      createdAt,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
    select: { createdAt: true },
  });
  return rows.map((row) => row.createdAt);
}

export async function listDiagnosisTimes(facilityIds: string[], diagnosedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  const rows = await prisma.diagnosis.findMany({
    where: {
      deletedAt: null,
      diagnosedAt,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
    select: { diagnosedAt: true },
  });
  return rows.map((row) => row.diagnosedAt);
}

export async function diagnosisNameCounts(facilityIds: string[], diagnosedAt: { gte: Date; lte: Date }) {
  if (facilityIds.length === 0) return [];
  const rows = await prisma.diagnosis.groupBy({
    by: ["diagnosisName"],
    where: {
      deletedAt: null,
      diagnosedAt,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
    _count: { _all: true },
  });
  return rows
    .map((row) => ({ name: row.diagnosisName, count: row._count._all }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));
}

const reviewPatient = {
  id: true,
  firstName: true,
  surname: true,
} as const;

const reviewEncounter = {
  id: true,
  encounterAt: true,
  facility: { select: { name: true } },
  patient: { select: reviewPatient },
} as const;

export async function listEncountersWithoutVitals(
  facilityIds: string[],
  encounterAt: { gte: Date; lte: Date },
  skip: number,
  take: number,
) {
  if (facilityIds.length === 0) return [];
  return prisma.encounter.findMany({
    where: { ...encounterScope(facilityIds, encounterAt), vitalSigns: { none: {} } },
    orderBy: [{ encounterAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: reviewEncounter,
  });
}

export async function listEncountersWithoutDiagnosis(
  facilityIds: string[],
  encounterAt: { gte: Date; lte: Date },
  skip: number,
  take: number,
) {
  if (facilityIds.length === 0) return [];
  return prisma.encounter.findMany({
    where: { ...encounterScope(facilityIds, encounterAt), diagnoses: { none: { deletedAt: null } } },
    orderBy: [{ encounterAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: reviewEncounter,
  });
}

export async function listEncountersMissingComplaint(
  facilityIds: string[],
  encounterAt: { gte: Date; lte: Date },
  skip: number,
  take: number,
) {
  if (facilityIds.length === 0) return [];
  return prisma.encounter.findMany({
    where: { ...encounterScope(facilityIds, encounterAt), OR: [{ chiefComplaint: null }, { chiefComplaint: "" }] },
    orderBy: [{ encounterAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: reviewEncounter,
  });
}

export async function listVitalsMissingBloodPressure(
  facilityIds: string[],
  recordedAt: { gte: Date; lte: Date },
  skip: number,
  take: number,
) {
  if (facilityIds.length === 0) return [];
  return prisma.vitalSign.findMany({
    where: {
      recordedAt,
      OR: [{ systolicBp: null }, { diastolicBp: null }],
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
    orderBy: [{ recordedAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: {
      id: true,
      recordedAt: true,
      encounterId: true,
      encounter: { select: { facility: { select: { name: true } } } },
      patient: { select: reviewPatient },
    },
  });
}

export async function listDiagnosesMissingCode(
  facilityIds: string[],
  diagnosedAt: { gte: Date; lte: Date },
  skip: number,
  take: number,
) {
  if (facilityIds.length === 0) return [];
  return prisma.diagnosis.findMany({
    where: {
      deletedAt: null,
      diagnosedAt,
      diagnosisCode: null,
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
    orderBy: [{ diagnosedAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: {
      id: true,
      diagnosedAt: true,
      encounterId: true,
      encounter: { select: { facility: { select: { name: true } } } },
      patient: { select: reviewPatient },
    },
  });
}

export async function listMedicationsMissingDosage(
  facilityIds: string[],
  createdAt: { gte: Date; lte: Date },
  skip: number,
  take: number,
) {
  if (facilityIds.length === 0) return [];
  return prisma.medication.findMany({
    where: {
      deletedAt: null,
      createdAt,
      OR: [{ dosage: null }, { dosage: "" }],
      encounter: { deletedAt: null, facilityId: { in: facilityIds } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip,
    take,
    select: {
      id: true,
      createdAt: true,
      medicationName: true,
      encounterId: true,
      encounter: { select: { facility: { select: { name: true } } } },
      patient: { select: reviewPatient },
    },
  });
}

export async function listDuplicateIdentifierRows(facilityIds: string[]) {
  if (facilityIds.length === 0) return [];
  const groups = await prisma.patientIdentifier.groupBy({
    by: ["identifierType", "identifierValue"],
    where: { patient: { deletedAt: null, registeredFacilityId: { in: facilityIds } } },
    _count: { _all: true },
  });
  const duplicated = groups.filter((group) => group._count._all > 1);
  if (duplicated.length === 0) return [];
  return prisma.patientIdentifier.findMany({
    where: {
      OR: duplicated.map((group) => ({
        identifierType: group.identifierType,
        identifierValue: group.identifierValue,
      })),
      patient: { deletedAt: null, registeredFacilityId: { in: facilityIds } },
    },
    select: {
      identifierType: true,
      identifierValue: true,
      patient: {
        select: {
          ...reviewPatient,
          registeredFacility: { select: { name: true } },
        },
      },
    },
  });
}

export async function findScopedEncounterReview(facilityIds: string[], id: string) {
  if (facilityIds.length === 0) return null;
  return prisma.encounter.findFirst({
    where: { id, facilityId: { in: facilityIds } },
    select: {
      id: true,
      deletedAt: true,
      chiefComplaint: true,
      encounterAt: true,
      facility: { select: { name: true } },
      patient: { select: reviewPatient },
      vitalSigns: { select: { id: true }, take: 1 },
      diagnoses: { where: { deletedAt: null }, select: { id: true }, take: 1 },
    },
  });
}

export async function findScopedVitalReview(facilityIds: string[], id: string) {
  if (facilityIds.length === 0) return null;
  return prisma.vitalSign.findFirst({
    where: { id, encounter: { facilityId: { in: facilityIds } } },
    select: {
      id: true,
      recordedAt: true,
      systolicBp: true,
      diastolicBp: true,
      encounterId: true,
      encounter: { select: { deletedAt: true, facility: { select: { name: true } } } },
      patient: { select: reviewPatient },
    },
  });
}

export async function findScopedDiagnosisReview(facilityIds: string[], id: string) {
  if (facilityIds.length === 0) return null;
  return prisma.diagnosis.findFirst({
    where: { id, encounter: { facilityId: { in: facilityIds } } },
    select: {
      id: true,
      deletedAt: true,
      diagnosisCode: true,
      diagnosedAt: true,
      encounterId: true,
      encounter: { select: { deletedAt: true, facility: { select: { name: true } } } },
      patient: { select: reviewPatient },
    },
  });
}

export async function findScopedMedicationReview(facilityIds: string[], id: string) {
  if (facilityIds.length === 0) return null;
  return prisma.medication.findFirst({
    where: { id, encounter: { facilityId: { in: facilityIds } } },
    select: {
      id: true,
      deletedAt: true,
      dosage: true,
      medicationName: true,
      createdAt: true,
      encounterId: true,
      encounter: { select: { deletedAt: true, facility: { select: { name: true } } } },
      patient: { select: reviewPatient },
    },
  });
}
