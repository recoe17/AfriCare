import {
  DEMO_DISEASE_LABEL,
  DEMO_DISEASE_ORDER,
  DEMO_PREDICTION_THRESHOLD,
  type DemoDiseaseId,
} from "@/lib/research/demo-prediction-overview";

export type IndividualConditionScore = {
  disease: DemoDiseaseId;
  modelId: string;
  probability: number | null;
  predictedClass: 0 | 1 | null;
  missingFeatures: string[];
};

export function summarizeIndividualScores(scores: IndividualConditionScore[]) {
  const scored = scores.filter((item) => item.predictedClass != null && item.missingFeatures.length === 0);
  const likely = scored.filter((item) => item.predictedClass === 1);
  const skipped = scores.filter((item) => item.missingFeatures.length > 0);
  return {
    threshold: DEMO_PREDICTION_THRESHOLD,
    scored,
    likely,
    likelyLabels: likely.map((item) => DEMO_DISEASE_LABEL[item.disease]),
    moreThanOne: likely.length >= 2,
    skipped,
    nonePositive: scored.length > 0 && likely.length === 0,
  };
}

export function diseaseOrderLabel(disease: DemoDiseaseId) {
  return DEMO_DISEASE_LABEL[disease];
}

export { DEMO_DISEASE_ORDER };
