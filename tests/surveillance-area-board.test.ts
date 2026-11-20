import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { groupSurveillanceAreas, SurveillanceAreaBoard } from "@/components/surveillance/area-board";

describe("surveillance area board", () => {
  it("groups stored cases by district without inventing counts", () => {
    const cards = groupSurveillanceAreas(
      [
        { disease: "CHOLERA", district: "Harare Central", province: "Harare", eligibleCount: 12, recordedCount: 14 },
        { disease: "TYPHOID", district: "Harare Central", province: "Harare", eligibleCount: 4, recordedCount: 4 },
        { disease: "CHOLERA", district: "Harare East Demonstration", province: "Harare", eligibleCount: 3, recordedCount: 3 },
      ],
      [
        {
          disease: "CHOLERA",
          status: "ACTIVE",
          district: { name: "Harare Central" },
          province: { name: "Harare" },
        },
      ],
      [
        {
          disease: "CHOLERA",
          status: "CLOSED",
          caseClassification: "CONFIRMED",
          district: { name: "Harare Central" },
        },
        {
          disease: "CHOLERA",
          status: "OPEN",
          caseClassification: "SUSPECTED",
          district: { name: "Harare Central" },
        },
      ],
    );
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      district: "Harare Central",
      choleraEligible: 12,
      typhoidEligible: 4,
      choleraClosed: 1,
      activeSignals: ["Cholera"],
    });
    expect(cards[1]?.choleraEligible).toBe(3);
    expect(cards[1]?.activeSignals).toEqual([]);
  });

  it("renders an area board as monitoring of reported cases, not a national map", () => {
    const html = renderToStaticMarkup(
      createElement(SurveillanceAreaBoard, {
        rows: [{ disease: "CHOLERA", district: "Harare Central", province: "Harare", eligibleCount: 8, recordedCount: 8 }],
        alerts: [],
      }),
    );
    expect(html).toContain("Cholera and typhoid by district");
    expect(html).toContain("Harare Central");
    expect(html).toContain("not a national GIS map");
    expect(html).toContain("Cholera");
    expect(html).toContain("Typhoid");
    expect(html).toContain("Closed files");
  });
});
