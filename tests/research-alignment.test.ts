import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ResearchBriefView } from "@/components/research/research-brief";
import { RiskAssessmentResults } from "@/components/risk/risk-assessment-results";
import { SurveillanceHome } from "@/components/surveillance/surveillance-home";
import { diseasePresentationLabel } from "@/lib/presentation/disease-label";
import { canReadResearch } from "@/lib/research/access";
import { DEMONSTRATION_BANNER, isInsertedDemonstration } from "@/lib/risk/demonstration";
import { clinicianFacingRiskError } from "@/lib/risk/presentation";
import { PERMISSIONS } from "@/lib/auth/constants";
import { loadResearchBrief } from "@/server/research/brief";

describe("research objective presentation", () => {
  it("shows AI research only to accounts that can already read risk assessments", () => {
    expect(canReadResearch([PERMISSIONS.RISK_ASSESSMENT_READ])).toBe(true);
    expect(canReadResearch([PERMISSIONS.SURVEILLANCE_READ, PERMISSIONS.PATIENT_READ])).toBe(false);
    expect(canReadResearch([])).toBe(false);
  });

  it("loads held-out evidence without model files, paths, or invented metrics", () => {
    const brief = loadResearchBrief();
    const serialised = JSON.stringify(brief);
    expect(brief.models).toHaveLength(6);
    expect(brief.models.map((model) => model.modelId)).toEqual([
      "LR-DIABETES-001",
      "LR-HYPERTENSION-001",
      "LR-CVD-001",
      "DT-DIABETES-001",
      "DT-HYPERTENSION-001",
      "DT-CVD-001",
    ]);
    expect(brief.models.every((model) => model.clinicallyValidated === false)).toBe(true);
    expect(brief.threshold).toBe(0.5);
    const diabetes = brief.datasets[0];
    expect(diabetes?.rawRows).toBe(253680);
    expect(diabetes?.nTest).toBe(45895);
    expect(diabetes?.leakageExcluded).toContain("Diabetes_binary");
    const hypertension = brief.datasets[1];
    expect(hypertension?.targetColumn).toBe("HighBP");
    expect(hypertension?.leakageExcluded).toEqual(["HighBP"]);
    const cvd = brief.heldOut.find((row) => row.modelId === "LR-CVD-001");
    expect(cvd?.nTest).toBe(61);
    const diabetesLr = brief.heldOut.find((row) => row.modelId === "LR-DIABETES-001");
    expect(diabetesLr?.accuracy).toBeCloseTo(0.713781457675128, 12);
    expect(diabetesLr?.confusion.tn).toBe(27431);
    expect(brief.recommendations.find((item) => item.disease === "cardiovascular_disease")?.language).toBe(
      "no clear winner",
    );
    expect(brief.compatibility.every((item) => item.safeFullMapping === false)).toBe(true);
    expect(serialised).not.toContain(".joblib");
    expect(serialised).not.toContain("ml/data");
    expect(serialised).not.toContain("sha256");
  });

  it("renders a short lab-first page with evidence available but not dominating the first screen", () => {
    const html = renderToStaticMarkup(createElement(ResearchBriefView, { brief: loadResearchBrief() }));
    expect(html).toContain("Likely diabetes, hypertension, and heart disease");
    expect(html).toContain("Held-out scores");
    expect(html).toContain("Dataset preparation");
    expect(html).toContain("CDC/BRFSS Diabetes Health Indicators");
    expect(html).toContain("BRFSS hypertension (HighBP target)");
    expect(html).toContain("UCI Cleveland cardiovascular disease");
    expect(html).toContain("LR-DIABETES-001");
    expect(html).toContain("DT-CVD-001");
    expect(html).toContain("0.7138");
    expect(html).toContain("True negative");
    expect(html).toContain("Held-out accuracy");
    expect(html).toContain("no clear winner");
    expect(html).toContain("HighBP");
    expect(html).toContain("Safe full mapping: no");
    expect(html).toContain("Local clinical validation in Zimbabwe has not been performed");
    expect(html).toContain("Confusion matrices");
    expect(html).not.toContain(".joblib");
  });

  it("explains a missing-feature stop and labels inserted demonstration data", () => {
    const message = clinicianFacingRiskError({
      status: 422,
      code: "RISK_MISSING_FEATURES",
      details: { modelId: "LR-DIABETES-001", missingFeatures: ["Smoker"] },
    });
    expect(message).toContain("no prediction was generated");
    expect(message).toContain("no assessment was saved");
    expect(message).toContain("not filled in");

    const sample = {
      notes: "DEMONSTRATION ONLY. This stored result was inserted so the screen can show a completed estimate. It was not calculated from this patient's chart.",
      predictions: [{ modelVersion: "demonstration" }],
    };
    expect(isInsertedDemonstration(sample)).toBe(true);
    expect(isInsertedDemonstration({ notes: null, predictions: [{ modelVersion: "0.1.0-phase4c-baseline" }] })).toBe(false);

    const html = renderToStaticMarkup(
      createElement(RiskAssessmentResults, {
        assessment: {
          id: "demo",
          patientId: "patient",
          encounterId: null,
          assessedAt: "2026-10-16T00:00:00.000Z",
          status: "COMPLETED",
          diseases: ["DIABETES"],
          notes: sample.notes,
          predictions: [
            {
              id: "prediction",
              disease: "DIABETES",
              algorithm: "LOGISTIC_REGRESSION",
              modelName: "LR-DIABETES-001",
              modelVersion: "demonstration",
              riskClassification: "HIGH",
              probabilityScore: 0.72,
              predictedAt: "2026-10-16T00:00:00.000Z",
            },
          ],
        },
      }),
    );
    expect(html).toContain(DEMONSTRATION_BANNER);
    expect(html).toContain("not a successful live prediction");
    expect(html).toContain("0.7200");
  });

  it("shows readable surveillance disease names without changing the stored option values", () => {
    expect(diseasePresentationLabel("CHOLERA")).toBe("Cholera");
    expect(diseasePresentationLabel("TYPHOID")).toBe("Typhoid");
    const html = renderToStaticMarkup(
      createElement(SurveillanceHome, { canCreate: false, facilities: [] }),
    );
    expect(html).toContain("Cholera · District");
    expect(html).toContain("Typhoid · Province");
    expect(html).toContain("value=\"CHOLERA\"");
    expect(html).not.toContain("CHOLERA · DISTRICT");
  });
});
