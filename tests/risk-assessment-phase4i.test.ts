import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RiskAssessmentResults } from "@/components/risk/risk-assessment-results";
import {
  FORBIDDEN_CLIENT_FIELDS,
  assessmentReadRequest,
  buildRiskAssessmentRequest,
  clinicianFacingRiskError,
  formatProbabilityPercent,
  historyRequest,
  validateDiseaseSelection,
} from "@/lib/risk/presentation";

describe("Phase 4I risk assessment UI contract", () => {
  it("accepts 1 and 3 diseases and rejects 0, more than 3, and duplicates", () => {
    expect(validateDiseaseSelection({ diseases: ["DIABETES"], cvdModels: [] }).ok).toBe(true);
    expect(
      validateDiseaseSelection({
        diseases: ["DIABETES", "HYPERTENSION", "CARDIOVASCULAR_DISEASE"],
        cvdModels: ["LR-CVD-001"],
      }).ok,
    ).toBe(true);
    expect(validateDiseaseSelection({ diseases: [], cvdModels: [] }).ok).toBe(false);
    expect(
      validateDiseaseSelection({
        diseases: ["DIABETES", "HYPERTENSION", "CARDIOVASCULAR_DISEASE", "DIABETES"],
        cvdModels: ["LR-CVD-001"],
      }).ok,
    ).toBe(false);
    expect(
      validateDiseaseSelection({
        diseases: ["DIABETES", "DIABETES"],
        cvdModels: [],
      }).ok,
    ).toBe(false);
  });

  it("defaults diabetes and hypertension on the server and requires an explicit CVD model", () => {
    const diabetes = buildRiskAssessmentRequest({
      patientId: "11111111-1111-1111-1111-111111111111",
      diseases: ["DIABETES", "HYPERTENSION"],
      cvdModels: [],
      idempotencyKey: "22222222-2222-2222-2222-222222222222",
    });
    expect(diabetes.models).toBeUndefined();

    const missingCvd = validateDiseaseSelection({
      diseases: ["CARDIOVASCULAR_DISEASE"],
      cvdModels: [],
    });
    expect(missingCvd.ok).toBe(false);

    const cvd = buildRiskAssessmentRequest({
      patientId: "11111111-1111-1111-1111-111111111111",
      diseases: ["CARDIOVASCULAR_DISEASE"],
      cvdModels: ["DT-CVD-001"],
      idempotencyKey: "22222222-2222-2222-2222-222222222222",
    });
    expect(cvd.models).toEqual({ CARDIOVASCULAR_DISEASE: ["DT-CVD-001"] });
  });

  it("never puts features, probability, classification, threshold, or model paths in the request", () => {
    const body = buildRiskAssessmentRequest({
      patientId: "11111111-1111-1111-1111-111111111111",
      encounterId: "33333333-3333-3333-3333-333333333333",
      diseases: ["DIABETES", "CARDIOVASCULAR_DISEASE"],
      cvdModels: ["LR-CVD-001", "DT-CVD-001"],
      idempotencyKey: "22222222-2222-2222-2222-222222222222",
    });
    const serialized = JSON.stringify(body);
    for (const field of FORBIDDEN_CLIENT_FIELDS) {
      expect(serialized.includes(`"${field}"`)).toBe(false);
    }
    expect(Object.keys(body).sort()).toEqual(
      ["diseases", "encounterId", "idempotencyKey", "models", "patientId"].sort(),
    );
    expect(serialized.includes("facilityId")).toBe(false);
  });

  it("reuses one idempotency key for a duplicate submission of the same request", () => {
    const key = "22222222-2222-2222-2222-222222222222";
    const first = buildRiskAssessmentRequest({
      patientId: "11111111-1111-1111-1111-111111111111",
      diseases: ["DIABETES"],
      cvdModels: [],
      idempotencyKey: key,
    });
    const second = buildRiskAssessmentRequest({
      patientId: "11111111-1111-1111-1111-111111111111",
      diseases: ["DIABETES"],
      cvdModels: [],
      idempotencyKey: key,
    });
    expect(second).toEqual(first);
  });

  it("renders model id, probability, classification, and the clinical boundary", () => {
    const html = renderToStaticMarkup(
      createElement(RiskAssessmentResults, {
        assessment: {
          id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          patientId: "11111111-1111-1111-1111-111111111111",
          encounterId: null,
          assessedAt: "2026-10-08T10:00:00.000Z",
          status: "COMPLETED",
          diseases: ["DIABETES", "CARDIOVASCULAR_DISEASE"],
          clinicalDisclaimer:
            "These results are model-estimated risk classifications and are not a confirmed medical diagnosis or a substitute for clinical judgment.",
          predictions: [
            {
              id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
              disease: "DIABETES",
              algorithm: "LOGISTIC_REGRESSION",
              modelName: "LR-DIABETES-001",
              modelVersion: "1",
              riskClassification: "HIGH",
              probabilityScore: 0.72,
              predictedAt: "2026-10-08T10:00:00.000Z",
            },
            {
              id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
              disease: "CARDIOVASCULAR_DISEASE",
              algorithm: "DECISION_TREE",
              modelName: "DT-CVD-001",
              modelVersion: "1",
              riskClassification: "LOW",
              probabilityScore: 0.2,
              predictedAt: "2026-10-08T10:00:00.000Z",
            },
          ],
        },
      }),
    );

    expect(html).toContain("LR-DIABETES-001");
    expect(html).toContain("DT-CVD-001");
    expect(html).toContain("Logistic Regression");
    expect(html).toContain("Decision Tree");
    expect(html).toContain(formatProbabilityPercent(0.72));
    expect(html).toContain("High");
    expect(html).toContain("Low");
    expect(html).toContain("not a confirmed medical diagnosis");
    expect(html).toContain("no established default model");
    expect(html).toContain("does not rerun the model");
    expect(html).not.toContain("AI Diagnosis");
    expect(html).toContain("does not provide feature-importance");
    expect(html).not.toContain("SHAP");
    expect(html).toContain("not clinically validated");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<button");
  });

  it("explains missing features without inventing values", () => {
    const message = clinicianFacingRiskError({
      status: 422,
      code: "RISK_MISSING_FEATURES",
      details: { modelId: "LR-DIABETES-001", missingFeatures: ["HighBP", "BMI"] },
    });
    expect(message).toContain("Required clinical information is missing");
    expect(message).toContain("HighBP");
    expect(message).toContain("BMI");
    expect(message).toContain("not filled in");
    expect(message).not.toMatch(/\b0\b|\bfalse\b|average/i);
  });

  it("maps authorization and service failures without internal details", () => {
    expect(clinicianFacingRiskError({ status: 401 }).toLowerCase()).toContain("session");
    expect(clinicianFacingRiskError({ status: 403 }).toLowerCase()).toContain("permission");
    expect(clinicianFacingRiskError({ status: 404 })).toContain("could not be found");
    expect(clinicianFacingRiskError({ status: 409 })).toContain("conflicts");
    expect(clinicianFacingRiskError({ status: 503, code: "RISK_ML_SERVICE_UNAVAILABLE" })).toContain(
      "unavailable",
    );
    const leaked = clinicianFacingRiskError({
      status: 500,
      message: "Error: secret token sk-live at /models/LR.joblib",
    });
    expect(leaked).not.toContain("sk-live");
    expect(leaked).not.toContain(".joblib");
  });

  it("reads history and a single assessment without rerunning inference", () => {
    expect(historyRequest("patient-1")).toEqual({
      method: "GET",
      path: "/api/v1/patients/patient-1/risk-assessments?pageSize=20",
    });
    expect(assessmentReadRequest("assessment-1")).toEqual({
      method: "GET",
      path: "/api/v1/risk-assessments/assessment-1",
    });
  });
});
