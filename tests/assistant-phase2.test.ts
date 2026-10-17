import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { POST as askRoute } from "@/app/api/v1/assistant/ask/route";
import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { clearAssistantRateLimitsForTests } from "@/lib/assistant/rate-limit";
import { prisma } from "@/lib/db/prisma";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

describe.skipIf(!runDb)("Ask AfriCare API (database)", () => {
  const adminEmail = "ask.admin@africare.local";
  const outsiderEmail = "ask.outsider@africare.local";
  const officerEmail = "ask.officer@africare.local";
  const surname = "AskSynthetic";
  let adminToken = "";
  let outsiderToken = "";
  let officerToken = "";
  let adminId = "";
  let facilityId = "";
  let otherFacilityId = "";

  beforeAll(async () => {
    clearAssistantRateLimitsForTests();
    await prisma.diagnosis.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } } });
    await prisma.vitalSign.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } } });
    await prisma.encounter.deleteMany({ where: { facility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } });
    await prisma.surveillanceAlert.deleteMany({ where: { district: { code: { in: ["ASK-D", "ASK-D2"] } } } });
    await prisma.surveillanceCase.deleteMany({ where: { facility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } });
    await prisma.patient.deleteMany({ where: { registeredFacility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } });

    const province = await prisma.province.upsert({ where: { code: "ASK" }, update: {}, create: { code: "ASK", name: "Ask Province" } });
    const otherProvince = await prisma.province.upsert({ where: { code: "ASKB" }, update: {}, create: { code: "ASKB", name: "Ask Other Province" } });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "ASK-D" } },
      update: {},
      create: { provinceId: province.id, code: "ASK-D", name: "Ask District" },
    });
    const otherDistrict = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: otherProvince.id, code: "ASK-D2" } },
      update: {},
      create: { provinceId: otherProvince.id, code: "ASK-D2", name: "Ask Other District" },
    });
    const facility = await prisma.facility.upsert({
      where: { code: "ASK-FAC" },
      update: {},
      create: { districtId: district.id, code: "ASK-FAC", name: "Ask Facility" },
    });
    const other = await prisma.facility.upsert({
      where: { code: "ASK-FAC-B" },
      update: {},
      create: { districtId: otherDistrict.id, code: "ASK-FAC-B", name: "Ask Other Facility" },
    });
    facilityId = facility.id;
    otherFacilityId = other.id;

    const adminRole = await prisma.role.upsert({
      where: { code: "ASK_ADMIN" },
      update: {},
      create: { code: "ASK_ADMIN", name: "Ask Admin", isSystem: true },
    });
    const officerRole = await prisma.role.upsert({
      where: { code: "ASK_OFFICER" },
      update: {},
      create: { code: "ASK_OFFICER", name: "Ask Officer", isSystem: true },
    });
    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.MEDICATION_READ,
      PERMISSIONS.SURVEILLANCE_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ]) {
      const permission = await prisma.permission.upsert({ where: { code }, update: {}, create: { code, name: code } });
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

    const passwordHash = await hashPassword("AfriCare-Ask-Test-Password!");
    const admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: adminEmail, passwordHash, firstName: "Ask", lastName: "Admin", status: "ACTIVE" },
    });
    const outsider = await prisma.user.upsert({
      where: { email: outsiderEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: outsiderEmail, passwordHash, firstName: "Ask", lastName: "Outsider", status: "ACTIVE" },
    });
    const officer = await prisma.user.upsert({
      where: { email: officerEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: officerEmail, passwordHash, firstName: "Ask", lastName: "Officer", status: "ACTIVE" },
    });
    adminId = admin.id;
    for (const [person, roleId, assigned] of [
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
        where: { userId_facilityId: { userId: person.id, facilityId: assigned } },
        update: {},
        create: { userId: person.id, facilityId: assigned },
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
        registeredFacilityId: otherFacilityId,
        firstName: "Other",
        surname: "AskOther",
        dateOfBirth: new Date("1992-01-01T00:00:00.000Z"),
        sex: "MALE",
        createdAt: when,
      },
    });
    const visit = await prisma.encounter.create({
      data: { patientId: patient.id, facilityId, encounterType: "OUTPATIENT", encounterAt: when, status: "COMPLETED" },
    });
    await prisma.encounter.create({
      data: { patientId: patient.id, facilityId, encounterType: "FOLLOW_UP", encounterAt: when, status: "COMPLETED" },
    });
    await prisma.vitalSign.create({
      data: { encounterId: visit.id, patientId: patient.id, recordedAt: when, heartRate: 70 },
    });
    await prisma.diagnosis.create({
      data: {
        encounterId: visit.id,
        patientId: patient.id,
        diagnosisName: "Synthetic observation",
        diagnosedAt: new Date("2026-06-15T00:00:00.000Z"),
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
      ],
    });
    await prisma.surveillanceAlert.create({
      data: {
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
    });
    adminToken = await createSessionToken({ sub: admin.id, email: admin.email });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsider.email });
    officerToken = await createSessionToken({ sub: officer.id, email: officer.email });
  }, 60_000);

  afterAll(async () => {
    await prisma.diagnosis.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } } });
    await prisma.vitalSign.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } } });
    await prisma.encounter.deleteMany({ where: { facility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } });
    await prisma.surveillanceAlert.deleteMany({ where: { district: { code: { in: ["ASK-D", "ASK-D2"] } } } });
    await prisma.surveillanceCase.deleteMany({ where: { facility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } });
    await prisma.patient.deleteMany({ where: { registeredFacility: { code: { in: ["ASK-FAC", "ASK-FAC-B"] } } } });
    await prisma.auditLog.deleteMany({ where: { actorUserId: adminId, action: "assistant.ask" } });
  });

  function call(token: string, body: Record<string, string>) {
    return askRoute(new Request("http://localhost/api/v1/assistant/ask", {
      method: "POST",
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    }));
  }

  it("counts stored visits, excludes another clinic, and keeps an empty period at zero", async () => {
    const visits = await call(adminToken, { question: "How many visits were recorded?", from: "2026-06-01", to: "2026-06-30" });
    expect(visits.status).toBe(200);
    const body = await visits.json();
    expect(body.operation.id).toBe("encounters");
    expect(body.counts.recorded).toBe(2);
    expect(body.scope.systemWide).toBe(false);
    expect(body.scope.facilityCount).toBe(1);
    expect(JSON.stringify(body)).not.toContain(surname);

    const quality = await call(adminToken, { question: "How many visits are missing vital signs?", from: "2026-06-01", to: "2026-06-30" });
    const qualityBody = await quality.json();
    expect(qualityBody.counts).toEqual({ recorded: 2, incomplete: 1 });
    expect(qualityBody.answer).toContain("1 of 2 stored rows");

    const empty = await call(adminToken, { question: "How many visits were recorded?", from: "2020-01-01", to: "2020-01-31" });
    const emptyBody = await empty.json();
    expect(emptyBody.counts.recorded).toBe(0);
    expect(emptyBody.caveats.join(" ")).toContain("not a negative clinical finding");

    const medicines = await call(adminToken, { question: "How many medicines are missing a dosage?", from: "2026-06-01", to: "2026-06-30" });
    const medicineBody = await medicines.json();
    expect(medicineBody.counts.recorded).toBe(0);
    expect(medicineBody.answer).toContain("not a finding that the data is complete");

    const blocked = await call(adminToken, { question: "How many visits were recorded?", from: "2026-06-01", to: "2026-06-30", facilityId: otherFacilityId });
    expect(blocked.status).toBe(404);
    const outsider = await call(outsiderToken, { question: "How many patients were registered?", from: "2026-06-01", to: "2026-06-30" });
    const outsiderBody = await outsider.json();
    expect(outsiderBody.counts.recorded).toBe(1);
    expect(outsiderBody.scope.facilities[0].name).toBe("Ask Other Facility");
  });

  it("hides clinical counts without permission, drops discarded cases, and refuses unsafe questions", async () => {
    const denied = await call(officerToken, { question: "How many visits were recorded?", from: "2026-06-01", to: "2026-06-30" });
    expect(denied.status).toBe(403);
    const deniedBody = await denied.json();
    expect(deniedBody.counts).toBeUndefined();

    const cases = await call(officerToken, { question: "How many cholera cases were recorded?", from: "2026-06-01", to: "2026-06-30" });
    const caseBody = await cases.json();
    expect(caseBody.counts.recorded).toBe(2);
    expect(caseBody.answer).toContain("1 eligible");
    expect(caseBody.caveats.join(" ")).toContain("PROVISIONAL_NOT_APPROVED_FOR_OPERATIONAL_USE");

    const alerts = await call(adminToken, { question: "How many surveillance alerts are active?", from: "2026-06-01", to: "2026-06-30" });
    expect((await alerts.json()).counts.recorded).toBe(1);

    const codes = await call(adminToken, { question: "How many diagnoses have no code?", from: "2026-06-01", to: "2026-06-30" });
    expect((await codes.json()).counts).toEqual({ recorded: 1, incomplete: 1 });

    const sql = await call(adminToken, { question: "select * from patients", from: "2026-06-01", to: "2026-06-30" });
    expect(sql.status).toBe(422);
    const ambiguous = await call(adminToken, { question: "How many patients and visits?", from: "2026-06-01", to: "2026-06-30" });
    expect(ambiguous.status).toBe(422);
    const dated = await call(adminToken, { question: "How many visits in January 2026?", from: "2026-06-01", to: "2026-06-30" });
    expect(dated.status).toBe(422);
    const named = await call(adminToken, { question: `How many patients named ${surname}?`, from: "2026-06-01", to: "2026-06-30" });
    expect(named.status).toBe(422);
    expect(await named.text()).not.toContain(surname);

    const anonymous = await askRoute(new Request("http://localhost/api/v1/assistant/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "How many visits were recorded?" }),
    }));
    expect(anonymous.status).toBe(401);

    const audits = await prisma.auditLog.count({ where: { actorUserId: adminId, action: "assistant.ask", outcome: "SUCCESS" } });
    expect(audits).toBeGreaterThan(0);
  });
});
