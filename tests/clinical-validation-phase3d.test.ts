import { describe, expect, it } from "vitest";

import { createDiagnosisSchema, listDiagnosesQuerySchema } from "@/lib/validation/diagnosis";
import {
  createMedicationSchema,
  listMedicationsQuerySchema,
  updateMedicationStatusSchema,
} from "@/lib/validation/medication";

describe("Phase 3D diagnosis validation", () => {
  it("accepts a valid diagnosis", () => {
    const parsed = createDiagnosisSchema.safeParse({
      diagnosisName: "Essential hypertension",
      diagnosisCode: "I10",
      diagnosisType: "CONFIRMED",
      diagnosedAt: "2026-09-01",
      notes: "Clinician assessment",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty diagnosis name", () => {
    expect(
      createDiagnosisSchema.safeParse({
        diagnosisName: "   ",
        diagnosedAt: "2026-09-01",
      }).success,
    ).toBe(false);
  });

  it("rejects invalid diagnosis type", () => {
    expect(
      createDiagnosisSchema.safeParse({
        diagnosisName: "Hypertension",
        diagnosedAt: "2026-09-01",
        diagnosisType: "PRIMARY",
      }).success,
    ).toBe(false);
  });

  it("rejects malformed dates and oversized names", () => {
    expect(
      createDiagnosisSchema.safeParse({
        diagnosisName: "Hypertension",
        diagnosedAt: "01-09-2026",
      }).success,
    ).toBe(false);
    expect(
      createDiagnosisSchema.safeParse({
        diagnosisName: "x".repeat(300),
        diagnosedAt: "2026-09-01",
      }).success,
    ).toBe(false);
  });

  it("parses list query defaults", () => {
    const parsed = listDiagnosesQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.page).toBe(1);
      expect(parsed.data.pageSize).toBe(20);
    }
  });
});

describe("Phase 3D medication validation", () => {
  it("accepts a valid medication", () => {
    const parsed = createMedicationSchema.safeParse({
      medicationName: "Amlodipine",
      dosage: "5 mg",
      route: "oral",
      frequency: "once daily",
      durationText: "30 days",
      startDate: "2026-09-01",
      endDate: "2026-10-01",
      status: "ACTIVE",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects missing medication name", () => {
    expect(createMedicationSchema.safeParse({ medicationName: "" }).success).toBe(false);
  });

  it("rejects end date before start date", () => {
    expect(
      createMedicationSchema.safeParse({
        medicationName: "Metformin",
        startDate: "2026-09-10",
        endDate: "2026-09-01",
      }).success,
    ).toBe(false);
  });

  it("rejects invalid status", () => {
    expect(
      createMedicationSchema.safeParse({
        medicationName: "Metformin",
        status: "DISCONTINUED",
      }).success,
    ).toBe(false);
    expect(updateMedicationStatusSchema.safeParse({ status: "ACTIVE" }).success).toBe(true);
  });

  it("parses medication list query defaults", () => {
    const parsed = listMedicationsQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
  });
});
