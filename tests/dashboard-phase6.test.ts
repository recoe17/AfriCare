import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DashboardHome } from "@/components/dashboard/dashboard-home";

import { GET as dashboardRoute } from "@/app/api/v1/dashboard/route";
import { GET as exportRoute } from "@/app/api/v1/dashboard/export/route";
import { defaultDashboardPeriod, detectedDuringPeriod, inclusiveDayCount, overviewDashboardPeriod, parseUtcDay } from "@/lib/dashboard/period";
import { bucketByMonth } from "@/lib/dashboard/series";
import { completenessNote } from "@/lib/dashboard/completeness";
import { resolveDashboardFacilities, uniqueDistricts } from "@/lib/dashboard/scope";
import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { DashboardServiceError } from "@/server/domain/dashboard-errors";
import { bucketCaseMonths } from "@/server/repositories/dashboard.repository";

describe("Phase 6 dashboard rules", () => {
  it("rejects an out-of-scope facility or district", () => {
    const facilities = [
      {
        id: "fac-a",
        code: "A",
        name: "A",
        districtId: "dist-a",
        districtCode: "HRE-CEN",
        districtName: "Harare Central",
        provinceId: "prov-a",
      },
    ];
    expect(() => resolveDashboardFacilities(facilities, { facilityId: "fac-b" })).toThrow(DashboardServiceError);
    try {
      resolveDashboardFacilities(facilities, { districtId: "dist-b" });
    } catch (error) {
      expect(error).toBeInstanceOf(DashboardServiceError);
      expect((error as DashboardServiceError).status).toBe(404);
    }
  });

  it("lists unique districts from assigned facilities for multi-clinic filters", () => {
    const districts = uniqueDistricts([
      {
        id: "fac-1",
        code: "AFRI-DEMO-01",
        name: "AfriCare Demo Clinic",
        districtId: "cen",
        districtCode: "HRE-CEN",
        districtName: "Harare Central",
        provinceId: "har",
      },
      {
        id: "fac-5",
        code: "AFRI-DEMO-05",
        name: "Riverside Demonstration Polyclinic",
        districtId: "east",
        districtCode: "HRE-EAST",
        districtName: "Harare East Demonstration",
        provinceId: "har",
      },
      {
        id: "fac-2",
        code: "AFRI-DEMO-02",
        name: "AfriCare Second Clinic",
        districtId: "cen",
        districtCode: "HRE-CEN",
        districtName: "Harare Central",
        provinceId: "har",
      },
    ]);
    expect(districts).toEqual([
      { id: "cen", code: "HRE-CEN", name: "Harare Central" },
      { id: "east", code: "HRE-EAST", name: "Harare East Demonstration" },
    ]);
  });

  it("keeps an inclusive date span and excludes discarded cases from trends", () => {
    const from = parseUtcDay("2026-06-01");
    const to = parseUtcDay("2026-06-30");
    expect(from && to && inclusiveDayCount(from, to)).toBe(30);
    const trends = bucketCaseMonths([
      { disease: "CHOLERA", caseClassification: "SUSPECTED", reportDate: new Date("2026-06-15T00:00:00.000Z"), _count: { _all: 2 } },
      { disease: "CHOLERA", caseClassification: "DISCARDED", reportDate: new Date("2026-06-16T00:00:00.000Z"), _count: { _all: 9 } },
      { disease: "CHOLERA", caseClassification: "CONFIRMED", reportDate: new Date("2026-06-20T00:00:00.000Z"), _count: { _all: 1 } },
    ]);
    expect(trends).toEqual([{ month: "2026-06", disease: "CHOLERA", eligibleCount: 3 }]);
    expect(completenessNote(0, 0, "have no vital-sign row.")).toContain("not a finding that the data is complete");
    expect(completenessNote(2, 1, "have no vital-sign row.")).toBe("1 of 2 stored rows have no vital-sign row.");
    expect(bucketByMonth([
      new Date("2026-06-15T12:00:00.000Z"),
      new Date("2026-06-16T00:00:00.000Z"),
      new Date("2026-07-01T00:00:00.000Z"),
    ])).toEqual([{ month: "2026-06", count: 2 }, { month: "2026-07", count: 1 }]);
    expect(bucketByMonth([])).toEqual([]);
  });

  it("opens the overview on the synthetic window and keeps a chosen range", () => {
    expect(overviewDashboardPeriod()).toEqual({ from: "2026-04-01", to: "2026-09-30" });
    const rolling = defaultDashboardPeriod(new Date("2026-10-19T12:00:00.000Z"));
    expect(rolling).toEqual({ from: "2026-09-20", to: "2026-10-19" });
    const rollingFrom = parseUtcDay(rolling.from);
    const rollingTo = parseUtcDay(rolling.to);
    expect(rollingFrom && rollingTo && inclusiveDayCount(rollingFrom, rollingTo)).toBe(30);
    const months = bucketByMonth([
      new Date("2026-04-02T00:00:00.000Z"),
      new Date("2026-05-04T00:00:00.000Z"),
      new Date("2026-06-08T00:00:00.000Z"),
      new Date("2026-07-12T00:00:00.000Z"),
      new Date("2026-08-16T00:00:00.000Z"),
      new Date("2026-09-20T00:00:00.000Z"),
    ]);
    expect(months.map((row) => row.month)).toEqual(["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09"]);
    expect(detectedDuringPeriod(new Date("2026-10-19T16:00:00.000Z"), "2026-04-01", "2026-09-30")).toBe(false);
    expect(detectedDuringPeriod(new Date("2026-07-12T08:00:00.000Z"), "2026-04-01", "2026-09-30")).toBe(true);
    expect(detectedDuringPeriod(new Date("2026-09-30T23:00:00.000Z"), "2026-04-01", "2026-09-30")).toBe(true);
  });

  it("labels the register as all time and the other cards as the selected dates", () => {
    const html = renderToStaticMarkup(createElement(DashboardHome, {
      initial: {
        period: { from: "2026-04-01", to: "2026-09-30", timezone: "UTC", inclusiveDays: 183 },
        scope: { systemWide: false, label: "Assigned facilities", facilityCount: 1, note: "scope", facilities: [{ id: "fac", code: "AFRI-DEMO-01", name: "AfriCare Demo Clinic" }] },
        definitions: { zeroMeaning: "zero", counts: "counts", signalLabel: "Potential surveillance signal requiring public-health review. This is not a confirmed outbreak." },
        executive: { label: "executive", systemWide: false, patients: { registeredTotal: 184, registeredInPeriod: 180 }, encounters: { recordedInPeriod: 320 } },
        ncd: { label: "ncd", limitation: "not clinically validated", assessmentsInPeriod: 0, byDisease: [], storedClassifications: [], modelUsage: [], history: [], compatibility: [] },
        surveillance: {
          label: "Cholera and typhoid surveillance",
          signalLabel: "Potential surveillance signal requiring public-health review. This is not a confirmed outbreak.",
          countsAreNotRates: true,
          byDisease: [
            { disease: "CHOLERA", recordedCount: 36, eligibleCount: 33 },
            { disease: "TYPHOID", recordedCount: 42, eligibleCount: 39 },
          ],
          byArea: [],
          trends: [],
          alerts: { ACTIVE: 0, ACKNOWLEDGED: 0, RESOLVED: 0, DISMISSED: 0, recent: [] },
        },
      },
      facilities: [{ id: "fac", name: "AfriCare Demo Clinic", districtId: "cen" }],
      districts: [
        { id: "cen", code: "HRE-CEN", name: "Harare Central" },
        { id: "east", code: "HRE-EAST", name: "Harare East Demonstration" },
      ],
    }));
    expect(html).toContain("Test data only");
    expect(html).toContain("not official health statistics");
    expect(html).toContain("All time");
    expect(html).toContain("180 were registered in the selected dates");
    expect(html).toContain("Selected dates");
    expect(html).toContain("District");
    expect(html).toContain("Harare East Demonstration");
    expect(html).toContain("Cholera eligible");
    expect(html).toContain(">33<");
    expect(html).toContain(">36<");
    expect(html).toContain("No stored alerts in this period");
    expect(html).not.toContain("19 October");
  });
});

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

describe.skipIf(!runDb)("Phase 6 dashboard API (database)", () => {
  const adminEmail = "phase6.admin@africare.local";
  const outsiderEmail = "phase6.outsider@africare.local";
  const officerEmail = "phase6.officer@africare.local";
  let adminToken = "";
  let outsiderToken = "";
  let officerToken = "";
  let adminId = "";
  let facilityId = "";
  let otherFacilityId = "";
  let otherDistrictId = "";
  const surname = "Phase6Synthetic";

  beforeAll(async () => {
    await prisma.riskPrediction.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.riskAssessmentDisease.deleteMany({ where: { riskAssessment: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } } });
    await prisma.riskAssessment.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.laboratoryResult.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.diagnosis.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.vitalSign.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.encounter.deleteMany({ where: { facility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } });
    await prisma.surveillanceAlert.deleteMany({ where: { district: { code: { in: ["P6-D", "P6-D2"] } } } });
    await prisma.surveillanceCase.deleteMany({ where: { facility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } });
    await prisma.patient.deleteMany({ where: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } });
    const province = await prisma.province.upsert({
      where: { code: "P6" },
      update: {},
      create: { code: "P6", name: "Phase6 Province" },
    });
    const otherProvince = await prisma.province.upsert({
      where: { code: "P6B" },
      update: {},
      create: { code: "P6B", name: "Phase6 Other Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P6-D" } },
      update: {},
      create: { provinceId: province.id, code: "P6-D", name: "Phase6 District" },
    });
    const otherDistrict = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: otherProvince.id, code: "P6-D2" } },
      update: {},
      create: { provinceId: otherProvince.id, code: "P6-D2", name: "Phase6 Other District" },
    });
    otherDistrictId = otherDistrict.id;
    const facility = await prisma.facility.upsert({
      where: { code: "P6-FAC" },
      update: {},
      create: { districtId: district.id, code: "P6-FAC", name: "Phase6 Facility" },
    });
    const other = await prisma.facility.upsert({
      where: { code: "P6-FAC-B" },
      update: {},
      create: { districtId: otherDistrict.id, code: "P6-FAC-B", name: "Phase6 Other Facility" },
    });
    facilityId = facility.id;
    otherFacilityId = other.id;

    const adminRole = await prisma.role.upsert({
      where: { code: "PHASE6_ADMIN" },
      update: {},
      create: { code: "PHASE6_ADMIN", name: "Phase6 Admin", isSystem: true },
    });
    const officerRole = await prisma.role.upsert({
      where: { code: "PHASE6_OFFICER" },
      update: {},
      create: { code: "PHASE6_OFFICER", name: "Phase6 Officer", isSystem: true },
    });
    const adminPerms = [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.RISK_ASSESSMENT_READ,
      PERMISSIONS.SURVEILLANCE_READ,
      PERMISSIONS.FACILITY_MANAGE,
      PERMISSIONS.AUTH_SESSION_READ,
    ];
    for (const code of adminPerms) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
        update: {},
        create: { roleId: adminRole.id, permissionId: permission.id },
      });
    }
    for (const code of [PERMISSIONS.SURVEILLANCE_READ, PERMISSIONS.AUTH_SESSION_READ]) {
      const permission = await prisma.permission.findUniqueOrThrow({ where: { code } });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: officerRole.id, permissionId: permission.id } },
        update: {},
        create: { roleId: officerRole.id, permissionId: permission.id },
      });
    }

    const passwordHash = await hashPassword("AfriCare-Phase6-Test-Password!");
    const admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: adminEmail, passwordHash, firstName: "Phase6", lastName: "Admin", status: "ACTIVE" },
    });
    const outsider = await prisma.user.upsert({
      where: { email: outsiderEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: outsiderEmail, passwordHash, firstName: "Phase6", lastName: "Outsider", status: "ACTIVE" },
    });
    const officer = await prisma.user.upsert({
      where: { email: officerEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: officerEmail, passwordHash, firstName: "Phase6", lastName: "Officer", status: "ACTIVE" },
    });
    adminId = admin.id;
    for (const [person, roleId, assignedFacility] of [
      [admin, adminRole.id, facilityId],
      [outsider, adminRole.id, otherFacilityId],
      [officer, officerRole.id, facilityId],
    ] as const) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: person.id, roleId } },
        update: {},
        create: { userId: person.id, roleId },
      });
      await prisma.userFacility.upsert({
        where: { userId_facilityId: { userId: person.id, facilityId: assignedFacility } },
        update: {},
        create: { userId: person.id, facilityId: assignedFacility },
      });
    }

    const when = new Date("2026-06-15T12:00:00.000Z");
    const patient = await prisma.patient.create({
      data: {
        registeredFacilityId: facilityId,
        firstName: "Synthetic",
        surname,
        dateOfBirth: new Date("1990-01-01T00:00:00.000Z"),
        sex: "FEMALE",
        createdAt: when,
      },
    });
    await prisma.patient.create({
      data: {
        registeredFacilityId: facilityId,
        firstName: "Removed",
        surname: "Phase6Deleted",
        dateOfBirth: new Date("1991-01-01T00:00:00.000Z"),
        sex: "MALE",
        createdAt: when,
        deletedAt: when,
      },
    });
    await prisma.patient.create({
      data: {
        registeredFacilityId: otherFacilityId,
        firstName: "Other",
        surname: "Phase6Other",
        dateOfBirth: new Date("1992-01-01T00:00:00.000Z"),
        sex: "MALE",
        createdAt: when,
      },
    });
    const encounterA = await prisma.encounter.create({
      data: { patientId: patient.id, facilityId, encounterType: "OUTPATIENT", encounterAt: when, status: "COMPLETED" },
    });
    await prisma.encounter.create({
      data: { patientId: patient.id, facilityId, encounterType: "FOLLOW_UP", encounterAt: when, status: "COMPLETED" },
    });
    await prisma.vitalSign.create({
      data: { encounterId: encounterA.id, patientId: patient.id, recordedAt: when, heartRate: 70 },
    });
    await prisma.diagnosis.create({
      data: {
        encounterId: encounterA.id,
        patientId: patient.id,
        diagnosisName: "Synthetic observation",
        diagnosedAt: new Date("2026-06-15T00:00:00.000Z"),
      },
    });
    await prisma.laboratoryResult.create({
      data: {
        encounterId: encounterA.id,
        patientId: patient.id,
        facilityId,
        testName: "Synthetic panel",
        textualValue: "synthetic",
        resultedAt: when,
      },
    });
    const assessment = await prisma.riskAssessment.create({
      data: { patientId: patient.id, requestedById: admin.id, assessedAt: when, status: "COMPLETED" },
    });
    await prisma.riskAssessmentDisease.create({
      data: { riskAssessmentId: assessment.id, disease: "DIABETES" },
    });
    await prisma.riskPrediction.create({
      data: {
        riskAssessmentId: assessment.id,
        patientId: patient.id,
        disease: "DIABETES",
        algorithm: "LOGISTIC_REGRESSION",
        modelName: "LR-DIABETES-001",
        modelVersion: "test",
        riskClassification: "HIGH",
        probabilityScore: "0.800000",
        predictedAt: when,
        featureSnapshot: { synthetic: true },
        featureSchemaVersion: "test",
      },
    });
    await prisma.surveillanceCase.createMany({
      data: [
        {
          disease: "CHOLERA",
          caseClassification: "SUSPECTED",
          facilityId,
          districtId: district.id,
          provinceId: province.id,
          reportDate: new Date("2026-06-15T00:00:00.000Z"),
          reportedById: admin.id,
        },
        {
          disease: "CHOLERA",
          caseClassification: "DISCARDED",
          facilityId,
          districtId: district.id,
          provinceId: province.id,
          reportDate: new Date("2026-06-16T00:00:00.000Z"),
          reportedById: admin.id,
        },
        {
          disease: "TYPHOID",
          caseClassification: "PROBABLE",
          facilityId,
          districtId: district.id,
          provinceId: province.id,
          reportDate: new Date("2026-06-15T00:00:00.000Z"),
          reportedById: admin.id,
        },
      ],
    });
    await prisma.surveillanceAlert.createMany({
      data: [
        {
          disease: "CHOLERA",
          geoLevel: "DISTRICT",
          districtId: district.id,
          provinceId: province.id,
          alertLevel: "MODERATE",
          triggerReason: "Synthetic test signal",
          observedCaseCount: 5,
          thresholdValue: 5,
          detectedAt: when,
          status: "ACTIVE",
        },
        {
          disease: "TYPHOID",
          geoLevel: "DISTRICT",
          districtId: district.id,
          provinceId: province.id,
          alertLevel: "MODERATE",
          triggerReason: "Synthetic dismissed signal",
          observedCaseCount: 5,
          thresholdValue: 5,
          detectedAt: when,
          status: "DISMISSED",
        },
        {
          disease: "CHOLERA",
          geoLevel: "DISTRICT",
          districtId: district.id,
          provinceId: province.id,
          alertLevel: "MODERATE",
          triggerReason: "Synthetic October signal",
          observedCaseCount: 5,
          thresholdValue: 5,
          detectedAt: new Date("2026-10-19T16:00:00.000Z"),
          status: "ACTIVE",
        },
      ],
    });
    adminToken = await createSessionToken({ sub: admin.id, email: admin.email });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsider.email });
    officerToken = await createSessionToken({ sub: officer.id, email: officer.email });
  }, 60_000);

  afterAll(async () => {
    const facilities = { facility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } };
    await prisma.riskPrediction.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.riskAssessmentDisease.deleteMany({ where: { riskAssessment: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } } });
    await prisma.riskAssessment.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.laboratoryResult.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.diagnosis.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.vitalSign.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } } });
    await prisma.encounter.deleteMany({ where: facilities });
    await prisma.surveillanceAlert.deleteMany({ where: { district: { code: { in: ["P6-D", "P6-D2"] } } } });
    await prisma.surveillanceCase.deleteMany({ where: facilities });
    await prisma.patient.deleteMany({ where: { registeredFacility: { code: { in: ["P6-FAC", "P6-FAC-B"] } } } });
    await prisma.auditLog.deleteMany({ where: { actorUserId: adminId, action: { in: ["dashboard.read", "dashboard.export"] } } });
  });

  function call(token: string, path: string) {
    return dashboardRoute(new Request(`http://localhost${path}`, { headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` } }));
  }

  it("returns 401 without a session and 400 for an invalid range", async () => {
    const anonymous = await dashboardRoute(new Request("http://localhost/api/v1/dashboard"));
    expect(anonymous.status).toBe(401);
    const invalid = await call(adminToken, "/api/v1/dashboard?from=2026-06-30&to=2026-06-01");
    expect(invalid.status).toBe(400);
  });

  it("counts one patient once, excludes deleted and discarded rows, and hides other facilities", async () => {
    const response = await call(adminToken, "/api/v1/dashboard?from=2026-06-01&to=2026-06-30");
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.scope.systemWide).toBe(false);
    expect(body.executive.patients.registeredInPeriod).toBe(1);
    expect(body.executive.patients.registeredTotal).toBe(1);
    expect(body.executive.encounters.recordedInPeriod).toBe(2);
    expect(body.clinical.diagnoses.recordedInPeriod).toBe(1);
    expect(body.clinical.vitalSignRecords.recordedInPeriod).toBe(1);
    expect(body.clinical.laboratoryResults.recordedInPeriod).toBe(1);
    const quality = Object.fromEntries(
      body.clinical.dataQuality.items.map((item: { id: string; recorded: number; incomplete: number }) => [item.id, item]),
    );
    expect(quality["visits-without-vitals"]).toMatchObject({ recorded: 2, incomplete: 1 });
    expect(quality["visits-without-diagnosis"]).toMatchObject({ recorded: 2, incomplete: 1 });
    expect(quality["vitals-missing-bp"]).toMatchObject({ recorded: 1, incomplete: 1 });
    expect(quality["diagnoses-missing-code"]).toMatchObject({ recorded: 1, incomplete: 1 });
    expect(quality["visits-missing-complaint"]).toMatchObject({ recorded: 2, incomplete: 2 });
    expect(quality["medications-missing-dosage"]).toBeUndefined();
    expect(body.ncd.assessmentsInPeriod).toBe(1);
    expect(body.ncd.limitation).toContain("not clinically validated");
    expect(body.ncd.compatibility.every((item: { safeFullMapping: boolean }) => item.safeFullMapping === false)).toBe(true);
    expect(body.ncd.modelUsage).toEqual([{ modelId: "LR-DIABETES-001", predictionCount: 1 }]);
    expect(body.surveillance.byDisease).toEqual([
      { disease: "CHOLERA", recordedCount: 2, eligibleCount: 1 },
      { disease: "TYPHOID", recordedCount: 1, eligibleCount: 1 },
    ]);
    expect(body.surveillance.alerts.ACTIVE).toBe(1);
    expect(body.surveillance.alerts.DISMISSED).toBe(1);
    expect(body.analytics.registrations).toEqual([{ month: "2026-06", count: 1 }]);
    expect(body.analytics.visits).toEqual([{ month: "2026-06", count: 2 }]);
    expect(body.analytics.visits.reduce((sum: number, row: { count: number }) => sum + row.count, 0)).toBe(body.executive.encounters.recordedInPeriod);
    expect(body.analytics.laboratories).toEqual([{ month: "2026-06", count: 1 }]);
    expect(body.analytics.medications).toBeUndefined();
    expect(body.analytics.diagnoses).toEqual([{ name: "Synthetic observation", count: 1 }]);
    expect(body.analytics.diagnosisMonths).toEqual([{ month: "2026-06", count: 1 }]);
    expect(body.analytics.diagnosisMonths.reduce((sum: number, row: { count: number }) => sum + row.count, 0)).toBe(body.clinical.diagnoses.recordedInPeriod);
    expect(body.analytics.diagnoses.reduce((sum: number, row: { count: number }) => sum + row.count, 0)).toBe(body.clinical.diagnoses.recordedInPeriod);
    expect(body.surveillance.trends.reduce((sum: number, row: { eligibleCount: number }) => sum + row.eligibleCount, 0)).toBe(2);
    expect(body.surveillance.byArea.reduce((sum: number, row: { eligibleCount: number }) => sum + row.eligibleCount, 0)).toBe(2);
    const exported = await exportRoute(new Request("http://localhost/api/v1/dashboard/export?from=2026-06-01&to=2026-06-30", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }));
    const csv = await exported.text();
    expect(csv).toContain("visits_by_month,2026-06,2");
    expect(csv).toContain("diagnoses_by_month,2026-06,1");
    expect(csv).toContain("eligible_cases,CHOLERA,1");
    expect(csv).toContain("eligible_cases_by_month,2026-06:CHOLERA,1");
    expect(csv).not.toContain(surname);
    expect(JSON.stringify(body)).not.toContain(surname);
    const again = await call(adminToken, "/api/v1/dashboard?from=2026-06-01&to=2026-06-30");
    const second = await again.json();
    expect(second.executive.encounters.recordedInPeriod).toBe(2);
  });

  it("returns zeros for an empty period and 404 for another facility or district", async () => {
    const empty = await call(adminToken, "/api/v1/dashboard?from=2026-01-01&to=2026-01-31");
    const emptyBody = await empty.json();
    expect(emptyBody.clinical.encounters.recordedInPeriod).toBe(0);
    expect(emptyBody.analytics.visits).toEqual([]);
    expect(emptyBody.analytics.diagnoses).toEqual([]);
    expect(emptyBody.analytics.diagnosisMonths).toEqual([]);
    const visits = emptyBody.clinical.dataQuality.items.find((item: { id: string }) => item.id === "visits-without-vitals");
    expect(visits.recorded).toBe(0);
    expect(visits.incomplete).toBe(0);
    expect(visits.note).toContain("not a finding that the data is complete");
    expect(emptyBody.ncd.assessmentsInPeriod).toBe(0);
    expect(emptyBody.executive.patients.registeredTotal).toBe(1);
    const blockedFacility = await call(adminToken, `/api/v1/dashboard?facilityId=${otherFacilityId}&from=2026-06-01&to=2026-06-30`);
    expect(blockedFacility.status).toBe(404);
    const blockedDistrict = await call(adminToken, `/api/v1/dashboard?districtId=${otherDistrictId}&from=2026-06-01&to=2026-06-30`);
    expect(blockedDistrict.status).toBe(404);
    const outsider = await call(outsiderToken, "/api/v1/dashboard?from=2026-06-01&to=2026-06-30");
    const outsiderBody = await outsider.json();
    expect(outsiderBody.executive.patients.registeredInPeriod).toBe(1);
    expect(outsiderBody.executive.encounters.recordedInPeriod).toBe(0);
    const opening = await call(adminToken, "/api/v1/dashboard");
    const openingBody = await opening.json();
    expect(openingBody.period.from).toBe("2026-04-01");
    expect(openingBody.period.to).toBe("2026-09-30");
    expect(openingBody.surveillance.alerts.ACTIVE).toBe(1);
    expect(openingBody.executive.encounters.recordedInPeriod).toBe(openingBody.analytics.visits.reduce((sum: number, row: { count: number }) => sum + row.count, 0));
    const october = await call(adminToken, "/api/v1/dashboard?from=2026-10-01&to=2026-10-31");
    const octoberBody = await october.json();
    expect(octoberBody.period).toMatchObject({ from: "2026-10-01", to: "2026-10-31" });
    expect(octoberBody.surveillance.alerts.ACTIVE).toBe(1);
    expect(octoberBody.surveillance.byDisease.find((row: { disease: string }) => row.disease === "CHOLERA").recordedCount).toBe(0);
    expect(octoberBody.analytics.visits).toEqual([]);
  });

  it("omits clinical metrics without permission and exports counts without patient names", async () => {
    const response = await call(officerToken, "/api/v1/dashboard?from=2026-06-01&to=2026-06-30");
    const body = await response.json();
    expect(body.clinical).toBeUndefined();
    expect(body.analytics).toBeUndefined();
    expect(body.executive).toBeUndefined();
    expect(body.ncd).toBeUndefined();
    expect(body.surveillance.byDisease[0].eligibleCount).toBe(1);
    const exported = await exportRoute(
      new Request("http://localhost/api/v1/dashboard/export?from=2026-06-01&to=2026-06-30", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${officerToken}` },
      }),
    );
    expect(exported.status).toBe(200);
    const csv = await exported.text();
    expect(csv).toContain("eligible_cases");
    expect(csv).not.toContain(surname);
    expect(csv).not.toContain("Synthetic");
    const denied = await exportRoute(new Request("http://localhost/api/v1/dashboard/export"));
    expect(denied.status).toBe(401);
    const audits = await prisma.auditLog.count({
      where: { actorUserId: adminId, action: "dashboard.read", outcome: "SUCCESS" },
    });
    expect(audits).toBeGreaterThan(0);
  });
});
