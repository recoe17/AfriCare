/**
 * Phase 1A schema invariants — documented for Capstone traceability.
 * Enforcement belongs in transactional service-layer code (future phases).
 */

/** Child entities that carry denormalised patientId tied to Encounter. */
export const ENCOUNTER_CHILD_PATIENT_INVARIANT = [
  "VitalSign",
  "Diagnosis",
  "Medication",
  "LaboratoryResult",
] as const;

/** Child entities that carry denormalised patientId tied to RiskAssessment. */
export const RISK_ASSESSMENT_CHILD_PATIENT_INVARIANT = ["RiskPrediction"] as const;

/**
 * Application-level rule: never UPDATE RiskPrediction model/version/score/features.
 * New model versions create NEW rows.
 */
export const RISK_PREDICTION_IMMUTABLE = true as const;

/**
 * Encounter 1 ── 0..* RiskAssessment (no one-assessment-per-encounter restriction).
 */
export const ENCOUNTER_RISK_ASSESSMENT_CARDINALITY = "one-to-many" as const;

export function assertPatientMatchesParent(
  childPatientId: string,
  parentPatientId: string,
  context: string,
): void {
  if (childPatientId !== parentPatientId) {
    throw new Error(
      `Patient consistency violation (${context}): child.patientId must equal parent.patientId`,
    );
  }
}
