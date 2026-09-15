/**
 * Phase 4F/4E model selection policy for Phase 4H.
 */

import type { RiskDisease } from "@prisma/client";

export const MODEL_IDS = {
  LR_DIABETES: "LR-DIABETES-001",
  DT_DIABETES: "DT-DIABETES-001",
  LR_HYPERTENSION: "LR-HYPERTENSION-001",
  DT_HYPERTENSION: "DT-HYPERTENSION-001",
  LR_CVD: "LR-CVD-001",
  DT_CVD: "DT-CVD-001",
} as const;

export type RegisteredModelId = (typeof MODEL_IDS)[keyof typeof MODEL_IDS];

const DISEASE_TO_MODELS: Record<RiskDisease, readonly RegisteredModelId[]> = {
  DIABETES: [MODEL_IDS.LR_DIABETES, MODEL_IDS.DT_DIABETES],
  HYPERTENSION: [MODEL_IDS.LR_HYPERTENSION, MODEL_IDS.DT_HYPERTENSION],
  CARDIOVASCULAR_DISEASE: [MODEL_IDS.LR_CVD, MODEL_IDS.DT_CVD],
};

const PRIMARY_CANDIDATE: Partial<Record<RiskDisease, RegisteredModelId>> = {
  DIABETES: MODEL_IDS.LR_DIABETES,
  HYPERTENSION: MODEL_IDS.LR_HYPERTENSION,
  // CVD: no clear winner — no automatic primary
};

export const MODEL_META: Record<
  RegisteredModelId,
  {
    disease: RiskDisease;
    algorithm: "LOGISTIC_REGRESSION" | "DECISION_TREE";
    mlAlgorithm: "logistic_regression" | "decision_tree";
    mlDisease: "diabetes" | "hypertension" | "cardiovascular_disease";
    status: "CANDIDATE" | "RESEARCH_BASELINE";
  }
> = {
  "LR-DIABETES-001": {
    disease: "DIABETES",
    algorithm: "LOGISTIC_REGRESSION",
    mlAlgorithm: "logistic_regression",
    mlDisease: "diabetes",
    status: "CANDIDATE",
  },
  "DT-DIABETES-001": {
    disease: "DIABETES",
    algorithm: "DECISION_TREE",
    mlAlgorithm: "decision_tree",
    mlDisease: "diabetes",
    status: "RESEARCH_BASELINE",
  },
  "LR-HYPERTENSION-001": {
    disease: "HYPERTENSION",
    algorithm: "LOGISTIC_REGRESSION",
    mlAlgorithm: "logistic_regression",
    mlDisease: "hypertension",
    status: "CANDIDATE",
  },
  "DT-HYPERTENSION-001": {
    disease: "HYPERTENSION",
    algorithm: "DECISION_TREE",
    mlAlgorithm: "decision_tree",
    mlDisease: "hypertension",
    status: "RESEARCH_BASELINE",
  },
  "LR-CVD-001": {
    disease: "CARDIOVASCULAR_DISEASE",
    algorithm: "LOGISTIC_REGRESSION",
    mlAlgorithm: "logistic_regression",
    mlDisease: "cardiovascular_disease",
    status: "CANDIDATE",
  },
  "DT-CVD-001": {
    disease: "CARDIOVASCULAR_DISEASE",
    algorithm: "DECISION_TREE",
    mlAlgorithm: "decision_tree",
    mlDisease: "cardiovascular_disease",
    status: "CANDIDATE",
  },
};

export function isRegisteredModelId(value: string): value is RegisteredModelId {
  return value in MODEL_META;
}

export function modelsForDisease(disease: RiskDisease): readonly RegisteredModelId[] {
  return DISEASE_TO_MODELS[disease];
}

/**
 * Resolve models for a disease.
 * - Diabetes/Hypertension: default to Phase 4E primary candidate (LR) when omitted.
 * - CVD: requires explicit selection (no clear winner).
 */
export function resolveModelsForDisease(
  disease: RiskDisease,
  requested: string[] | undefined,
): { ok: true; models: RegisteredModelId[] } | { ok: false; code: string; message: string } {
  if (requested == null || requested.length === 0) {
    if (disease === "CARDIOVASCULAR_DISEASE") {
      return {
        ok: false,
        code: "RISK_CVD_MODEL_REQUIRED",
        message:
          "Cardiovascular disease has no clear Phase 4E winner. Explicitly select LR-CVD-001 and/or DT-CVD-001.",
      };
    }
    const primary = PRIMARY_CANDIDATE[disease];
    if (!primary) {
      return {
        ok: false,
        code: "RISK_MODEL_UNAVAILABLE",
        message: `No default candidate model for ${disease}.`,
      };
    }
    return { ok: true, models: [primary] };
  }

  const unique = [...new Set(requested)];
  const allowed = new Set(modelsForDisease(disease));
  for (const id of unique) {
    if (!isRegisteredModelId(id) || !allowed.has(id)) {
      return {
        ok: false,
        code: "RISK_MODEL_UNAVAILABLE",
        message: `Model ${id} is not permitted for ${disease}.`,
      };
    }
    if (MODEL_META[id].status === ("RETIRED" as string)) {
      return {
        ok: false,
        code: "RISK_MODEL_UNAVAILABLE",
        message: `Model ${id} is retired.`,
      };
    }
  }
  return { ok: true, models: unique as RegisteredModelId[] };
}

/** Full Phase 4B research feature lists required by registered models. */
export const RESEARCH_FEATURES: Record<
  "diabetes" | "hypertension" | "cardiovascular_disease",
  readonly string[]
> = {
  diabetes: [
    "HighBP",
    "HighChol",
    "CholCheck",
    "BMI",
    "Smoker",
    "Stroke",
    "HeartDiseaseorAttack",
    "PhysActivity",
    "Fruits",
    "Veggies",
    "HvyAlcoholConsump",
    "AnyHealthcare",
    "NoDocbcCost",
    "GenHlth",
    "MentHlth",
    "PhysHlth",
    "DiffWalk",
    "Sex",
    "Age",
    "Education",
    "Income",
  ],
  hypertension: [
    "HighChol",
    "CholCheck",
    "BMI",
    "Smoker",
    "Stroke",
    "HeartDiseaseorAttack",
    "PhysActivity",
    "Fruits",
    "Veggies",
    "HvyAlcoholConsump",
    "AnyHealthcare",
    "NoDocbcCost",
    "GenHlth",
    "MentHlth",
    "PhysHlth",
    "DiffWalk",
    "Sex",
    "Age",
    "Education",
    "Income",
    "Diabetes_binary",
  ],
  cardiovascular_disease: [
    "age",
    "sex",
    "cp",
    "trestbps",
    "chol",
    "fbs",
    "restecg",
    "thalach",
    "exang",
    "oldpeak",
    "slope",
    "ca",
    "thal",
  ],
};
