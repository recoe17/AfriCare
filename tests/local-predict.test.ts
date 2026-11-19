import { describe, expect, it } from "vitest";

import diabetesSample from "@/lib/research/evidence/diabetes-sample.json";
import hypertensionSample from "@/lib/research/evidence/hypertension-sample.json";
import cvdSample from "@/lib/research/evidence/cardiovascular_disease-sample.json";
import { predictWithBundledModel } from "@/server/integrations/local-predict";

describe("bundled research inference", () => {
  it("matches the fitted logistic regression and decision tree on prepared samples", () => {
    const diabetesLr = predictWithBundledModel(
      { model_id: "LR-DIABETES-001", features: diabetesSample },
      "diabetes",
    );
    expect(diabetesLr.risk_probability).toBeCloseTo(0.433645, 5);
    expect(diabetesLr.risk_class).toBe(0);

    const hypertensionLr = predictWithBundledModel(
      { model_id: "LR-HYPERTENSION-001", features: hypertensionSample },
      "hypertension",
    );
    expect(hypertensionLr.risk_probability).toBeCloseTo(0.291365, 5);

    const cvdLr = predictWithBundledModel(
      { model_id: "LR-CVD-001", features: cvdSample },
      "cardiovascular_disease",
    );
    expect(cvdLr.risk_probability).toBeCloseTo(0.314862, 5);

    const diabetesDt = predictWithBundledModel(
      { model_id: "DT-DIABETES-001", features: diabetesSample },
      "diabetes",
    );
    expect(diabetesDt.risk_probability).toBeCloseTo(0.324651, 5);
  });
});
