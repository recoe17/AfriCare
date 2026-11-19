import { describe, expect, it } from "vitest";

import { assertMultiClinicSeedAllowed, describeDatabase } from "../prisma/multi-clinic-guards";
import {
  MULTI_CLINIC_CONFIRM,
  MULTI_CLINIC_FACILITY_PLANS,
  MULTI_CLINIC_MARKER,
  MULTI_CLINIC_RANGE_END,
  MULTI_CLINIC_RANGE_START,
  buildMultiClinicPlan,
  companionFacilityIdsForCleanup,
  multiClinicPlanSummary,
} from "../prisma/multi-clinic-plan";
import { buildSyntheticPlan } from "../prisma/synthetic-clinic-plan";

describe("multi-clinic companion plan", () => {
  const plan = buildMultiClinicPlan();
  const summary = multiClinicPlanSummary(plan);

  it("keeps deterministic volumes and never targets AFRI-DEMO-01 or SYN6M markers", () => {
    expect(summary.patients).toBe(54);
    expect(summary.encounters).toBe(108);
    expect(summary.cholera).toBe(19);
    expect(summary.typhoid).toBe(24);
    expect(summary.choleraEligible).toBe(16);
    expect(summary.typhoidEligible).toBe(20);
    expect(summary.range).toEqual({ from: MULTI_CLINIC_RANGE_START, to: MULTI_CLINIC_RANGE_END });
    expect(summary.marker).toBe("SYNMC");
    expect(multiClinicPlanSummary(buildMultiClinicPlan())).toEqual(summary);
    expect(plan.patients.every((patient) => patient.mrn.startsWith(`${MULTI_CLINIC_MARKER}-`))).toBe(true);
    expect(plan.patients.some((patient) => patient.mrn.startsWith("SYN6M-"))).toBe(false);
    expect(plan.patients.map((patient) => patient.facilityCode as string)).not.toContain("AFRI-DEMO-01");
    expect(JSON.stringify(plan).includes("NATIONAL_ID")).toBe(false);
  });

  it("distributes records across all five companion clinics and both districts", () => {
    expect(summary.byFacility).toHaveLength(5);
    for (const facility of MULTI_CLINIC_FACILITY_PLANS) {
      const row = summary.byFacility.find((item) => item.code === facility.code);
      expect(row).toMatchObject({
        code: facility.code,
        districtCode: facility.districtCode,
        patients: facility.patients,
        encounters: facility.encounters,
        cholera: facility.cholera,
        typhoid: facility.typhoid,
      });
    }
    const central = summary.byFacility.filter((row) => row.districtCode === "HRE-CEN");
    const east = summary.byFacility.filter((row) => row.districtCode === "HRE-EAST");
    expect(central).toHaveLength(3);
    expect(east).toHaveLength(2);
    expect(east.reduce((sum, row) => sum + row.patients, 0)).toBe(24);
    expect(central.reduce((sum, row) => sum + row.patients, 0)).toBe(30);
  });

  it("keeps referential links inside each facility and excludes discarded cases from eligibility", () => {
    for (const encounter of plan.encounters) {
      const patient = plan.patients.find((row) => row.globalSlot === encounter.patientGlobalSlot);
      expect(patient?.facilityCode).toBe(encounter.facilityCode);
    }
    for (const item of plan.cases) {
      const patient = plan.patients.find((row) => row.globalSlot === item.patientGlobalSlot);
      expect(patient?.facilityCode).toBe(item.facilityCode);
      expect(item.reportDate >= MULTI_CLINIC_RANGE_START).toBe(true);
      expect(item.reportDate <= MULTI_CLINIC_RANGE_END).toBe(true);
    }
    for (const diagnosis of plan.diagnoses) {
      expect(plan.encounters.some((row) => row.index === diagnosis.encounterIndex)).toBe(true);
    }
    expect(summary.choleraEligible).toBeLessThan(summary.cholera);
    expect(summary.typhoidEligible).toBeLessThan(summary.typhoid);
    expect(summary.visitsWithoutComplaint).toBeGreaterThan(0);
    expect(summary.visitsWithoutVitals).toBeGreaterThan(0);
    expect(summary.visitsWithoutDiagnosis).toBeGreaterThan(0);
  });

  it("assigns varied deterministic fictional names and unique phones/MRNs", () => {
    const fullNames = plan.patients.map((patient) => `${patient.firstName} ${patient.surname}`);
    expect(new Set(fullNames).size).toBe(plan.patients.length);
    expect(new Set(plan.patients.map((patient) => patient.phone)).size).toBe(plan.patients.length);
    expect(new Set(plan.patients.map((patient) => patient.mrn)).size).toBe(plan.patients.length);

    const syn6m = buildSyntheticPlan();
    const syn6mNames = new Set(syn6m.patients.map((patient) => `${patient.firstName} ${patient.surname}`));
    const overlap = fullNames.filter((name) => syn6mNames.has(name));
    expect(overlap.length).toBe(0);

    for (let index = 1; index < plan.patients.length; index += 1) {
      expect(plan.patients[index]?.surname).not.toBe(plan.patients[index - 1]?.surname);
    }
  });

  it("documents marker-scoped cleanup boundaries against the SYN6M host", () => {
    expect(MULTI_CLINIC_MARKER).not.toBe("SYN6M");
    expect(MULTI_CLINIC_CONFIRM).toBe("AFRI-DEMO-MULTI");
    expect(MULTI_CLINIC_FACILITY_PLANS.map((facility) => facility.code)).toEqual([
      "AFRI-DEMO-02",
      "AFRI-DEMO-03",
      "AFRI-DEMO-04",
      "AFRI-DEMO-05",
      "AFRI-DEMO-06",
    ]);
  });

  it("builds cleanup facility filters from UUIDs and rejects facility codes", () => {
    const facilities = new Map([
      [
        "AFRI-DEMO-02",
        {
          id: "7e8ec06a-cba9-4f20-abd8-8f73cb74aaf6",
          code: "AFRI-DEMO-02",
        },
      ],
      [
        "AFRI-DEMO-05",
        {
          id: "b3b39516-30f9-40e4-8562-c8adceb38d42",
          code: "AFRI-DEMO-05",
        },
      ],
    ]);

    expect(companionFacilityIdsForCleanup(facilities.values())).toEqual([
      "7e8ec06a-cba9-4f20-abd8-8f73cb74aaf6",
      "b3b39516-30f9-40e4-8562-c8adceb38d42",
    ]);

    // Regression: Map.keys() are facility codes and must never enter UUID columns.
    expect(() => companionFacilityIdsForCleanup([...facilities.keys()].map((code) => ({ id: code })))).toThrow(
      /facility UUID/,
    );
    expect(() => companionFacilityIdsForCleanup([{ id: "AFRI-DEMO-02", code: "AFRI-DEMO-02" }])).toThrow(
      /AFRI-DEMO-02/,
    );
  });
});

describe("multi-clinic seed safeguards", () => {
  it("reuses local database URL parsing", () => {
    expect(describeDatabase("postgresql://africare:secret@localhost:5432/africare")).toEqual({
      host: "localhost",
      database: "africare",
    });
  });

  it("allows only the confirmed local multi-clinic companion seed", () => {
    expect(() =>
      assertMultiClinicSeedAllowed({
        CONFIRM_MULTI_CLINIC_SEED: MULTI_CLINIC_CONFIRM,
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://africare:secret@127.0.0.1:5432/africare",
      }),
    ).not.toThrow();

    expect(() =>
      assertMultiClinicSeedAllowed({
        CONFIRM_MULTI_CLINIC_SEED: "AFRI-DEMO-01",
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://africare:secret@localhost:5432/africare",
      }),
    ).toThrow(/CONFIRM_MULTI_CLINIC_SEED/);

    expect(() =>
      assertMultiClinicSeedAllowed({
        CONFIRM_MULTI_CLINIC_SEED: MULTI_CLINIC_CONFIRM,
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://africare:secret@localhost:5432/africare",
      }),
    ).toThrow(/production/);

    expect(() =>
      assertMultiClinicSeedAllowed({
        CONFIRM_MULTI_CLINIC_SEED: MULTI_CLINIC_CONFIRM,
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://africare:secret@example.com:5432/africare",
      }),
    ).toThrow(/local development database/);

    expect(() =>
      assertMultiClinicSeedAllowed({
        CONFIRM_MULTI_CLINIC_SEED: MULTI_CLINIC_CONFIRM,
        CONFIRM_CLOUD_DEMO: "AFRI-DEMO-CLOUD",
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://africare:secret@ep-demo-pooler.c-10.eu-central-1.aws.neon.tech/africare?sslmode=require",
      }),
    ).not.toThrow();
  });
});
