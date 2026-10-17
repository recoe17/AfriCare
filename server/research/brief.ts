import { readFileSync } from "node:fs";
import path from "node:path";

import { FEATURE_COMPATIBILITY } from "@/lib/risk/feature-compatibility";

const LOAD_ERROR = "Research evidence could not be loaded.";

export type ResearchDataset = {
  title: string;
  datasetId: string;
  rawRows: number;
  preparedRows: number;
  duplicatesDropped: number | null;
  features: string[];
  targetColumn: string;
  positiveMeaning: string;
  negativeMeaning: string;
  preprocessing: string[];
  splitMethod: string;
  nTrain: number;
  nValidation: number;
  nTest: number;
  randomSeed: number;
  leakageExcluded: string[];
  leakageReason: string;
  limitations: string[];
};

export type ResearchModel = {
  modelId: string;
  algorithm: "logistic_regression" | "decision_tree";
  disease: string;
  version: string;
  status: string;
  clinicallyValidated: false;
  classificationThreshold: number;
};

export type HeldOutResult = {
  modelId: string;
  disease: string;
  algorithm: "logistic_regression" | "decision_tree";
  label: string;
  threshold: number;
  nTest: number;
  accuracy: number;
  precision: number;
  recall: number;
  specificity: number;
  f1: number;
  rocAuc: number;
  prAuc: number;
  brier: number;
  confusion: { tn: number; fp: number; fn: number; tp: number };
};

export type ResearchBrief = {
  datasets: ResearchDataset[];
  models: ResearchModel[];
  heldOut: HeldOutResult[];
  threshold: number;
  recommendations: Array<{ disease: string; language: string; rationale: string; status: string }>;
  limitations: { diabetes: string; hypertension: string; cardiovascularDisease: string; zimbabwe: string };
  compatibility: typeof FEATURE_COMPATIBILITY;
};

const DATASETS: Array<{ title: string; manifest: string; limitationKey: "diabetes" | "hypertension" | "cardiovascular_disease" }> = [
  { title: "CDC/BRFSS Diabetes Health Indicators", manifest: "diabetes", limitationKey: "diabetes" },
  { title: "BRFSS hypertension (HighBP target)", manifest: "hypertension", limitationKey: "hypertension" },
  { title: "UCI Cleveland cardiovascular disease", manifest: "cardiovascular_disease", limitationKey: "cardiovascular_disease" },
];

const EVALUATION_FILES: Array<{ disease: string; algorithm: HeldOutResult["algorithm"]; file: string }> = [
  { disease: "diabetes", algorithm: "logistic_regression", file: "diabetes_logistic_regression_test.json" },
  { disease: "diabetes", algorithm: "decision_tree", file: "diabetes_decision_tree_test.json" },
  { disease: "hypertension", algorithm: "logistic_regression", file: "hypertension_logistic_regression_test.json" },
  { disease: "hypertension", algorithm: "decision_tree", file: "hypertension_decision_tree_test.json" },
  { disease: "cardiovascular_disease", algorithm: "logistic_regression", file: "cardiovascular_disease_logistic_regression_test.json" },
  { disease: "cardiovascular_disease", algorithm: "decision_tree", file: "cardiovascular_disease_decision_tree_test.json" },
];

function readJson(parts: string[]): unknown {
  try {
    const full = path.join(process.cwd(), ...parts);
    const text = readFileSync(full, "utf8").replace(/\b-?Infinity\b/g, "null").replace(/\bNaN\b/g, "null");
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(LOAD_ERROR);
  }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(LOAD_ERROR);
  return value as Record<string, unknown>;
}

function num(source: Record<string, unknown>, key: string) {
  const value = source[key];
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(LOAD_ERROR);
  return value;
}

function str(source: Record<string, unknown>, key: string) {
  const value = source[key];
  if (typeof value !== "string" || value.length === 0) throw new Error(LOAD_ERROR);
  return value;
}

function stringList(value: unknown) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) throw new Error(LOAD_ERROR);
  return value as string[];
}

function loadDataset(
  spec: (typeof DATASETS)[number],
  limitation: string,
): ResearchDataset {
  const manifest = record(readJson(["ml", "data", "processed", spec.manifest, "manifest.json"]));
  const leakage = record(readJson(["ml", "reports", `${spec.manifest}_leakage.json`]));
  const features = record(manifest.features);
  const profile = record(manifest.profile);
  const split = record(manifest.split);
  const target = record(manifest.target_definition);
  const preprocessing = record(manifest.preprocessing);
  const policy = record(preprocessing.policy);
  const findings = leakage.findings;
  if (!Array.isArray(findings) || findings.length === 0) throw new Error(LOAD_ERROR);
  const finding = record(findings[0]);
  const preparedRows = num(record(profile.structural), "n_observations");
  const rawRows = num(record(manifest.ingestion), "n_rows");
  const duplicates = manifest.duplicate_rows_dropped_before_split;
  return {
    title: spec.title,
    datasetId: str(manifest, "dataset_id"),
    rawRows,
    preparedRows,
    duplicatesDropped: typeof duplicates === "number" ? duplicates : null,
    features: stringList(features.research),
    targetColumn: str(target, "source_column"),
    positiveMeaning: str(target, "positive_meaning"),
    negativeMeaning: str(target, "negative_meaning"),
    preprocessing: [
      str(policy, "numeric_imputation"),
      str(policy, "categorical_imputation"),
      str(policy, "categorical_encoding"),
      str(policy, "logistic_regression_scaling"),
      str(policy, "decision_tree_scaling"),
    ],
    splitMethod: str(split, "method"),
    nTrain: num(split, "n_train"),
    nValidation: num(split, "n_val"),
    nTest: num(split, "n_test"),
    randomSeed: num(split, "random_seed"),
    leakageExcluded: stringList(leakage.excluded_features),
    leakageReason: str(finding, "reason"),
    limitations: [limitation, str(split, "subject_id_note")],
  };
}

function loadModels(): ResearchModel[] {
  const registry = record(readJson(["ml", "models", "model_registry.json"]));
  const models = registry.models;
  if (!Array.isArray(models)) throw new Error(LOAD_ERROR);
  return models.map((item) => {
    const model = record(item);
    const algorithm = str(model, "algorithm");
    if (algorithm !== "logistic_regression" && algorithm !== "decision_tree") throw new Error(LOAD_ERROR);
    if (model.clinically_validated !== false) throw new Error(LOAD_ERROR);
    return {
      modelId: str(model, "model_id"),
      algorithm,
      disease: str(model, "disease"),
      version: str(model, "model_version"),
      status: str(model, "status"),
      clinicallyValidated: false as const,
      classificationThreshold: num(model, "classification_threshold"),
    };
  });
}

function loadHeldOut(models: ResearchModel[]): HeldOutResult[] {
  return EVALUATION_FILES.map((spec) => {
    const report = record(readJson(["ml", "reports", "evaluation", spec.file]));
    const metrics = record(report.metrics);
    const matrix = record(report.confusion_matrix);
    const model = models.find((item) => item.disease === spec.disease && item.algorithm === spec.algorithm);
    if (!model) throw new Error(LOAD_ERROR);
    const label = str(report, "metrics_label");
    if (label !== "HELD-OUT TEST EVALUATION") throw new Error(LOAD_ERROR);
    const tn = num(matrix, "tn");
    const fp = num(matrix, "fp");
    const fn = num(matrix, "fn");
    const tp = num(matrix, "tp");
    return {
      modelId: model.modelId,
      disease: spec.disease,
      algorithm: spec.algorithm,
      label,
      threshold: num(report, "threshold"),
      nTest: tn + fp + fn + tp,
      accuracy: num(metrics, "accuracy"),
      precision: num(metrics, "precision"),
      recall: num(metrics, "recall"),
      specificity: num(metrics, "specificity"),
      f1: num(metrics, "f1"),
      rocAuc: num(metrics, "roc_auc"),
      prAuc: num(metrics, "pr_auc"),
      brier: num(metrics, "brier_score"),
      confusion: { tn, fp, fn, tp },
    };
  });
}

export function loadResearchBrief(): ResearchBrief {
  const summary = record(readJson(["ml", "reports", "evaluation", "phase4e_summary.json"]));
  const limitations = record(summary.limitations);
  const recommendations = record(summary.candidate_recommendations);
  const datasets = DATASETS.map((spec) => loadDataset(spec, str(limitations, spec.limitationKey)));
  const models = loadModels();
  const heldOut = loadHeldOut(models);
  const recommendationRows = (["diabetes", "hypertension", "cardiovascular_disease"] as const).map((disease) => {
    const item = record(recommendations[disease]);
    return {
      disease,
      language: str(item, "language"),
      rationale: str(item, "rationale"),
      status: str(item, "status"),
    };
  });
  if (summary.models_retrained !== false) throw new Error(LOAD_ERROR);
  return {
    datasets,
    models,
    heldOut,
    threshold: num(summary, "threshold"),
    recommendations: recommendationRows,
    limitations: {
      diabetes: str(limitations, "diabetes"),
      hypertension: str(limitations, "hypertension"),
      cardiovascularDisease: str(limitations, "cardiovascular_disease"),
      zimbabwe: str(limitations, "zimbabwe"),
    },
    compatibility: FEATURE_COMPATIBILITY,
  };
}
