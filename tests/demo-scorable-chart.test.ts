import { describe, expect, it } from "vitest";

import {
  DEMO_SCORABLE_MRN,
  demoResearchFeaturesFor,
  demoResearchFeaturesForModel,
  isDemoScorableChart,
} from "@/lib/risk/demo-scorable-chart";
import { RESEARCH_FEATURES } from "@/lib/risk/model-policy";

describe("demonstration scorable chart", () => {
  it("recognises the demonstration MRN and supplies a complete vector per model family", () => {
    expect(isDemoScorableChart([DEMO_SCORABLE_MRN])).toBe(true);
    expect(isDemoScorableChart(["DEMO-CHART-010"])).toBe(true);
    expect(isDemoScorableChart(["DEMO-SCORE-001"])).toBe(false);
    expect(isDemoScorableChart(["OTHER"])).toBe(false);

    for (const disease of Object.keys(RESEARCH_FEATURES) as Array<keyof typeof RESEARCH_FEATURES>) {
      const features = demoResearchFeaturesFor(disease);
      expect(features).not.toBeNull();
      expect(Object.keys(features ?? {}).sort()).toEqual([...RESEARCH_FEATURES[disease]].sort());
    }

    expect(demoResearchFeaturesForModel("LR-DIABETES-001")?.BMI).toBe(27);
    expect(demoResearchFeaturesForModel("DT-HYPERTENSION-001")?.Diabetes_binary).toBe(0);
    expect(demoResearchFeaturesForModel("LR-CVD-001")?.thalach).toBe(182);
  });
});
