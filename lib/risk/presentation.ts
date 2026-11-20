/**
 * Phase 4I clinician-facing presentation helpers.
 * Request building stays inside the Phase 4H contract.
 * Explainability is descriptive only — no SHAP, LIME, or feature importance.
 */

export const CLINICAL_DISCLAIMER =
  "These results are model-estimated risk classifications and are not a confirmed medical diagnosis or a substitute for clinical judgment.";

export const EXPLAINABILITY_LIMITATIONS = [
  "The result names the registered model, the estimated probability, and the classification returned by that model.",
  "AfriCare does not provide feature-importance charts or causal explanations.",
  "These research models are not clinically validated for practice in Zimbabwe.",
  "A model-estimated classification does not create a diagnosis, medication, order, or surveillance case.",
] as const;

export const CVD_CANDIDATE_NOTE =
  "Cardiovascular disease has no established default model. Logistic Regression (LR-CVD-001) and Decision Tree (DT-CVD-001) are both research candidates.";

export type RiskDiseaseId = "DIABETES" | "HYPERTENSION" | "CARDIOVASCULAR_DISEASE";

export type RiskModelChoice = {
  id: string;
  algorithm: string;
};

export const DISEASE_OPTIONS: Array<{
  id: RiskDiseaseId;
  label: string;
  defaultModel: RiskModelChoice | null;
}> = [
  {
    id: "DIABETES",
    label: "Diabetes",
    defaultModel: { id: "LR-DIABETES-001", algorithm: "Logistic Regression" },
  },
  {
    id: "HYPERTENSION",
    label: "Hypertension",
    defaultModel: { id: "LR-HYPERTENSION-001", algorithm: "Logistic Regression" },
  },
  {
    id: "CARDIOVASCULAR_DISEASE",
    label: "Cardiovascular Disease",
    defaultModel: null,
  },
];

export const CVD_MODEL_OPTIONS: RiskModelChoice[] = [
  { id: "LR-CVD-001", algorithm: "Logistic Regression" },
  { id: "DT-CVD-001", algorithm: "Decision Tree" },
];

const ALGORITHM_LABELS: Record<string, string> = {
  LOGISTIC_REGRESSION: "Logistic Regression",
  DECISION_TREE: "Decision Tree",
};

const CLASSIFICATION_LABELS: Record<string, string> = {
  LOW: "Low",
  MODERATE: "Moderate",
  HIGH: "High",
  UNKNOWN: "Unknown",
};

export const FORBIDDEN_CLIENT_FIELDS = [
  "features",
  "probability",
  "probabilityScore",
  "classification",
  "riskClassification",
  "threshold",
  "modelPath",
  "modelFile",
  "artifact_path",
] as const;

export type RiskAssessmentRequestBody = {
  patientId: string;
  encounterId?: string;
  diseases: RiskDiseaseId[];
  models?: { CARDIOVASCULAR_DISEASE: string[] };
  idempotencyKey: string;
};

export function diseaseLabel(disease: string) {
  return DISEASE_OPTIONS.find((item) => item.id === disease)?.label ?? disease.replaceAll("_", " ");
}

export function algorithmLabel(algorithm: string) {
  return ALGORITHM_LABELS[algorithm] ?? algorithm.replaceAll("_", " ");
}

export function classificationLabel(value: string) {
  return CLASSIFICATION_LABELS[value] ?? value;
}

export function formatProbabilityPercent(score: number | null | undefined) {
  if (score == null || Number.isNaN(score)) return "Not available";
  return `${(score * 100).toFixed(1)}%`;
}

export function validateDiseaseSelection(input: {
  diseases: RiskDiseaseId[];
  cvdModels: string[];
}): { ok: true } | { ok: false; message: string } {
  const unique = [...new Set(input.diseases)];
  if (unique.length !== input.diseases.length) {
    return { ok: false, message: "Select each disease only once." };
  }
  if (unique.length < 1 || unique.length > 3) {
    return { ok: false, message: "Select between 1 and 3 diseases." };
  }
  if (unique.includes("CARDIOVASCULAR_DISEASE")) {
    const allowed = new Set(CVD_MODEL_OPTIONS.map((model) => model.id));
    const chosen = [...new Set(input.cvdModels)];
    if (chosen.length < 1) {
      return {
        ok: false,
        message:
          "Cardiovascular disease has no default model. Choose Logistic Regression (LR-CVD-001), Decision Tree (DT-CVD-001), or both.",
      };
    }
    if (chosen.some((id) => !allowed.has(id))) {
      return { ok: false, message: "Choose only the registered cardiovascular candidate models." };
    }
  }
  return { ok: true };
}

/**
 * Builds the Phase 4H create body. Diabetes and hypertension omit model IDs
 * so the server applies LR-DIABETES-001 and LR-HYPERTENSION-001.
 * CVD model IDs are included only when that disease is selected.
 */
export function buildRiskAssessmentRequest(input: {
  patientId: string;
  encounterId?: string | null;
  diseases: RiskDiseaseId[];
  cvdModels: string[];
  idempotencyKey: string;
}): RiskAssessmentRequestBody {
  const diseases = [...new Set(input.diseases)];
  const body: RiskAssessmentRequestBody = {
    patientId: input.patientId,
    diseases,
    idempotencyKey: input.idempotencyKey,
  };
  if (input.encounterId) {
    body.encounterId = input.encounterId;
  }
  if (diseases.includes("CARDIOVASCULAR_DISEASE")) {
    body.models = {
      CARDIOVASCULAR_DISEASE: [...new Set(input.cvdModels)],
    };
  }
  return body;
}

export function historyRequest(patientId: string) {
  return {
    method: "GET" as const,
    path: `/api/v1/patients/${patientId}/risk-assessments?pageSize=20`,
  };
}

export function assessmentReadRequest(assessmentId: string) {
  return {
    method: "GET" as const,
    path: `/api/v1/risk-assessments/${assessmentId}`,
  };
}

export function clinicianFacingRiskError(input: {
  status: number;
  code?: string | undefined;
  message?: string | undefined;
  details?: { missingFeatures?: string[] | undefined; modelId?: string | undefined } | undefined;
}) {
  if (input.code === "RISK_MISSING_FEATURES" || input.status === 422) {
    const missing = input.details?.missingFeatures?.filter(Boolean) ?? [];
    const model = input.details?.modelId ? ` (${input.details.modelId})` : "";
    const list = missing.length > 0 ? ` Missing information: ${missing.join(", ")}.` : "";
    return `Required clinical information is missing${model}, so no prediction was generated and no assessment was saved.${list} If every required field is recorded, this person can be scored. Missing values are not filled in.`;
  }
  if (input.status === 401) {
    return "Your session has ended. Sign in again to request a risk assessment.";
  }
  if (input.status === 403 || input.code === "RISK_PERMISSION_DENIED") {
    return "You do not have permission to use risk assessment.";
  }
  if (input.status === 404) {
    return "That patient, encounter, or risk assessment could not be found.";
  }
  if (input.status === 409) {
    return "This risk assessment request conflicts with an existing record. Refresh the history and try again if you still need a new assessment.";
  }
  if (
    input.status === 503 ||
    input.code === "RISK_ML_SERVICE_UNAVAILABLE" ||
    input.code === "RISK_MODEL_UNAVAILABLE"
  ) {
    return "The risk model service is unavailable. No assessment was saved. Try again later.";
  }
  if (input.code === "RISK_CVD_MODEL_REQUIRED" || input.code === "RISK_INVALID_DISEASE_SELECTION") {
    return (
      input.message ??
      "Choose 1 to 3 diseases. Cardiovascular disease needs an explicit candidate model."
    );
  }
  if (input.code === "RISK_ML_RESPONSE_INVALID" || input.status === 502) {
    return "The risk model returned a result that could not be verified. No assessment was saved.";
  }
  return "The risk assessment could not be completed. No clinical record was changed.";
}
