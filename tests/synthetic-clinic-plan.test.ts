import { describe, expect, it } from "vitest";

import { assertSyntheticSeedAllowed, describeDatabase } from "../prisma/synthetic-clinic-guards";
import { buildSyntheticPlan, fictionalPatientName, planSummary } from "../prisma/synthetic-clinic-plan";

describe("synthetic clinic plan", () => {
  const plan = buildSyntheticPlan();
  const summary = planSummary(plan);

  it("keeps the six-month volumes and repeats exactly", () => {
    expect(summary).toMatchObject({
      patients: 180,
      encounters: 320,
      diagnoses: 300,
      vitals: 280,
      laboratories: 150,
      medications: 240,
      cholera: 36,
      typhoid: 42,
    });
    expect(planSummary(buildSyntheticPlan())).toEqual(summary);
  });

  it("uses fictional facility numbers and leaves national IDs unused", () => {
    expect(plan.patients.every((patient) => patient.mrn.startsWith("SYN6M-"))).toBe(true);
    expect(new Set(plan.patients.map((patient) => patient.mrn)).size).toBe(180);
    expect(JSON.stringify(plan).includes("NATIONAL_ID")).toBe(false);
  });

  it("assigns varied deterministic fictional names without clustering one surname", () => {
    expect(fictionalPatientName(0)).toEqual(fictionalPatientName(0));
    expect(fictionalPatientName(0)).not.toEqual(fictionalPatientName(1));
    expect(plan.patients.map((patient) => fictionalPatientName(patient.slot))).toEqual(
      plan.patients.map((patient) => ({ firstName: patient.firstName, surname: patient.surname })),
    );

    const fullNames = plan.patients.map((patient) => `${patient.firstName} ${patient.surname}`);
    expect(new Set(fullNames).size).toBe(180);

    const surnames = plan.patients.map((patient) => patient.surname);
    expect(new Set(surnames).size).toBe(60);
    for (let index = 1; index < plan.patients.length; index += 1) {
      expect(plan.patients[index]?.surname).not.toBe(plan.patients[index - 1]?.surname);
    }

    const surnameCounts = new Map<string, number>();
    for (const surname of surnames) {
      surnameCounts.set(surname, (surnameCounts.get(surname) ?? 0) + 1);
    }
    expect(Math.max(...surnameCounts.values())).toBeLessThanOrEqual(6);
    expect(surnameCounts.get("Dube") ?? 0).toBeLessThanOrEqual(6);

    const expectedExamples = ["Moyo", "Ndlovu", "Muchengeti", "Chikowore", "Mupfumi", "Sibanda", "Mlambo", "Zhou", "Mutsvangwa", "Nyathi", "Chari"];
    for (const surname of expectedExamples) {
      expect(surnames).toContain(surname);
    }
  });

  it("places every clinical series in each month and keeps discarded cases out of the eligible count", () => {
    for (const month of ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09"]) {
      expect(plan.patients.some((row) => row.registeredOn.startsWith(month))).toBe(true);
      expect(plan.encounters.some((row) => row.at.startsWith(month))).toBe(true);
    }
    expect(summary.choleraEligible).toBe(33);
    expect(summary.typhoidEligible).toBe(39);
    expect(summary.choleraEligible).toBeLessThan(summary.cholera);
    expect(summary.visitsWithoutComplaint).toBeGreaterThan(0);
    expect(summary.visitsWithoutVitals).toBeGreaterThan(0);
    expect(summary.visitsWithoutDiagnosis).toBeGreaterThan(0);
    expect(summary.vitalsMissingBp).toBeGreaterThan(0);
    expect(summary.diagnosesMissingCode).toBeGreaterThan(0);
    expect(summary.medicationsMissingDosage).toBeGreaterThan(0);
  });
});

describe("synthetic clinic seed safeguards", () => {
  it("describes a local africare database URL", () => {
    expect(describeDatabase("postgresql://africare:secret@localhost:5432/africare")).toEqual({
      host: "localhost",
      database: "africare",
    });
    expect(describeDatabase("not-a-url")).toBeNull();
  });

  it("allows only the confirmed local development database", () => {
    expect(() =>
      assertSyntheticSeedAllowed({
        CONFIRM_SYNTHETIC_SEED: "AFRI-DEMO-01",
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://africare:secret@127.0.0.1:5432/africare",
      }),
    ).not.toThrow();

    expect(() =>
      assertSyntheticSeedAllowed({
        CONFIRM_SYNTHETIC_SEED: "wrong",
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://africare:secret@localhost:5432/africare",
      }),
    ).toThrow(/CONFIRM_SYNTHETIC_SEED/);

    expect(() =>
      assertSyntheticSeedAllowed({
        CONFIRM_SYNTHETIC_SEED: "AFRI-DEMO-01",
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://africare:secret@localhost:5432/africare",
      }),
    ).toThrow(/production/);

    expect(() =>
      assertSyntheticSeedAllowed({
        CONFIRM_SYNTHETIC_SEED: "AFRI-DEMO-01",
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://africare:secret@example.com:5432/africare",
      }),
    ).toThrow(/local development database/);

    expect(() =>
      assertSyntheticSeedAllowed({
        CONFIRM_SYNTHETIC_SEED: "AFRI-DEMO-01",
        CONFIRM_CLOUD_DEMO: "AFRI-DEMO-CLOUD",
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://africare:secret@ep-demo-pooler.c-10.eu-central-1.aws.neon.tech/africare?sslmode=require",
      }),
    ).not.toThrow();
  });
});
