import cvdSample from "@/lib/research/evidence/cardiovascular_disease-sample.json";
import diabetesSample from "@/lib/research/evidence/diabetes-sample.json";
import hypertensionSample from "@/lib/research/evidence/hypertension-sample.json";
import { RESEARCH_FEATURES, type RegisteredModelId } from "@/lib/risk/model-policy";

/** Facility MRN for the demonstration chart that can be scored live. */
export const DEMO_SCORABLE_MRN = "DEMO-CHART-001";

const SNAPSHOTS = {
  diabetes: diabetesSample,
  hypertension: hypertensionSample,
  cardiovascular_disease: cvdSample,
} as const;

export function isDemoScorableChart(identifierValues: string[]) {
  return identifierValues.includes(DEMO_SCORABLE_MRN);
}

export function demoResearchFeaturesFor(modelDisease: keyof typeof RESEARCH_FEATURES) {
  const snapshot = SNAPSHOTS[modelDisease];
  const features: Record<string, number> = {};
  for (const name of RESEARCH_FEATURES[modelDisease]) {
    const value = (snapshot as Record<string, unknown>)[name];
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    features[name] = value;
  }
  return features;
}

export function demoResearchFeaturesForModel(modelId: RegisteredModelId) {
  if (modelId.includes("DIABETES")) return demoResearchFeaturesFor("diabetes");
  if (modelId.includes("HYPERTENSION")) return demoResearchFeaturesFor("hypertension");
  if (modelId.includes("CVD")) return demoResearchFeaturesFor("cardiovascular_disease");
  return null;
}
