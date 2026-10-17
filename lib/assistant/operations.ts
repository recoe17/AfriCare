import { PERMISSIONS } from "@/lib/auth/constants";

export const ASSISTANT_OPERATIONS = {
  patient_registrations: {
    title: "Patient registrations in the selected dates",
    permissions: [PERMISSIONS.PATIENT_READ],
    example: "How many patients were registered?",
  },
  patient_register_total: {
    title: "Patients on the clinic register",
    permissions: [PERMISSIONS.PATIENT_READ],
    example: "How many patients are on the register?",
  },
  encounters: {
    title: "Visits in the selected dates",
    permissions: [PERMISSIONS.ENCOUNTER_READ],
    example: "How many visits were recorded?",
  },
  visits_by_clinic: {
    title: "Visits compared by clinic",
    permissions: [PERMISSIONS.ENCOUNTER_READ],
    example: "Compare visits by clinic",
  },
  diagnoses: {
    title: "Diagnoses in the selected dates",
    permissions: [PERMISSIONS.DIAGNOSIS_READ],
    example: "How many diagnoses were recorded?",
  },
  vitals: {
    title: "Vital-sign rows in the selected dates",
    permissions: [PERMISSIONS.VITAL_READ],
    example: "How many vital signs were recorded?",
  },
  laboratory_results: {
    title: "Laboratory results in the selected dates",
    permissions: [PERMISSIONS.LAB_RESULT_READ],
    example: "How many laboratory results were recorded?",
  },
  medications: {
    title: "Medicines in the selected dates",
    permissions: [PERMISSIONS.MEDICATION_READ],
    example: "How many medicines were recorded?",
  },
  visits_without_vitals: {
    title: "Visits without vital signs",
    permissions: [PERMISSIONS.ENCOUNTER_READ, PERMISSIONS.VITAL_READ],
    example: "How many visits are missing vital signs?",
  },
  visits_without_diagnosis: {
    title: "Visits without a diagnosis",
    permissions: [PERMISSIONS.ENCOUNTER_READ, PERMISSIONS.DIAGNOSIS_READ],
    example: "How many visits have no diagnosis?",
  },
  visits_missing_complaint: {
    title: "Visits without a reason",
    permissions: [PERMISSIONS.ENCOUNTER_READ],
    example: "How many visits are missing a reason for the visit?",
  },
  vitals_missing_bp: {
    title: "Vital signs missing blood pressure",
    permissions: [PERMISSIONS.VITAL_READ],
    example: "How many vital signs are missing blood pressure?",
  },
  diagnoses_missing_code: {
    title: "Diagnoses without a code",
    permissions: [PERMISSIONS.DIAGNOSIS_READ],
    example: "How many diagnoses have no code?",
  },
  medications_missing_dosage: {
    title: "Medicines without a dosage",
    permissions: [PERMISSIONS.MEDICATION_READ],
    example: "How many medicines are missing a dosage?",
  },
  duplicate_identifiers: {
    title: "Repeated patient identifiers",
    permissions: [PERMISSIONS.PATIENT_READ],
    example: "Are there duplicate patient identifiers?",
  },
  surveillance_cases: {
    title: "Surveillance cases",
    permissions: [PERMISSIONS.SURVEILLANCE_READ],
    example: "How many cholera cases were recorded?",
  },
  surveillance_alerts: {
    title: "Surveillance alerts",
    permissions: [PERMISSIONS.SURVEILLANCE_READ],
    example: "How many surveillance alerts are active?",
  },
} as const;

export type AssistantOperationId = keyof typeof ASSISTANT_OPERATIONS;

export function assistantExamplesFor(permissions: readonly string[]) {
  return Object.entries(ASSISTANT_OPERATIONS)
    .filter(([, operation]) => operation.permissions.every((permission) => permissions.includes(permission)))
    .map(([id, operation]) => ({ id, title: operation.title, example: operation.example }));
}
