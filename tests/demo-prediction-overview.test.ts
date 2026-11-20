import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PredictionOverview } from "@/components/research/prediction-overview";
import {
  NCD_OVERVIEW_TARGET,
  attachPatternsToRegister,
  groupDemoPredictionOverview,
  ncdOverviewScorePatterns,
  positiveDiseases,
} from "@/lib/research/demo-prediction-overview";
import { summarizeIndividualScores } from "@/lib/research/individual-prediction";

function fakeRegister(count = NCD_OVERVIEW_TARGET) {
  return Array.from({ length: count }, (_, index) => ({
    code: `SYN6M-${String(index + 1).padStart(4, "0")}`,
    firstName: `First${index + 1}`,
    surname: `Surname${index + 1}`,
    sex: index % 2 === 0 ? ("FEMALE" as const) : ("MALE" as const),
  }));
}

describe("demonstration prediction overview", () => {
  it("labels 60 existing dummy records with one, two, all three, or none of the conditions", () => {
    const patterns = ncdOverviewScorePatterns();
    expect(patterns).toHaveLength(60);
    const people = attachPatternsToRegister(fakeRegister());
    expect(people[0]?.code).toBe("SYN6M-0001");
    expect(people[0]?.surname).toBe("Surname1");
    for (const person of people) {
      for (const score of Object.values(person.scores)) {
        expect(score.predictedClass).toBe(score.probability >= 0.5 ? 1 : 0);
      }
    }
    const grouped = groupDemoPredictionOverview(people);
    expect(grouped.cohortSize).toBe(60);
    expect(grouped.oneCondition).toBe(24);
    expect(grouped.twoConditions).toBe(21);
    expect(grouped.threeConditions).toBe(8);
    expect(grouped.nonePositive).toBe(7);
    expect(grouped.likely.DIABETES).toHaveLength(30);
    expect(grouped.likely.HYPERTENSION).toHaveLength(30);
    expect(grouped.likely.CARDIOVASCULAR_DISEASE).toHaveLength(30);
    expect(positiveDiseases(people[45]!)).toEqual(["DIABETES", "HYPERTENSION", "CARDIOVASCULAR_DISEASE"]);
  });

  it("does not present the board as real patients or a PoC surname list", () => {
    const html = renderToStaticMarkup(
      createElement(PredictionOverview, { people: attachPatternsToRegister(fakeRegister()).slice(0, 3) }),
    );
    expect(html).toContain("Who is classed as likely");
    expect(html).toContain("existing dummy clinic records");
    expect(html).toContain("not real patients");
    expect(html).toContain("First1 Surname1");
    expect(html).toContain("SYN6M-0001");
    expect(html).not.toContain("PoC");
    expect(html).not.toContain("POC-01");
  });

  it("summarises one person across conditions including more than one likely class", () => {
    const summary = summarizeIndividualScores([
      { disease: "DIABETES", modelId: "LR-DIABETES-001", probability: 0.81, predictedClass: 1, missingFeatures: [] },
      { disease: "HYPERTENSION", modelId: "LR-HYPERTENSION-001", probability: 0.66, predictedClass: 1, missingFeatures: [] },
      {
        disease: "CARDIOVASCULAR_DISEASE",
        modelId: "LR-CVD-001",
        probability: null,
        predictedClass: null,
        missingFeatures: ["thalach"],
      },
    ]);
    expect(summary.likelyLabels).toEqual(["Diabetes", "Hypertension"]);
    expect(summary.moreThanOne).toBe(true);
    expect(summary.skipped).toHaveLength(1);
  });
});
