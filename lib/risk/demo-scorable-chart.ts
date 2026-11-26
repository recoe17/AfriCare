import cvdSample from "@/lib/research/evidence/cardiovascular_disease-sample.json";
import diabetesSample from "@/lib/research/evidence/diabetes-sample.json";
import hypertensionSample from "@/lib/research/evidence/hypertension-sample.json";
import { RESEARCH_FEATURES, type RegisteredModelId } from "@/lib/risk/model-policy";

/** First demonstration chart MRN. Live scoring uses any DEMO-CHART-00n identity. */
export const DEMO_SCORABLE_MRN = "DEMO-CHART-001";
export const DEMO_SCORABLE_PREFIX = "DEMO-CHART-";
export const DEMO_SCORABLE_COUNT = 10;

export const DEMO_SCORABLE_MRNS = Array.from(
  { length: DEMO_SCORABLE_COUNT },
  (_, index) => `${DEMO_SCORABLE_PREFIX}${String(index + 1).padStart(3, "0")}`,
);

const SNAPSHOTS = {
  diabetes: diabetesSample,
  hypertension: hypertensionSample,
  cardiovascular_disease: cvdSample,
} as const;

export function isDemoScorableMrn(value: string | null | undefined) {
  if (!value) return false;
  return DEMO_SCORABLE_MRNS.includes(value);
}

export function isDemoScorableChart(identifierValues: string[]) {
  return identifierValues.some((value) => isDemoScorableMrn(value));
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
