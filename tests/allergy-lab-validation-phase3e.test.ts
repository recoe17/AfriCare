import { describe, expect, it } from "vitest";

import {
  createAllergySchema,
  listAllergiesQuerySchema,
  updateAllergySchema,
} from "@/lib/validation/allergy";
import {
  createLaboratoryResultSchema,
  listLaboratoryResultsQuerySchema,
} from "@/lib/validation/laboratory-result";

describe("Phase 3E allergy validation", () => {
  it("accepts a valid allergy", () => {
    const parsed = createAllergySchema.safeParse({
      allergen: "Penicillin",
      reaction: "Rash",
      severity: "SEVERE",
      status: "ACTIVE",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty allergen", () => {
    expect(createAllergySchema.safeParse({ allergen: "   " }).success).toBe(false);
  });

  it("rejects invalid severity/status", () => {
    expect(
      createAllergySchema.safeParse({
        allergen: "Peanuts",
        severity: "LIFE_THREATENING",
      }).success,
    ).toBe(false);
    expect(
      updateAllergySchema.safeParse({ status: "INACTIVE" }).success,
    ).toBe(false);
  });

  it("rejects empty update payloads", () => {
    expect(updateAllergySchema.safeParse({}).success).toBe(false);
  });

  it("parses allergy list defaults", () => {
    const parsed = listAllergiesQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
  });
});

describe("Phase 3E laboratory-result validation", () => {
  it("accepts a valid numeric result", () => {
    const parsed = createLaboratoryResultSchema.safeParse({
      testName: "Blood Glucose",
      numericValue: 6.2,
      unit: "mmol/L",
      resultedAt: new Date().toISOString(),
      abnormalFlag: "NORMAL",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts textual-only results", () => {
    const parsed = createLaboratoryResultSchema.safeParse({
      testName: "Malaria smear",
      textualValue: "Negative",
      resultedAt: new Date().toISOString(),
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects missing result values", () => {
    expect(
      createLaboratoryResultSchema.safeParse({
        testName: "CBC",
        resultedAt: new Date().toISOString(),
      }).success,
    ).toBe(false);
  });

  it("rejects invalid dates and empty test names", () => {
    expect(
      createLaboratoryResultSchema.safeParse({
        testName: "",
        textualValue: "ok",
        resultedAt: new Date().toISOString(),
      }).success,
    ).toBe(false);
    expect(
      createLaboratoryResultSchema.safeParse({
        testName: "CBC",
        textualValue: "ok",
        resultedAt: "not-a-date",
      }).success,
    ).toBe(false);
  });

  it("parses laboratory list defaults", () => {
    const parsed = listLaboratoryResultsQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
  });
});
