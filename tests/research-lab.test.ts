import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AlgorithmCompare } from "@/components/research/algorithm-compare";
import { PredictionLab } from "@/components/research/prediction-lab";
import { PERMISSIONS } from "@/lib/auth/constants";
import { researchFeatureHint, researchFeatureLabel } from "@/lib/research/feature-labels";
import { clearRiskCreateRateLimitsForTests } from "@/lib/risk/rate-limit";
import { MlApiClientError, setMlPredictImpl, type MlPredictResponse } from "@/server/integrations/ml-api.client";
import {
  assertResearchLabPermission,
  getLabCatalogue,
  loadPreparedSample,
  ResearchLabError,
  runResearchLabPersonScore,
  runResearchLabPrediction,
  validateLabFeatures,
} from "@/server/research/lab";

function response(modelId: string, disease: string, algorithm: string, probability: number): MlPredictResponse {
  const threshold = 0.5;
  return {
    model_id: modelId,
    algorithm,
    disease,
    risk_probability: probability,
    risk_class: probability >= threshold ? 1 : 0,
    threshold,
    model_version: "0.1.0-phase4c-baseline",
    feature_schema_version: "0.1.0-research",
    preprocessing_version: "phase4b-0.1.0",
    prediction_type: "model_estimated_risk_classification",
    clinical_boundary: "Decision-support output only. Not a clinical diagnosis.",
    correlation_id: "lab-test",
    positive_class_meaning: "positive research class",
    negative_class_meaning: "negative research class",
  };
}

describe("AI research prediction lab", () => {
  afterEach(() => {
    setMlPredictImpl(null);
    clearRiskCreateRateLimitsForTests();
  });

  it("explains research fields and documented coding hints without renaming schema keys", () => {
    expect(researchFeatureLabel("HighBP")).toContain("not a clinic blood-pressure reading");
    expect(researchFeatureLabel("Age")).toContain("not age in years");
    expect(researchFeatureLabel("thalach")).toContain("not a resting pulse");
    expect(researchFeatureLabel("HighBP")).not.toBe("HighBP");
    expect(researchFeatureHint("Diabetes_binary")).toContain("0 = no diabetes");
    expect(researchFeatureHint("thalach")).toContain("not a clinic resting pulse");
    expect(researchFeatureHint("trestbps")).toContain("mm Hg");
  });

  it("limits the lab to the existing risk-assessment read permission", () => {
    expect(() => assertResearchLabPermission([PERMISSIONS.RISK_ASSESSMENT_READ])).not.toThrow();
    expect(() => assertResearchLabPermission([PERMISSIONS.SURVEILLANCE_READ])).toThrow(ResearchLabError);
  });

  it("loads a complete prepared row and rejects an incomplete vector before calling the model", async () => {
    const catalogue = getLabCatalogue();
    const diabetes = catalogue.find((model) => model.modelId === "LR-DIABETES-001");
    const cvd = catalogue.find((model) => model.modelId === "LR-CVD-001");
    expect(diabetes?.features).toContain("HighBP");
    expect(diabetes?.features).toHaveLength(21);
    expect(cvd?.features).toEqual([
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
    ]);
    const sample = loadPreparedSample("LR-DIABETES-001", catalogue);
    expect(Object.keys(sample.features)).toEqual(diabetes?.features);
    expect(Object.values(sample.features).every((value) => Number.isFinite(value))).toBe(true);
    expect(sample.notice).toContain("BRFSS");
    expect(sample.notice).toContain("Not a clinic patient");
    expect(sample.origin).toBe("prepared_research_evaluation_row");
    const cvdSample = loadPreparedSample("DT-CVD-001", catalogue);
    expect(Object.keys(cvdSample.features)).toEqual(cvd?.features);
    expect(cvdSample.notice).toContain("Cleveland");
    expect(Object.values(cvdSample.features).every((value) => Number.isFinite(value))).toBe(true);

    const called = vi.fn();
    setMlPredictImpl(called as never);
    const incomplete = { ...sample.features };
    delete incomplete.HighBP;
    await expect(
      runResearchLabPrediction({
        permissions: [PERMISSIONS.RISK_ASSESSMENT_READ],
        userId: "lab-user",
        modelId: "LR-DIABETES-001",
        features: incomplete,
      }),
    ).rejects.toMatchObject({ code: "RESEARCH_LAB_INVALID_FEATURES" });
    expect(called).not.toHaveBeenCalled();
    expect(() => validateLabFeatures(diabetes!, { ...sample.features, invented: 1 })).toThrow(/not filled in/);
  });

  it("returns the model service probability and does not write a clinical record", async () => {
    const sample = loadPreparedSample("LR-HYPERTENSION-001");
    setMlPredictImpl(async (request) => {
      expect(request.model_id).toBe("LR-HYPERTENSION-001");
      expect(request.features.HighBP).toBeUndefined();
      return response("LR-HYPERTENSION-001", "hypertension", "logistic_regression", 0.42);
    });
    const result = await runResearchLabPrediction({
      permissions: [PERMISSIONS.RISK_ASSESSMENT_READ],
      userId: "lab-user",
      modelId: "LR-HYPERTENSION-001",
      features: sample.features,
    });
    expect(result.probability).toBe(0.42);
    expect(result.predictedClass).toBe(0);
    expect(result.savedToClinicalRecord).toBe(false);
    expect(result.clinicalBoundary).toContain("Not a clinical diagnosis");
    expect(result.modelVersion).toBe("0.1.0-phase4c-baseline");
    expect(result.featureSchemaVersion).toBe("0.1.0-research");
    expect(result.disclaimer).toContain("not a clinical diagnosis");
    expect(result.disclaimer).toContain("not clinical validation in Zimbabwe");
    const source = readFileSync("server/research/lab.ts", "utf8");
    expect(source).not.toContain("prisma");
    expect(source).not.toContain("risk-assessment.repository");
  });

  it("reports an unavailable model and a model-service failure without saving", async () => {
    await expect(
      runResearchLabPrediction({
        permissions: [PERMISSIONS.RISK_ASSESSMENT_READ],
        userId: "lab-user",
        modelId: "LR-NOT-REAL-999",
        features: { BMI: 1 },
      }),
    ).rejects.toMatchObject({ code: "RESEARCH_LAB_MODEL_UNAVAILABLE", status: 404 });

    const sample = loadPreparedSample("DT-DIABETES-001");
    setMlPredictImpl(async () => {
      throw new MlApiClientError("ML service is unavailable.", 503, "RISK_ML_SERVICE_UNAVAILABLE");
    });
    await expect(
      runResearchLabPrediction({
        permissions: [PERMISSIONS.RISK_ASSESSMENT_READ],
        userId: "lab-user-2",
        modelId: "DT-DIABETES-001",
        features: sample.features,
      }),
    ).rejects.toMatchObject({ code: "RISK_ML_SERVICE_UNAVAILABLE", status: 503 });
  });

  it("renders disease and model choices from the registered catalogue", () => {
    const catalogue = getLabCatalogue();
    const html = renderToStaticMarkup(createElement(PredictionLab, { catalogue }));
    expect(html).toContain("Prediction Lab");
    expect(html).toContain("Load sample");
    expect(html).toContain("First name");
    expect(html).toContain("Surname");
    expect(html).toContain("Run prediction");
    expect(html).toContain("Score this person on all three");
    expect(html).toContain("Research features");
    expect(html).toContain("LR-DIABETES-001");
    expect(html).toContain("HighBP");
    expect(html).toContain("not a clinic blood-pressure reading");
    expect(html).toContain("empty boxes are not filled with defaults");
    expect(html).toContain("placeholder");
    expect(html).not.toContain("OpenAI");
  });

  it("explains logistic regression versus the decision tree for the oral", () => {
    const html = renderToStaticMarkup(createElement(AlgorithmCompare));
    expect(html).toContain("Logistic regression");
    expect(html).toContain("Decision tree");
    expect(html).toContain("0.50");
    expect(html).toContain("not Zimbabwean");
  });

  it("scores a complete person on all three and skips incomplete diseases without filling values", async () => {
    const diabetes = loadPreparedSample("LR-DIABETES-001");
    const hypertension = loadPreparedSample("LR-HYPERTENSION-001");
    setMlPredictImpl(async (request) =>
      response(String(request.model_id), "research", "logistic_regression", request.model_id === "LR-CVD-001" ? 0.77 : 0.22),
    );

    const complete = await runResearchLabPersonScore({
      permissions: [PERMISSIONS.RISK_ASSESSMENT_READ],
      userId: "lab-person",
    });
    expect(complete.savedToClinicalRecord).toBe(false);
    expect(complete.scores).toHaveLength(3);
    expect(complete.scores.every((score) => score.scored)).toBe(true);
    expect(complete.scores.find((score) => score.disease === "CARDIOVASCULAR_DISEASE")?.predictedClass).toBe(1);

    const partial = await runResearchLabPersonScore({
      permissions: [PERMISSIONS.RISK_ASSESSMENT_READ],
      userId: "lab-person-partial",
      featuresByDisease: {
        DIABETES: { BMI: diabetes.features.BMI },
        HYPERTENSION: hypertension.features,
      },
    });
    expect(partial.scores.find((score) => score.disease === "DIABETES")?.scored).toBe(false);
    expect(partial.scores.find((score) => score.disease === "DIABETES")?.missingFeatures).toContain("HighBP");
    expect(partial.scores.find((score) => score.disease === "HYPERTENSION")?.scored).toBe(true);
    expect(partial.scores.find((score) => score.disease === "CARDIOVASCULAR_DISEASE")?.scored).toBe(false);
  });
});
