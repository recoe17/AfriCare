import { describe, expect, it } from "vitest";

import {
  isCompleteResearchCodedSnapshot,
  sampleResearchCodedValues,
  snapshotFromEnteredValues,
} from "@/lib/risk/research-coded-snapshot";

describe("research-coded snapshot", () => {
  it("accepts a complete sample vector and rejects a missing field", () => {
    const complete = snapshotFromEnteredValues(sampleResearchCodedValues());
    expect(complete).not.toBeNull();
    expect(isCompleteResearchCodedSnapshot(complete)).toBe(true);

    const incomplete = snapshotFromEnteredValues({ ...sampleResearchCodedValues(), BMI: "" });
    expect(incomplete).toBeNull();
  });
});
