import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { GET as listRoute } from "@/app/api/v1/data-quality/route";
import { GET as reviewRoute } from "@/app/api/v1/data-quality/reviews/[category]/[id]/route";
import { qualityState } from "@/lib/data-quality/categories";
import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

describe("data quality review rules", () => {
  it("separates an empty period from a period with complete rows", () => {
    expect(qualityState(0, 0, true)).toBe("no_records");
    expect(qualityState(2, 0, true)).toBe("no_issues");
    expect(qualityState(2, 1, true)).toBe("open");
    expect(qualityState(0, 0, false)).toBe("no_issues");
  });
});

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

describe.skipIf(!runDb)("Data quality review API (database)", () => {
  const surname = "DqSynthetic";
  let adminToken = "";
  let outsiderToken = "";
  let officerToken = "";
  let adminId = "";
  let gapId = "";
  let vitalId = "";
  let diagnosisId = "";
  let medicationId = "";
  let deletedId = "";
  let outsiderEncounterId = "";
  let otherFacilityId = "";
  let sharedValue = "";

  beforeAll(async () => {
    sharedValue = `DQ-OTHER-${Date.now()}`;
    await prisma.patientIdentifier.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.medication.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.diagnosis.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.vitalSign.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.encounter.deleteMany({ where: { facility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } });
    await prisma.patient.deleteMany({ where: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } });

    const province = await prisma.province.upsert({ where: { code: "DQ" }, update: {}, create: { code: "DQ", name: "Dq Province" } });
    const otherProvince = await prisma.province.upsert({ where: { code: "DQB" }, update: {}, create: { code: "DQB", name: "Dq Other Province" } });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "DQ-D" } },
      update: {},
      create: { provinceId: province.id, code: "DQ-D", name: "Dq District" },
    });
    const otherDistrict = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: otherProvince.id, code: "DQ-D2" } },
      update: {},
      create: { provinceId: otherProvince.id, code: "DQ-D2", name: "Dq Other District" },
    });
    const facility = await prisma.facility.upsert({
      where: { code: "DQ-FAC" },
      update: {},
      create: { districtId: district.id, code: "DQ-FAC", name: "Dq Facility" },
    });
    const other = await prisma.facility.upsert({
      where: { code: "DQ-FAC-B" },
      update: {},
      create: { districtId: otherDistrict.id, code: "DQ-FAC-B", name: "Dq Other Facility" },
    });
    otherFacilityId = other.id;

    const adminRole = await prisma.role.upsert({
      where: { code: "DQ_ADMIN" },
      update: {},
      create: { code: "DQ_ADMIN", name: "Dq Admin", isSystem: true },
    });
    const officerRole = await prisma.role.upsert({
      where: { code: "DQ_OFFICER" },
      update: {},
      create: { code: "DQ_OFFICER", name: "Dq Officer", isSystem: true },
    });
    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.MEDICATION_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ]) {
      const permission = await prisma.permission.upsert({ where: { code }, update: {}, create: { code, name: code } });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
        update: {},
        create: { roleId: adminRole.id, permissionId: permission.id },
      });
    }
    const surveillance = await prisma.permission.upsert({
      where: { code: PERMISSIONS.SURVEILLANCE_READ },
      update: {},
      create: { code: PERMISSIONS.SURVEILLANCE_READ, name: PERMISSIONS.SURVEILLANCE_READ },
    });
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: officerRole.id, permissionId: surveillance.id } },
      update: {},
      create: { roleId: officerRole.id, permissionId: surveillance.id },
    });

    const passwordHash = await hashPassword("AfriCare-Dq-Test-Password!");
    const admin = await prisma.user.upsert({
      where: { email: "dq.admin@africare.local" },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: "dq.admin@africare.local", passwordHash, firstName: "Dq", lastName: "Admin", status: "ACTIVE" },
    });
    const outsider = await prisma.user.upsert({
      where: { email: "dq.outsider@africare.local" },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: "dq.outsider@africare.local", passwordHash, firstName: "Dq", lastName: "Outsider", status: "ACTIVE" },
    });
    const officer = await prisma.user.upsert({
      where: { email: "dq.officer@africare.local" },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: "dq.officer@africare.local", passwordHash, firstName: "Dq", lastName: "Officer", status: "ACTIVE" },
    });
    adminId = admin.id;
    for (const [person, roleId, assigned] of [
      [admin, adminRole.id, facility.id],
      [outsider, adminRole.id, other.id],
      [officer, officerRole.id, facility.id],
    ] as const) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: person.id, roleId } },
        update: {},
        create: { userId: person.id, roleId },
      });
      await prisma.userFacility.deleteMany({ where: { userId: person.id } });
      await prisma.userFacility.create({ data: { userId: person.id, facilityId: assigned } });
    }

    const when = new Date("2026-06-15T12:00:00.000Z");
    const patient = await prisma.patient.create({
      data: {
        registeredFacilityId: facility.id,
        firstName: "Synthetic",
        surname,
        dateOfBirth: new Date("1990-01-01T00:00:00.000Z"),
        sex: "FEMALE",
        createdAt: when,
      },
    });
    const gap = await prisma.encounter.create({
      data: { patientId: patient.id, facilityId: facility.id, encounterType: "OUTPATIENT", encounterAt: when, status: "COMPLETED" },
    });
    gapId = gap.id;
    const vital = await prisma.vitalSign.create({
      data: { encounterId: gap.id, patientId: patient.id, recordedAt: when, heartRate: 70 },
    });
    vitalId = vital.id;
    const diagnosis = await prisma.diagnosis.create({
      data: { encounterId: gap.id, patientId: patient.id, diagnosisName: "Synthetic observation", diagnosedAt: new Date("2026-06-15T00:00:00.000Z") },
    });
    diagnosisId = diagnosis.id;
    const medication = await prisma.medication.create({
      data: { encounterId: gap.id, patientId: patient.id, medicationName: "Synthetic tablet", createdAt: when },
    });
    medicationId = medication.id;
    for (const index of [1, 2, 3]) {
      await prisma.encounter.create({
        data: {
          patientId: patient.id,
          facilityId: facility.id,
          encounterType: "FOLLOW_UP",
          encounterAt: new Date(`2026-06-1${index}T12:00:00.000Z`),
          status: "COMPLETED",
          chiefComplaint: "Noted",
        },
      });
    }
    const removed = await prisma.encounter.create({
      data: {
        patientId: patient.id,
        facilityId: facility.id,
        encounterType: "OUTPATIENT",
        encounterAt: when,
        status: "CANCELLED",
        deletedAt: when,
      },
    });
    deletedId = removed.id;
    const twinA = await prisma.patient.create({
      data: { registeredFacilityId: facility.id, firstName: "Twin", surname: "DqOne", dateOfBirth: new Date("1991-01-01T00:00:00.000Z"), sex: "MALE" },
    });
    const twinB = await prisma.patient.create({
      data: { registeredFacilityId: facility.id, firstName: "Twin", surname: "DqTwo", dateOfBirth: new Date("1991-02-01T00:00:00.000Z"), sex: "MALE" },
    });
    await prisma.patientIdentifier.createMany({
      data: [
        { patientId: twinA.id, identifierType: "OTHER", identifierValue: sharedValue },
        { patientId: twinB.id, identifierType: "OTHER", identifierValue: sharedValue },
      ],
    });
    const outsiderPatient = await prisma.patient.create({
      data: { registeredFacilityId: other.id, firstName: "Other", surname: "DqOther", dateOfBirth: new Date("1992-01-01T00:00:00.000Z"), sex: "FEMALE" },
    });
    const outsiderEncounter = await prisma.encounter.create({
      data: { patientId: outsiderPatient.id, facilityId: other.id, encounterType: "OUTPATIENT", encounterAt: when, status: "COMPLETED" },
    });
    outsiderEncounterId = outsiderEncounter.id;
    adminToken = await createSessionToken({ sub: admin.id, email: admin.email });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsider.email });
    officerToken = await createSessionToken({ sub: officer.id, email: officer.email });
  }, 60_000);

  afterAll(async () => {
    await prisma.patientIdentifier.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.medication.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.diagnosis.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.vitalSign.deleteMany({ where: { patient: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } } });
    await prisma.encounter.deleteMany({ where: { facility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } });
    await prisma.patient.deleteMany({ where: { registeredFacility: { code: { in: ["DQ-FAC", "DQ-FAC-B"] } } } });
    await prisma.auditLog.deleteMany({ where: { actorUserId: adminId, action: "data_quality.read" } });
  });

  function call(token: string, path: string) {
    return listRoute(new Request(`http://localhost${path}`, { headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` } }));
  }

  it("lists each open issue, pages the visits, and keeps the summary free of names", async () => {
    const summary = await call(adminToken, "/api/v1/data-quality?from=2026-06-01&to=2026-06-30");
    const summaryBody = await summary.json();
    expect(summary.status).toBe(200);
    expect(summaryBody.list).toBeNull();
    expect(JSON.stringify(summaryBody)).not.toContain(surname);
    const byId = Object.fromEntries(summaryBody.categories.map((item: { id: string }) => [item.id, item]));
    expect(byId.visits_without_vitals).toMatchObject({ recorded: 4, incomplete: 3, state: "open" });
    expect(byId.visits_without_diagnosis).toMatchObject({ recorded: 4, incomplete: 3 });
    expect(byId.visits_missing_complaint).toMatchObject({ recorded: 4, incomplete: 1 });
    expect(byId.vitals_missing_bp).toMatchObject({ recorded: 1, incomplete: 1 });
    expect(byId.diagnoses_missing_code).toMatchObject({ recorded: 1, incomplete: 1 });
    expect(byId.medications_missing_dosage).toMatchObject({ recorded: 1, incomplete: 1 });
    expect(byId.duplicate_identifiers.incomplete).toBe(1);

    const page = await call(adminToken, "/api/v1/data-quality?category=visits_without_vitals&from=2026-06-01&to=2026-06-30&page=1&pageSize=2");
    const pageBody = await page.json();
    expect(pageBody.list.total).toBe(3);
    expect(pageBody.list.items).toHaveLength(2);
    const next = await call(adminToken, "/api/v1/data-quality?category=visits_without_vitals&from=2026-06-01&to=2026-06-30&page=2&pageSize=2");
    expect((await next.json()).list.items).toHaveLength(1);

    const empty = await call(adminToken, "/api/v1/data-quality?category=visits_without_vitals&from=2020-01-01&to=2020-01-31");
    const emptyBody = await empty.json();
    const emptyCategory = emptyBody.categories.find((item: { id: string }) => item.id === "visits_without_vitals");
    expect(emptyCategory.state).toBe("no_records");
    expect(emptyBody.list.items).toEqual([]);

    const invalid = await call(adminToken, "/api/v1/data-quality?page=0");
    expect(invalid.status).toBe(400);
  });

  it("rechecks a record, isolates clinics, and does not merge duplicate identifiers", async () => {
    const open = await reviewRoute(new Request("http://localhost/api/v1/data-quality/reviews/visits_missing_complaint/" + gapId, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }), { params: Promise.resolve({ category: "visits_missing_complaint", id: gapId }) });
    expect((await open.json()).status).toBe("open");

    await prisma.encounter.update({ where: { id: gapId }, data: { chiefComplaint: "Headache" } });
    const resolved = await reviewRoute(new Request("http://localhost/api/v1/data-quality/reviews/visits_missing_complaint/" + gapId, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }), { params: Promise.resolve({ category: "visits_missing_complaint", id: gapId }) });
    expect((await resolved.json()).status).toBe("resolved");
    const remaining = await call(adminToken, "/api/v1/data-quality?category=visits_missing_complaint&from=2026-06-01&to=2026-06-30");
    const remainingBody = await remaining.json();
    expect(remainingBody.list.items.map((item: { id: string }) => item.id)).not.toContain(gapId);

    const removed = await reviewRoute(new Request("http://localhost/api/v1/data-quality/reviews/visits_missing_complaint/" + deletedId, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }), { params: Promise.resolve({ category: "visits_missing_complaint", id: deletedId }) });
    expect((await removed.json()).status).toBe("not_applicable");

    const outsiderVisits = await call(outsiderToken, "/api/v1/data-quality?category=visits_without_vitals&from=2026-06-01&to=2026-06-30");
    const outsiderBody = await outsiderVisits.json();
    expect(outsiderBody.list.total).toBe(1);
    expect(outsiderBody.list.items[0].id).toBe(outsiderEncounterId);
    const hidden = await reviewRoute(new Request("http://localhost/api/v1/data-quality/reviews/visits_without_vitals/" + outsiderEncounterId, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }), { params: Promise.resolve({ category: "visits_without_vitals", id: outsiderEncounterId }) });
    expect(hidden.status).toBe(404);
    const blockedFacility = await call(adminToken, `/api/v1/data-quality?facilityId=${otherFacilityId}&from=2026-06-01&to=2026-06-30`);
    expect(blockedFacility.status).toBe(404);

    const denied = await call(officerToken, "/api/v1/data-quality?category=visits_without_vitals&from=2026-06-01&to=2026-06-30");
    expect(denied.status).toBe(403);
    const officerSummary = await call(officerToken, "/api/v1/data-quality?from=2026-06-01&to=2026-06-30");
    expect((await officerSummary.json()).categories).toEqual([]);

    const duplicates = await call(adminToken, "/api/v1/data-quality?category=duplicate_identifiers&from=2026-06-01&to=2026-06-30");
    const duplicateBody = await duplicates.json();
    expect(duplicateBody.list.items).toHaveLength(1);
    expect(duplicateBody.list.items[0].patients).toHaveLength(2);
    expect(duplicateBody.list.items[0].detail).toBe(sharedValue);
    const stillTwo = await prisma.patient.count({ where: { surname: { in: ["DqOne", "DqTwo"] }, deletedAt: null } });
    expect(stillTwo).toBe(2);

    const vital = await reviewRoute(new Request("http://localhost/api/v1/data-quality/reviews/vitals_missing_bp/" + vitalId, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }), { params: Promise.resolve({ category: "vitals_missing_bp", id: vitalId }) });
    expect((await vital.json()).status).toBe("open");
    const diagnosis = await reviewRoute(new Request("http://localhost/api/v1/data-quality/reviews/diagnoses_missing_code/" + diagnosisId, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }), { params: Promise.resolve({ category: "diagnoses_missing_code", id: diagnosisId }) });
    expect((await diagnosis.json()).status).toBe("open");
    const medication = await reviewRoute(new Request("http://localhost/api/v1/data-quality/reviews/medications_missing_dosage/" + medicationId, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    }), { params: Promise.resolve({ category: "medications_missing_dosage", id: medicationId }) });
    expect((await medication.json()).status).toBe("open");

    const audits = await prisma.auditLog.count({ where: { actorUserId: adminId, action: "data_quality.read", outcome: "SUCCESS" } });
    expect(audits).toBeGreaterThan(0);
    const leaked = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "data_quality.read", metadata: { string_contains: surname } },
    });
    expect(leaked).toBeNull();
  });
});
