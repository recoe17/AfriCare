import { randomUUID } from "node:crypto";

import cvdDt from "@/lib/research/inference/DT-CVD-001.json";
import diabetesDt from "@/lib/research/inference/DT-DIABETES-001.json";
import hypertensionDt from "@/lib/research/inference/DT-HYPERTENSION-001.json";
import cvdLr from "@/lib/research/inference/LR-CVD-001.json";
import diabetesLr from "@/lib/research/inference/LR-DIABETES-001.json";
import hypertensionLr from "@/lib/research/inference/LR-HYPERTENSION-001.json";
import { MODEL_META, isRegisteredModelId } from "@/lib/risk/model-policy";

import {
  MlApiClientError,
  type MlPredictRequest,
  type MlPredictResponse,
} from "@/server/integrations/ml-api.client";

type Transformer = {
  name: string;
  columns: string[];
  imputer_statistics?: number[];
  scaler_mean?: number[];
  scaler_scale?: number[];
  categories?: number[][];
};

type BundledModel = {
  model_id: string;
  algorithm: "logistic_regression" | "decision_tree";
  disease: string;
  input_features: string[];
  transformers: Transformer[];
  threshold: number;
  intercept?: number;
  coefficients?: number[];
  tree?: {
    children_left: number[];
    children_right: number[];
    feature: number[];
    threshold: number[];
    value: number[][][];
  };
};

const MODELS: Record<string, BundledModel> = {
  "LR-DIABETES-001": diabetesLr as BundledModel,
  "LR-HYPERTENSION-001": hypertensionLr as BundledModel,
  "LR-CVD-001": cvdLr as BundledModel,
  "DT-DIABETES-001": diabetesDt as BundledModel,
  "DT-HYPERTENSION-001": hypertensionDt as BundledModel,
  "DT-CVD-001": cvdDt as BundledModel,
};

const CLINICAL_BOUNDARY =
  "Decision-support output only. Not a clinical diagnosis. Not validated for Zimbabwean clinical use.";

function transform(model: BundledModel, features: Record<string, number>) {
  const vector: number[] = [];
  for (const transformer of model.transformers) {
    const values = transformer.columns.map((name, index) => {
      const raw = features[name];
      if (typeof raw === "number" && Number.isFinite(raw)) return raw;
      const fallback = transformer.imputer_statistics?.[index];
      if (typeof fallback === "number" && Number.isFinite(fallback)) return fallback;
      throw new MlApiClientError("ML service rejected the feature vector.", 502, "RISK_INVALID_FEATURES");
    });
    if (transformer.scaler_mean && transformer.scaler_scale) {
      for (let i = 0; i < values.length; i += 1) {
        const scale = transformer.scaler_scale[i] ?? 1;
        values[i] = ((values[i] ?? 0) - (transformer.scaler_mean[i] ?? 0)) / (scale === 0 ? 1 : scale);
      }
    }
    if (transformer.categories) {
      const encoded: number[] = [];
      transformer.categories.forEach((cats, index) => {
        const value = values[index] ?? Number.NaN;
        cats.forEach((category) => {
          encoded.push(Math.abs(value - category) < 1e-9 ? 1 : 0);
        });
      });
      vector.push(...encoded);
    } else {
      vector.push(...values);
    }
  }
  return vector;
}

function probability(model: BundledModel, vector: number[]) {
  if (model.algorithm === "logistic_regression") {
    const intercept = model.intercept;
    const coefficients = model.coefficients;
    if (intercept == null || !coefficients || coefficients.length !== vector.length) {
      throw new MlApiClientError("Requested model is unavailable.", 503, "RISK_MODEL_UNAVAILABLE");
    }
    let logit = intercept;
    for (let i = 0; i < coefficients.length; i += 1) {
      logit += (coefficients[i] ?? 0) * (vector[i] ?? 0);
    }
    return 1 / (1 + Math.exp(-logit));
  }
  const tree = model.tree;
  if (!tree) throw new MlApiClientError("Requested model is unavailable.", 503, "RISK_MODEL_UNAVAILABLE");
  let node = 0;
  while (tree.children_left[node] !== -1) {
    const feature = tree.feature[node] ?? 0;
    const cut = tree.threshold[node] ?? 0;
    node = (vector[feature] ?? 0) <= cut ? (tree.children_left[node] ?? -1) : (tree.children_right[node] ?? -1);
    if (node < 0) break;
  }
  const leaf = tree.value[node]?.[0] ?? [0, 0];
  const total = leaf.reduce((sum, count) => sum + count, 0);
  return total === 0 ? 0 : (leaf[1] ?? 0) / total;
}

export function predictWithBundledModel(
  request: MlPredictRequest,
  expectedMlDisease: string,
  options?: { correlationId?: string },
): MlPredictResponse {
  if (!isRegisteredModelId(request.model_id)) {
    throw new MlApiClientError("Requested model is unavailable.", 503, "RISK_MODEL_UNAVAILABLE");
  }
  const model = MODELS[request.model_id];
  const meta = MODEL_META[request.model_id];
  if (!model || !meta || model.disease !== expectedMlDisease) {
    throw new MlApiClientError("Requested model is unavailable.", 503, "RISK_MODEL_UNAVAILABLE");
  }
  for (const name of model.input_features) {
    const value = request.features[name];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new MlApiClientError("ML service rejected the feature vector.", 502, "RISK_INVALID_FEATURES");
    }
  }
  const vector = transform(model, request.features);
  const risk_probability = probability(model, vector);
  const threshold = model.threshold;
  const risk_class = risk_probability >= threshold ? 1 : 0;
  return {
    model_id: model.model_id,
    algorithm: model.algorithm,
    disease: model.disease,
    risk_probability,
    risk_class,
    threshold,
    model_version: "0.1.0-bundled-inference",
    feature_schema_version: "0.1.0-research",
    preprocessing_version: "phase4b-0.1.0",
    prediction_type: "model_estimated_risk_classification",
    clinical_boundary: CLINICAL_BOUNDARY,
    correlation_id: options?.correlationId ?? randomUUID(),
    positive_class_meaning: "positive research class",
    negative_class_meaning: "negative research class",
  };
}
