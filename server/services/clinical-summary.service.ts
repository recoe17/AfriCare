import { PERMISSIONS } from "@/lib/auth/constants";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { userHasPermission } from "@/server/services/auth.service";
import { listPatientAllergies } from "@/server/services/allergy.service";
import type { AuthzMeta } from "@/server/services/authorization.service";
import { listPatientDiagnoses } from "@/server/services/diagnosis.service";
import { listPatientEncounters } from "@/server/services/encounter.service";
import { listPatientLaboratoryResults } from "@/server/services/laboratory-result.service";
import { listPatientMedications } from "@/server/services/medication.service";
import { getPatientById } from "@/server/services/patient.service";
import { listPatientVitals } from "@/server/services/vital-sign.service";

const SUMMARY_LIMIT = 5;
const TIMELINE_LIMIT = 30;

export type ClinicalTimelineEvent = {
  id: string;
  kind: "encounter" | "vital" | "diagnosis" | "medication" | "laboratory_result" | "allergy";
  occurredAt: string;
  title: string;
  summary: string;
  href: string | null;
  encounterId: string | null;
};

function formatVitalSummary(vital: {
  systolicBp: number | null;
  diastolicBp: number | null;
  heartRate: number | null;
  oxygenSaturation: number | null;
  temperatureC: number | null;
  bmi: number | null;
}): string {
  const parts: string[] = [];
  if (vital.systolicBp != null && vital.diastolicBp != null) {
    parts.push(`BP ${vital.systolicBp}/${vital.diastolicBp}`);
  }
  if (vital.heartRate != null) parts.push(`HR ${vital.heartRate}`);
  if (vital.oxygenSaturation != null) parts.push(`SpO₂ ${vital.oxygenSaturation}%`);
  if (vital.temperatureC != null) parts.push(`Temp ${vital.temperatureC}°C`);
  if (vital.bmi != null) parts.push(`BMI ${vital.bmi}`);
  return parts.length > 0 ? parts.join(" · ") : "Vital signs recorded";
}

/**
 * Permission-aware clinical summary. Aggregates existing module services;
 * omits sections the caller cannot read. Does not invent clinical interpretations.
 */
export async function getPatientClinicalSummary(
  user: AuthenticatedUser,
  patientId: string,
  meta: AuthzMeta = {},
) {
  // PATIENT_READ + facility scope enforced inside getPatientById.
  const patient = await getPatientById(user, patientId, meta);

  const [
    encounters,
    vitals,
    diagnoses,
    medications,
    allergies,
    laboratoryResults,
  ] = await Promise.all([
    userHasPermission(user, PERMISSIONS.ENCOUNTER_READ)
      ? listPatientEncounters(
          user,
          patientId,
          { page: 1, pageSize: SUMMARY_LIMIT },
          meta,
        )
      : null,
    userHasPermission(user, PERMISSIONS.VITAL_READ)
      ? listPatientVitals(user, patientId, { page: 1, pageSize: SUMMARY_LIMIT }, meta)
      : null,
    userHasPermission(user, PERMISSIONS.DIAGNOSIS_READ)
      ? listPatientDiagnoses(
          user,
          patientId,
          { page: 1, pageSize: SUMMARY_LIMIT },
          meta,
        )
      : null,
    userHasPermission(user, PERMISSIONS.MEDICATION_READ)
      ? listPatientMedications(
          user,
          patientId,
          { page: 1, pageSize: SUMMARY_LIMIT },
          meta,
        )
      : null,
    userHasPermission(user, PERMISSIONS.ALLERGY_READ)
      ? listPatientAllergies(
          user,
          patientId,
          { page: 1, pageSize: 20, status: "ACTIVE" },
          meta,
        )
      : null,
    userHasPermission(user, PERMISSIONS.LAB_RESULT_READ)
      ? listPatientLaboratoryResults(
          user,
          patientId,
          { page: 1, pageSize: SUMMARY_LIMIT },
          meta,
        )
      : null,
  ]);

  const timeline: ClinicalTimelineEvent[] = [];

  for (const item of encounters?.items ?? []) {
    timeline.push({
      id: `encounter:${item.id}`,
      kind: "encounter",
      occurredAt: item.encounterAt,
      title: "Encounter",
      summary: `${item.encounterType.replaceAll("_", " ")} · ${item.status.replaceAll("_", " ")}${
        item.chiefComplaint ? ` · ${item.chiefComplaint}` : ""
      }`,
      href: `/encounters/${item.id}`,
      encounterId: item.id,
    });
  }

  for (const item of vitals?.items ?? []) {
    timeline.push({
      id: `vital:${item.id}`,
      kind: "vital",
      occurredAt: item.recordedAt,
      title: "Vital signs",
      summary: formatVitalSummary(item),
      href: item.encounterId ? `/encounters/${item.encounterId}` : null,
      encounterId: item.encounterId,
    });
  }

  for (const item of diagnoses?.items ?? []) {
    timeline.push({
      id: `diagnosis:${item.id}`,
      kind: "diagnosis",
      occurredAt: `${item.diagnosedAt}T00:00:00.000Z`,
      title: "Diagnosis",
      summary: `${item.diagnosisName} · ${item.diagnosisType.replaceAll("_", " ")}`,
      href: item.encounterId ? `/encounters/${item.encounterId}` : null,
      encounterId: item.encounterId,
    });
  }

  for (const item of medications?.items ?? []) {
    timeline.push({
      id: `medication:${item.id}`,
      kind: "medication",
      occurredAt: item.startDate
        ? `${item.startDate}T00:00:00.000Z`
        : item.createdAt,
      title: "Medication",
      summary: `${item.medicationName}${item.dosage ? ` · ${item.dosage}` : ""} · ${item.status}`,
      href: item.encounterId ? `/encounters/${item.encounterId}` : null,
      encounterId: item.encounterId,
    });
  }

  for (const item of laboratoryResults?.items ?? []) {
    const value =
      item.numericValue != null
        ? `${item.numericValue}${item.unit ? ` ${item.unit}` : ""}`
        : (item.textualValue ?? "Result recorded");
    timeline.push({
      id: `lab:${item.id}`,
      kind: "laboratory_result",
      occurredAt: item.resultedAt,
      title: "Laboratory result",
      summary: `${item.testName} · ${value}`,
      href: item.encounterId ? `/encounters/${item.encounterId}` : null,
      encounterId: item.encounterId,
    });
  }

  // Active allergies are patient-level; include in timeline with recordedAt.
  for (const item of allergies?.items ?? []) {
    timeline.push({
      id: `allergy:${item.id}`,
      kind: "allergy",
      occurredAt: item.recordedAt,
      title: "Allergy",
      summary: `${item.allergen}${item.reaction ? ` · ${item.reaction}` : ""} · ${item.severity}`,
      href: `/patients/${patientId}#allergies`,
      encounterId: null,
    });
  }

  timeline.sort((a, b) => {
    const diff = Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  return {
    patient: {
      id: patient.id,
      firstName: patient.firstName,
      middleName: patient.middleName,
      surname: patient.surname,
      dateOfBirth: patient.dateOfBirth,
      sex: patient.sex,
      isActive: patient.isActive,
      registeredFacility: patient.registeredFacility,
    },
    activeAllergies: allergies?.items ?? null,
    recentEncounters: encounters?.items ?? null,
    recentVitals: vitals?.items ?? null,
    recentDiagnoses: diagnoses?.items ?? null,
    recentMedications: medications?.items ?? null,
    recentLaboratoryResults: laboratoryResults?.items ?? null,
    timeline: timeline.slice(0, TIMELINE_LIMIT),
    counts: {
      encounters: encounters?.total ?? null,
      vitals: vitals?.total ?? null,
      diagnoses: diagnoses?.total ?? null,
      medications: medications?.total ?? null,
      activeAllergies: allergies?.total ?? null,
      laboratoryResults: laboratoryResults?.total ?? null,
    },
  };
}
