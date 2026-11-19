import cardiovascularManifest from "./evidence/cardiovascular_disease-manifest.json";
import cardiovascularSample from "./evidence/cardiovascular_disease-sample.json";
import cardiovascularLeakage from "./evidence/cardiovascular_disease-leakage.json";
import cardiovascularDtTest from "./evidence/cardiovascular_disease_decision_tree_test.json";
import cardiovascularLrTest from "./evidence/cardiovascular_disease_logistic_regression_test.json";
import diabetesManifest from "./evidence/diabetes-manifest.json";
import diabetesSample from "./evidence/diabetes-sample.json";
import diabetesLeakage from "./evidence/diabetes-leakage.json";
import diabetesDtTest from "./evidence/diabetes_decision_tree_test.json";
import diabetesLrTest from "./evidence/diabetes_logistic_regression_test.json";
import hypertensionManifest from "./evidence/hypertension-manifest.json";
import hypertensionSample from "./evidence/hypertension-sample.json";
import hypertensionLeakage from "./evidence/hypertension-leakage.json";
import hypertensionDtTest from "./evidence/hypertension_decision_tree_test.json";
import hypertensionLrTest from "./evidence/hypertension_logistic_regression_test.json";
import modelRegistry from "./evidence/model_registry.json";
import phase4eSummary from "./evidence/phase4e_summary.json";

const BUNDLED: Record<string, unknown> = {
  "ml/data/processed/diabetes/manifest.json": diabetesManifest,
  "ml/data/processed/hypertension/manifest.json": hypertensionManifest,
  "ml/data/processed/cardiovascular_disease/manifest.json": cardiovascularManifest,
  "ml/data/processed/diabetes/sample_row.json": diabetesSample,
  "ml/data/processed/hypertension/sample_row.json": hypertensionSample,
  "ml/data/processed/cardiovascular_disease/sample_row.json": cardiovascularSample,
  "ml/reports/diabetes_leakage.json": diabetesLeakage,
  "ml/reports/hypertension_leakage.json": hypertensionLeakage,
  "ml/reports/cardiovascular_disease_leakage.json": cardiovascularLeakage,
  "ml/reports/evaluation/diabetes_logistic_regression_test.json": diabetesLrTest,
  "ml/reports/evaluation/diabetes_decision_tree_test.json": diabetesDtTest,
  "ml/reports/evaluation/hypertension_logistic_regression_test.json": hypertensionLrTest,
  "ml/reports/evaluation/hypertension_decision_tree_test.json": hypertensionDtTest,
  "ml/reports/evaluation/cardiovascular_disease_logistic_regression_test.json": cardiovascularLrTest,
  "ml/reports/evaluation/cardiovascular_disease_decision_tree_test.json": cardiovascularDtTest,
  "ml/reports/evaluation/phase4e_summary.json": phase4eSummary,
  "ml/models/model_registry.json": modelRegistry,
};

export function readMlText(...parts: string[]) {
  const value = BUNDLED[parts.join("/")];
  if (value === undefined) throw new Error(`Missing ${parts.join("/")}`);
  return JSON.stringify(value);
}

export function readMlJson(...parts: string[]) {
  const value = BUNDLED[parts.join("/")];
  if (value === undefined) throw new Error(`Missing ${parts.join("/")}`);
  return value;
}
