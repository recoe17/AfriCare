import { describe, expect, it } from "vitest";

import { calculateBmi } from "@/lib/vitals/bmi";
import {
  clinicalWarnings,
  createVitalSignSchema,
  listVitalsQuerySchema,
} from "@/lib/validation/vital-sign";

describe("Phase 3C BMI calculation", () => {
  it("calculates BMI from height cm and weight kg", () => {
    expect(calculateBmi(170, 70)).toBe(24.22);
  });

  it("returns null when height or weight is missing", () => {
    expect(calculateBmi(null, 70)).toBeNull();
    expect(calculateBmi(170, null)).toBeNull();
    expect(calculateBmi(undefined, undefined)).toBeNull();
  });

  it("returns null for zero or negative height/weight", () => {
    expect(calculateBmi(0, 70)).toBeNull();
    expect(calculateBmi(170, 0)).toBeNull();
    expect(calculateBmi(-170, 70)).toBeNull();
    expect(calculateBmi(170, -70)).toBeNull();
  });
});

describe("Phase 3C vital-sign validation", () => {
  const base = {
    encounterId: "11111111-1111-4111-8111-111111111111",
  };

  it("accepts a valid complete observation", () => {
    const parsed = createVitalSignSchema.safeParse({
      ...base,
      recordedAt: new Date().toISOString(),
      systolicBp: 120,
      diastolicBp: 80,
      heartRate: 72,
      respiratoryRate: 16,
      temperatureC: 36.8,
      oxygenSaturation: 98,
      heightCm: 170,
      weightKg: 70,
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts a valid partial observation", () => {
    const parsed = createVitalSignSchema.safeParse({
      ...base,
      heartRate: 88,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty observation", () => {
    const parsed = createVitalSignSchema.safeParse({ ...base });
    expect(parsed.success).toBe(false);
  });

  it("rejects negative weight and height", () => {
    expect(
      createVitalSignSchema.safeParse({ ...base, weightKg: -1 }).success,
    ).toBe(false);
    expect(
      createVitalSignSchema.safeParse({ ...base, heightCm: -10 }).success,
    ).toBe(false);
  });

  it("rejects invalid oxygen saturation", () => {
    expect(
      createVitalSignSchema.safeParse({ ...base, oxygenSaturation: 101 }).success,
    ).toBe(false);
    expect(
      createVitalSignSchema.safeParse({ ...base, oxygenSaturation: -1 }).success,
    ).toBe(false);
  });

  it("rejects invalid blood pressure combinations", () => {
    expect(
      createVitalSignSchema.safeParse({
        ...base,
        systolicBp: 80,
        diastolicBp: 120,
      }).success,
    ).toBe(false);
    expect(
      createVitalSignSchema.safeParse({ ...base, systolicBp: 120 }).success,
    ).toBe(false);
    expect(
      createVitalSignSchema.safeParse({ ...base, systolicBp: -10, diastolicBp: 80 }).success,
    ).toBe(false);
  });

  it("rejects invalid temperature, heart rate, and respiratory rate", () => {
    expect(
      createVitalSignSchema.safeParse({ ...base, temperatureC: 50 }).success,
    ).toBe(false);
    expect(
      createVitalSignSchema.safeParse({ ...base, heartRate: -5 }).success,
    ).toBe(false);
    expect(
      createVitalSignSchema.safeParse({ ...base, respiratoryRate: 0 }).success,
    ).toBe(false);
  });

  it("rejects client-supplied BMI", () => {
    const parsed = createVitalSignSchema.safeParse({
      ...base,
      heartRate: 70,
      bmi: 22.5,
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects malformed timestamps", () => {
    const parsed = createVitalSignSchema.safeParse({
      ...base,
      heartRate: 70,
      recordedAt: "not-a-date",
    });
    expect(parsed.success).toBe(false);
  });

  it("parses list query defaults", () => {
    const parsed = listVitalsQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.page).toBe(1);
      expect(parsed.data.pageSize).toBe(20);
    }
  });

  it("emits clinical warnings for unusual but valid values", () => {
    const warnings = clinicalWarnings({
      systolicBp: 210,
      diastolicBp: 110,
      heartRate: 40,
      temperatureC: 34.5,
      oxygenSaturation: 88,
    });
    expect(warnings.length).toBeGreaterThan(0);
  });
});
