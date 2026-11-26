import { RESEARCH_FEATURES } from "@/lib/risk/model-policy";
import { demoResearchFeaturesFor } from "@/lib/risk/demo-scorable-chart";

export type ResearchDisease = keyof typeof RESEARCH_FEATURES;

export type ResearchCodedSnapshot = {
  diabetes: Record<string, number>;
  hypertension: Record<string, number>;
  cardiovascular_disease: Record<string, number>;
};

export function emptyResearchCodedValues() {
  const values: Record<string, string> = {};
  for (const disease of Object.keys(RESEARCH_FEATURES) as ResearchDisease[]) {
    for (const name of RESEARCH_FEATURES[disease]) {
      if (values[name] === undefined) values[name] = "";
    }
  }
  return values;
}

export function sampleResearchCodedValues() {
  const values = emptyResearchCodedValues();
  for (const disease of Object.keys(RESEARCH_FEATURES) as ResearchDisease[]) {
    const sample = demoResearchFeaturesFor(disease);
    if (!sample) continue;
    for (const [name, value] of Object.entries(sample)) {
      values[name] = String(value);
    }
  }
  return values;
}

function numericMap(required: readonly string[], input: Record<string, string | number>) {
  const features: Record<string, number> = {};
  for (const name of required) {
    const raw = input[name];
    if (typeof raw === "number") {
      if (!Number.isFinite(raw)) return null;
      features[name] = raw;
      continue;
    }
    const text = String(raw ?? "").trim();
    if (text.length === 0) return null;
    const value = Number(text);
    if (!Number.isFinite(value)) return null;
    features[name] = value;
  }
  return features;
}

export function snapshotFromEnteredValues(input: Record<string, string | number>): ResearchCodedSnapshot | null {
  const diabetes = numericMap(RESEARCH_FEATURES.diabetes, input);
  const hypertension = numericMap(RESEARCH_FEATURES.hypertension, input);
  const cardiovascular_disease = numericMap(RESEARCH_FEATURES.cardiovascular_disease, input);
  if (!diabetes || !hypertension || !cardiovascular_disease) return null;
  return { diabetes, hypertension, cardiovascular_disease };
}

export function isCompleteResearchCodedSnapshot(value: unknown): value is ResearchCodedSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  for (const disease of Object.keys(RESEARCH_FEATURES) as ResearchDisease[]) {
    const features = record[disease];
    if (!features || typeof features !== "object" || Array.isArray(features)) return false;
    const map = features as Record<string, unknown>;
    for (const name of RESEARCH_FEATURES[disease]) {
      if (typeof map[name] !== "number" || !Number.isFinite(map[name])) return false;
    }
  }
  return true;
}

export function featuresFromSnapshot(snapshot: unknown, disease: ResearchDisease) {
  if (!isCompleteResearchCodedSnapshot(snapshot)) return null;
  return snapshot[disease];
}

export function valuesFromSnapshot(snapshot: unknown) {
  const values = emptyResearchCodedValues();
  if (!isCompleteResearchCodedSnapshot(snapshot)) return values;
  for (const disease of Object.keys(RESEARCH_FEATURES) as ResearchDisease[]) {
    for (const [name, value] of Object.entries(snapshot[disease])) {
      values[name] = String(value);
    }
  }
  return values;
}
