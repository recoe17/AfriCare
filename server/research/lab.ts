import { canReadResearch } from "@/lib/research/access";
import { readMlJson } from "@/lib/research/ml-files";
import { assertRiskCreateNotRateLimited, RiskRateLimitError } from "@/lib/risk/rate-limit";
import { isRegisteredModelId, MODEL_META, type RegisteredModelId } from "@/lib/risk/model-policy";
import { MlApiClientError, mlPredict, type MlPredictResponse } from "@/server/integrations/ml-api.client";

const LOAD_ERROR = "Research lab catalogue could not be loaded.";

export class ResearchLabError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: { missingFeatures?: string[]; unexpectedFeatures?: string[] };

  constructor(
    message: string,
    status: number,
    code: string,
    details?: { missingFeatures?: string[]; unexpectedFeatures?: string[] },
  ) {
    super(message);
    this.name = "ResearchLabError";
    this.status = status;
    this.code = code;
    if (details) this.details = details;
  }
}

export type LabModel = {
  modelId: RegisteredModelId;
  disease: "DIABETES" | "HYPERTENSION" | "CARDIOVASCULAR_DISEASE";
  diseaseLabel: string;
  algorithm: "logistic_regression" | "decision_tree";
  algorithmLabel: string;
  features: string[];
  featureSchemaVersion: string;
  status: string;
};

export type LabPrediction = {
  modelId: string;
  algorithm: string;
  disease: string;
  probability: number;
  predictedClass: 0 | 1;
  classMeaning: string;
  threshold: number;
  modelVersion: string | null;
  featureSchemaVersion: string;
  clinicalBoundary: string;
  disclaimer: string;
  savedToClinicalRecord: false;
};

const DISCLAIMER =
  "Research demonstration from a registered model. This is not a clinical diagnosis, not a patient risk assessment, and not clinical validation in Zimbabwe.";

const SAMPLE_ORIGIN: Record<"DIABETES" | "HYPERTENSION" | "CARDIOVASCULAR_DISEASE", string> = {
  DIABETES: "Sample loaded: one US BRFSS diabetes survey row. Not a clinic patient.",
  HYPERTENSION: "Sample loaded: one US BRFSS high-blood-pressure survey row. Not a clinic patient.",
  CARDIOVASCULAR_DISEASE: "Sample loaded: one UCI Cleveland heart-disease row. Not a clinic patient.",
};

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ResearchLabError(LOAD_ERROR, 500, "RESEARCH_LAB_UNAVAILABLE");
  return value as Record<string, unknown>;
}

function stringList(value: unknown) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || item.length === 0)) {
    throw new ResearchLabError(LOAD_ERROR, 500, "RESEARCH_LAB_UNAVAILABLE");
  }
  return value as string[];
}

let cachedCatalogue: LabModel[] | null = null;

export function getLabCatalogue(): LabModel[] {
  if (cachedCatalogue) return cachedCatalogue;
  let parsed: unknown;
  try {
    parsed = readMlJson("ml", "models", "model_registry.json");
  } catch {
    throw new ResearchLabError(LOAD_ERROR, 500, "RESEARCH_LAB_UNAVAILABLE");
  }
  const models = record(parsed).models;
  if (!Array.isArray(models)) throw new ResearchLabError(LOAD_ERROR, 500, "RESEARCH_LAB_UNAVAILABLE");
  cachedCatalogue = models.map((item) => {
    const model = record(item);
    const modelId = String(model.model_id ?? "");
    if (!isRegisteredModelId(modelId)) throw new ResearchLabError(LOAD_ERROR, 500, "RESEARCH_LAB_UNAVAILABLE");
    const meta = MODEL_META[modelId];
    const features = stringList(record(model.input_features).research);
    const version = model.feature_schema_version;
    if (typeof version !== "string" || version.length === 0) {
      throw new ResearchLabError(LOAD_ERROR, 500, "RESEARCH_LAB_UNAVAILABLE");
    }
    return {
      modelId,
      disease: meta.disease,
      diseaseLabel:
        meta.disease === "DIABETES"
          ? "Diabetes"
          : meta.disease === "HYPERTENSION"
            ? "Hypertension"
            : "Cardiovascular disease",
      algorithm: meta.mlAlgorithm,
      algorithmLabel: meta.algorithm === "LOGISTIC_REGRESSION" ? "Logistic regression" : "Decision tree",
      features,
      featureSchemaVersion: version,
      status: meta.status,
    };
  });
  return cachedCatalogue;
}

export function assertResearchLabPermission(permissions: readonly string[]) {
  if (!canReadResearch(permissions)) {
    throw new ResearchLabError(
      "You do not have permission to use the prediction lab.",
      403,
      "RISK_PERMISSION_DENIED",
    );
  }
}

export function findLabModel(modelId: string, catalogue = getLabCatalogue()) {
  return catalogue.find((model) => model.modelId === modelId) ?? null;
}

export function validateLabFeatures(model: LabModel, features: unknown) {
  if (!features || typeof features !== "object" || Array.isArray(features)) {
    throw new ResearchLabError("Enter a complete numeric feature vector.", 422, "RESEARCH_LAB_INVALID_FEATURES");
  }
  const input = features as Record<string, unknown>;
  const expected = new Set(model.features);
  const actual = Object.keys(input);
  const missing = model.features.filter((name) => !(name in input) || input[name] === "" || input[name] == null);
  const unexpected = actual.filter((name) => !expected.has(name));
  if (missing.length > 0 || unexpected.length > 0) {
    throw new ResearchLabError(
      "The feature vector does not match the selected model. Missing values are not filled in.",
      422,
      "RESEARCH_LAB_INVALID_FEATURES",
      { missingFeatures: missing, unexpectedFeatures: unexpected },
    );
  }
  const cleaned: Record<string, number> = {};
  for (const name of model.features) {
    const value = input[name];
    if (typeof value === "boolean" || typeof value === "string" || typeof value !== "number" || !Number.isFinite(value)) {
      throw new ResearchLabError(
        `Feature ${name} must be a finite number from the research schema.`,
        422,
        "RESEARCH_LAB_INVALID_FEATURES",
        { missingFeatures: [name] },
      );
    }
    cleaned[name] = value;
  }
  return cleaned;
}

export function loadPreparedSample(modelId: string, catalogue = getLabCatalogue()) {
  const model = findLabModel(modelId, catalogue);
  if (!model) {
    throw new ResearchLabError("That model is not registered.", 404, "RESEARCH_LAB_MODEL_UNAVAILABLE");
  }
  const folder = MODEL_META[model.modelId].mlDisease;
  try {
    const parsed = readMlJson("ml", "data", "processed", folder, "sample_row.json");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const features: Record<string, number> = {};
      let complete = true;
      for (const name of model.features) {
        const value = (parsed as Record<string, unknown>)[name];
        if (typeof value !== "number" || !Number.isFinite(value)) {
          complete = false;
          break;
        }
        features[name] = value;
      }
      if (complete) {
        return {
          modelId: model.modelId,
          features,
          notice: SAMPLE_ORIGIN[model.disease],
          origin: "prepared_research_evaluation_row" as const,
        };
      }
    }
  } catch {
    throw new ResearchLabError("A prepared research sample could not be loaded.", 500, "RESEARCH_LAB_UNAVAILABLE");
  }
  throw new ResearchLabError("A prepared research sample could not be loaded.", 500, "RESEARCH_LAB_UNAVAILABLE");
  throw new ResearchLabError("No complete prepared row was found for this model.", 500, "RESEARCH_LAB_UNAVAILABLE");
}

function classMeaning(response: MlPredictResponse) {
  if (response.risk_class === 1) return response.positive_class_meaning ?? "Positive research class";
  return response.negative_class_meaning ?? "Negative research class";
}

/** Explicit demonstration models for a complete person vector. CVD still has no automatic primary in chart policy. */
export const PERSON_SCORE_MODELS = {
  DIABETES: "LR-DIABETES-001",
  HYPERTENSION: "LR-HYPERTENSION-001",
  CARDIOVASCULAR_DISEASE: "LR-CVD-001",
} as const;

export type LabPersonScore = {
  disease: LabModel["disease"];
  diseaseLabel: string;
  modelId: string;
  probability: number | null;
  predictedClass: 0 | 1 | null;
  classMeaning: string | null;
  missingFeatures: string[];
  scored: boolean;
};

export type LabPersonResult = {
  threshold: number;
  disclaimer: string;
  savedToClinicalRecord: false;
  notice: string;
  scores: LabPersonScore[];
};

function numericFeatureRecord(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const cleaned: Record<string, number> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry !== "number" || !Number.isFinite(entry)) return null;
    cleaned[key] = entry;
  }
  return cleaned;
}

function missingLabFeatures(model: LabModel, features: Record<string, number> | null) {
  if (!features) return [...model.features];
  return model.features.filter((name) => typeof features[name] !== "number" || !Number.isFinite(features[name]));
}

/**
 * Scores one person on all three conditions when each disease has a complete vector.
 * Incomplete diseases are skipped. Missing values are not filled in.
 */
export async function runResearchLabPersonScore(input: {
  permissions: readonly string[];
  userId: string;
  featuresByDisease?: Partial<Record<LabModel["disease"], unknown>>;
}): Promise<LabPersonResult> {
  assertResearchLabPermission(input.permissions);
  try {
    assertRiskCreateNotRateLimited(`research-lab:${input.userId}`);
  } catch (error) {
    if (error instanceof RiskRateLimitError) {
      throw new ResearchLabError("Too many prediction lab requests. Wait a minute and try again.", 429, "RESEARCH_LAB_RATE_LIMITED");
    }
    throw error;
  }

  const catalogue = getLabCatalogue();
  const supplied = input.featuresByDisease;
  const usePreparedSamples = !supplied;
  const scores: LabPersonScore[] = [];

  for (const disease of ["DIABETES", "HYPERTENSION", "CARDIOVASCULAR_DISEASE"] as const) {
    const modelId = PERSON_SCORE_MODELS[disease];
    const model = findLabModel(modelId, catalogue);
    if (!model) {
      throw new ResearchLabError("That model is not registered.", 404, "RESEARCH_LAB_MODEL_UNAVAILABLE");
    }
    let features: Record<string, number> | null = null;
    if (usePreparedSamples) {
      features = loadPreparedSample(modelId, catalogue).features;
    } else if (supplied && disease in supplied) {
      features = numericFeatureRecord(supplied[disease]);
    }
    const missingFeatures = missingLabFeatures(model, features);
    if (missingFeatures.length > 0 || !features) {
      scores.push({
        disease,
        diseaseLabel: model.diseaseLabel,
        modelId,
        probability: null,
        predictedClass: null,
        classMeaning: null,
        missingFeatures: missingFeatures.length > 0 ? missingFeatures : model.features,
        scored: false,
      });
      continue;
    }
    let response: MlPredictResponse;
    try {
      response = await mlPredict(
        { model_id: model.modelId, features },
        MODEL_META[model.modelId].mlDisease,
      );
    } catch (error) {
      if (error instanceof MlApiClientError) {
        throw new ResearchLabError(error.message, error.status, error.code);
      }
      throw new ResearchLabError("The model service is unavailable. Nothing was saved.", 503, "RISK_ML_SERVICE_UNAVAILABLE");
    }
    scores.push({
      disease,
      diseaseLabel: model.diseaseLabel,
      modelId,
      probability: response.risk_probability,
      predictedClass: response.risk_class === 1 ? 1 : 0,
      classMeaning: classMeaning(response),
      missingFeatures: [],
      scored: true,
    });
  }

  return {
    threshold: 0.5,
    disclaimer: DISCLAIMER,
    savedToClinicalRecord: false,
    notice: usePreparedSamples
      ? "Demonstration person with a complete prepared vector for each condition. Not an ordinary clinic chart."
      : "Scored only where every required field was present. Incomplete conditions were skipped.",
    scores,
  };
}

export async function runResearchLabPrediction(input: {
  permissions: readonly string[];
  userId: string;
  modelId: string;
  features: unknown;
}): Promise<LabPrediction> {
  assertResearchLabPermission(input.permissions);
  try {
    assertRiskCreateNotRateLimited(`research-lab:${input.userId}`);
  } catch (error) {
    if (error instanceof RiskRateLimitError) {
      throw new ResearchLabError("Too many prediction lab requests. Wait a minute and try again.", 429, "RESEARCH_LAB_RATE_LIMITED");
    }
    throw error;
  }
  if (!isRegisteredModelId(input.modelId)) {
    throw new ResearchLabError("That model is not registered.", 404, "RESEARCH_LAB_MODEL_UNAVAILABLE");
  }
  const model = findLabModel(input.modelId);
  if (!model) {
    throw new ResearchLabError("That model is not registered.", 404, "RESEARCH_LAB_MODEL_UNAVAILABLE");
  }
  const features = validateLabFeatures(model, input.features);
  let response: MlPredictResponse;
  try {
    response = await mlPredict(
      { model_id: model.modelId, features },
      MODEL_META[model.modelId].mlDisease,
    );
  } catch (error) {
    if (error instanceof MlApiClientError) {
      throw new ResearchLabError(error.message, error.status, error.code);
    }
    throw new ResearchLabError("The model service is unavailable. Nothing was saved.", 503, "RISK_ML_SERVICE_UNAVAILABLE");
  }
  return {
    modelId: response.model_id,
    algorithm: model.algorithmLabel,
    disease: model.diseaseLabel,
    probability: response.risk_probability,
    predictedClass: response.risk_class === 1 ? 1 : 0,
    classMeaning: classMeaning(response),
    threshold: response.threshold,
    modelVersion: response.model_version ?? null,
    featureSchemaVersion: response.feature_schema_version,
    clinicalBoundary: response.clinical_boundary,
    disclaimer: DISCLAIMER,
    savedToClinicalRecord: false,
  };
}
