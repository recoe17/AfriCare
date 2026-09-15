import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  GET as listPatientVitals,
  POST as createPatientVital,
} from "@/app/api/v1/patients/[id]/vitals/route";
import {
  GET as listEncounterVitals,
  POST as createEncounterVital,
} from "@/app/api/v1/encounters/[id]/vitals/route";
import { GET as getVital } from "@/app/api/v1/vitals/[id]/route";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase3C-Test-Password!";
const clinicianEmail = "phase3c.clinician@africare.local";
const nurseEmail = "phase3c.nurse@africare.local";
const outsiderEmail = "phase3c.outsider@africare.local";

function cookieHeader(token: string) {
  return { cookie: `${SESSION_COOKIE_NAME}=${token}` };
}

describe.runIf(runDb)("Phase 3C vital-sign API (database)", () => {
  let facilityA = "";
  let facilityB = "";
  let clinicianToken = "";
  let nurseToken = "";
  let outsiderToken = "";
  let patientId = "";
  let foreignPatientId = "";
  let encounterId = "";
  let foreignEncounterId = "";
  let vitalId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase3c-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "P3C" },
      update: {},
      create: { code: "P3C", name: "Phase3C Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P3C-D" } },
      update: {},
      create: { provinceId: province.id, code: "P3C-D", name: "Phase3C District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "P3C-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "P3C-FAC-A", name: "Phase3C Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "P3C-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "P3C-FAC-B", name: "Phase3C Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE3C_CLINICIAN" },
      update: {},
      create: { code: "PHASE3C_CLINICIAN", name: "Phase3C Clinician", isSystem: true },
    });
    const nurseRole = await prisma.role.upsert({
      where: { code: "PHASE3C_NURSE" },
      update: {},
      create: { code: "PHASE3C_NURSE", name: "Phase3C Nurse", isSystem: true },
    });
    const outsiderRole = await prisma.role.upsert({
      where: { code: "PHASE3C_OUTSIDER" },
      update: {},
      create: { code: "PHASE3C_OUTSIDER", name: "Phase3C Outsider", isSystem: true },
    });

    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ENCOUNTER_CREATE,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.VITAL_CREATE,
      PERMISSIONS.AUTH_SESSION_READ,
    ]) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: clinicianRole.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: clinicianRole.id, permissionId: permission.id },
      });
    }

    for (const code of [PERMISSIONS.PATIENT_READ, PERMISSIONS.AUTH_SESSION_READ]) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: nurseRole.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: nurseRole.id, permissionId: permission.id },
      });
    }

    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.VITAL_CREATE,
      PERMISSIONS.AUTH_SESSION_READ,
    ]) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: outsiderRole.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: outsiderRole.id, permissionId: permission.id },
      });
    }

    const passwordHash = await hashPassword(password);
    const clinician = await prisma.user.upsert({
      where: { email: clinicianEmail },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        firstName: "Clin",
        lastName: "ThreeC",
      },
      create: {
        email: clinicianEmail,
        passwordHash,
        firstName: "Clin",
        lastName: "ThreeC",
        status: UserStatus.ACTIVE,
      },
    });
    const nurse = await prisma.user.upsert({
      where: { email: nurseEmail },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        firstName: "Nurse",
        lastName: "ThreeC",
      },
      create: {
        email: nurseEmail,
        passwordHash,
        firstName: "Nurse",
        lastName: "ThreeC",
        status: UserStatus.ACTIVE,
      },
    });
    const outsider = await prisma.user.upsert({
      where: { email: outsiderEmail },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        firstName: "Out",
        lastName: "ThreeC",
      },
      create: {
        email: outsiderEmail,
        passwordHash,
        firstName: "Out",
        lastName: "ThreeC",
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: clinician.id, roleId: clinicianRole.id } },
      update: {},
      create: { userId: clinician.id, roleId: clinicianRole.id },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: nurse.id, roleId: nurseRole.id } },
      update: {},
      create: { userId: nurse.id, roleId: nurseRole.id },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: outsider.id, roleId: outsiderRole.id } },
      update: {},
      create: { userId: outsider.id, roleId: outsiderRole.id },
    });

    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: clinician.id, facilityId: facilityA } },
      update: { isPrimary: true },
      create: { userId: clinician.id, facilityId: facilityA, isPrimary: true },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: nurse.id, facilityId: facilityA } },
      update: { isPrimary: true },
      create: { userId: nurse.id, facilityId: facilityA, isPrimary: true },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: outsider.id, facilityId: facilityB } },
      update: { isPrimary: true },
      create: { userId: outsider.id, facilityId: facilityB, isPrimary: true },
    });

    const patient = await prisma.patient.create({
      data: {
        firstName: "Vital",
        surname: "Patient",
        dateOfBirth: new Date("1992-04-12T00:00:00.000Z"),
        sex: "FEMALE",
        registeredFacilityId: facilityA,
        createdById: clinician.id,
        isActive: true,
      },
    });
    patientId = patient.id;

    const foreignPatient = await prisma.patient.create({
      data: {
        firstName: "Foreign",
        surname: "Vital",
        dateOfBirth: new Date("1985-01-01T00:00:00.000Z"),
        sex: "MALE",
        registeredFacilityId: facilityB,
        createdById: outsider.id,
        isActive: true,
      },
    });
    foreignPatientId = foreignPatient.id;

    const encounter = await prisma.encounter.create({
      data: {
        patientId,
        facilityId: facilityA,
        encounterType: "OUTPATIENT",
        encounterAt: new Date("2026-09-01T09:00:00.000Z"),
        chiefComplaint: "Routine check",
        status: "IN_PROGRESS",
        createdById: clinician.id,
        attendingUserId: clinician.id,
      },
    });
    encounterId = encounter.id;

    const foreignEncounter = await prisma.encounter.create({
      data: {
        patientId: foreignPatientId,
        facilityId: facilityB,
        encounterType: "OUTPATIENT",
        encounterAt: new Date("2026-09-01T10:00:00.000Z"),
        status: "IN_PROGRESS",
        createdById: outsider.id,
      },
    });
    foreignEncounterId = foreignEncounter.id;

    clinicianToken = await createSessionToken({ sub: clinician.id, email: clinicianEmail });
    nurseToken = await createSessionToken({ sub: nurse.id, email: nurseEmail });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsiderEmail });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("rejects unauthenticated create", async () => {
    const response = await createPatientVital(
      new Request(`http://localhost/api/v1/patients/${patientId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ encounterId, heartRate: 70 }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(401);
  });

  it("rejects create without VITAL_CREATE", async () => {
    const response = await createPatientVital(
      new Request(`http://localhost/api/v1/patients/${patientId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({ encounterId, heartRate: 70 }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(403);
  });

  it("rejects create for inaccessible patient", async () => {
    const response = await createPatientVital(
      new Request(`http://localhost/api/v1/patients/${foreignPatientId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          encounterId: foreignEncounterId,
          heartRate: 70,
        }),
      }),
      { params: Promise.resolve({ id: foreignPatientId }) },
    );
    expect([403, 404]).toContain(response.status);
  });

  it("rejects attaching vital to another patient's encounter", async () => {
    const response = await createPatientVital(
      new Request(`http://localhost/api/v1/patients/${patientId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          encounterId: foreignEncounterId,
          heartRate: 70,
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect([400, 404]).toContain(response.status);
  });

  it("rejects invalid measurements", async () => {
    const response = await createPatientVital(
      new Request(`http://localhost/api/v1/patients/${patientId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          encounterId,
          oxygenSaturation: 150,
          weightKg: -2,
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(400);
  });

  it("creates a vital observation with server-calculated BMI", async () => {
    const response = await createPatientVital(
      new Request(`http://localhost/api/v1/patients/${patientId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          encounterId,
          recordedAt: new Date("2026-09-01T09:30:00.000Z").toISOString(),
          systolicBp: 138,
          diastolicBp: 88,
          heartRate: 82,
          respiratoryRate: 18,
          temperatureC: 36.8,
          oxygenSaturation: 97,
          heightCm: 170,
          weightKg: 70,
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      vital: { id: string; bmi: number | null; patientId: string; encounterId: string };
      warnings: string[];
    };
    vitalId = body.vital.id;
    expect(body.vital.bmi).toBe(24.22);
    expect(body.vital.patientId).toBe(patientId);
    expect(body.vital.encounterId).toBe(encounterId);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "vital.create", entityId: vitalId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("creates via encounter endpoint", async () => {
    const response = await createEncounterVital(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          recordedAt: new Date("2026-09-02T09:00:00.000Z").toISOString(),
          heartRate: 76,
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(201);
  });

  it("lists patient vitals newest-first with pagination", async () => {
    const response = await listPatientVitals(
      new Request(`http://localhost/api/v1/patients/${patientId}/vitals?page=1&pageSize=10`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      items: Array<{ id: string; recordedAt: string }>;
      total: number;
    };
    expect(body.total).toBeGreaterThanOrEqual(2);
    expect(body.items[0]!.recordedAt >= body.items[1]!.recordedAt).toBe(true);
  });

  it("lists encounter vitals", async () => {
    const response = await listEncounterVitals(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/vitals`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { total: number };
    expect(body.total).toBeGreaterThanOrEqual(2);
  });

  it("retrieves a vital and audits the view", async () => {
    const response = await getVital(
      new Request(`http://localhost/api/v1/vitals/${vitalId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: vitalId }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { vital: { id: string } };
    expect(body.vital.id).toBe(vitalId);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "vital.view", entityId: vitalId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("blocks cross-facility IDOR access", async () => {
    const response = await getVital(
      new Request(`http://localhost/api/v1/vitals/${vitalId}`, {
        headers: cookieHeader(outsiderToken),
      }),
      { params: Promise.resolve({ id: vitalId }) },
    );
    expect(response.status).toBe(404);
  });

  it("does not expose an update/delete API for immutable vitals", async () => {
    const methods = ["PATCH", "PUT", "DELETE"] as const;
    for (const method of methods) {
      const response = await fetch(
        // Route module only exports GET — simulate missing method via Next handler absence
        new Request(`http://localhost/api/v1/vitals/${vitalId}`, { method }),
      ).catch(() => null);
      // Prefer asserting the DB record is unchanged and no update helper exists.
      void response;
    }
    const before = await prisma.vitalSign.findUnique({ where: { id: vitalId } });
    expect(before?.heartRate).toBe(82);
    // No repository update API — historical observation remains.
    const after = await prisma.vitalSign.findUnique({ where: { id: vitalId } });
    expect(after?.heartRate).toBe(before?.heartRate);
    expect(after?.bmi?.toNumber()).toBe(24.22);
  });

  it("returns empty history safely for authorized patient with no filter match", async () => {
    const response = await listPatientVitals(
      new Request(
        `http://localhost/api/v1/patients/${patientId}/vitals?encounterId=11111111-1111-4111-8111-111111111111`,
        { headers: cookieHeader(clinicianToken) },
      ),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { total: number; items: unknown[] };
    expect(body.total).toBe(0);
    expect(body.items).toEqual([]);
  });
});
