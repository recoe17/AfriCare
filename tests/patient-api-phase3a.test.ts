import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { GET as listPatients, POST as createPatient } from "@/app/api/v1/patients/route";
import {
  DELETE as deactivatePatient,
  GET as getPatient,
  PATCH as patchPatient,
} from "@/app/api/v1/patients/[id]/route";
import { POST as reactivatePatient } from "@/app/api/v1/patients/[id]/reactivate/route";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase3A-Test-Password!";
const clinicianEmail = "phase3a.clinician@africare.local";
const nurseEmail = "phase3a.nurse@africare.local";

function cookieHeader(token: string) {
  return { cookie: `${SESSION_COOKIE_NAME}=${token}` };
}

describe.runIf(runDb)("Phase 3A patient API (database)", () => {
  let facilityA = "";
  let facilityB = "";
  let clinicianId = "";
  let nurseId = "";
  let clinicianToken = "";
  let nurseToken = "";
  let createdPatientId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase3a-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "P3A" },
      update: {},
      create: { code: "P3A", name: "Phase3A Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P3A-D" } },
      update: {},
      create: { provinceId: province.id, code: "P3A-D", name: "Phase3A District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "P3A-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "P3A-FAC-A", name: "Phase3A Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "P3A-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "P3A-FAC-B", name: "Phase3A Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE3A_CLINICIAN" },
      update: {},
      create: { code: "PHASE3A_CLINICIAN", name: "Phase3A Clinician", isSystem: true },
    });
    const nurseRole = await prisma.role.upsert({
      where: { code: "PHASE3A_NURSE" },
      update: {},
      create: { code: "PHASE3A_NURSE", name: "Phase3A Nurse", isSystem: true },
    });

    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.PATIENT_CREATE,
      PERMISSIONS.PATIENT_UPDATE,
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

    const nurseRead = await prisma.permission.upsert({
      where: { code: PERMISSIONS.PATIENT_READ },
      update: {},
      create: { code: PERMISSIONS.PATIENT_READ, name: PERMISSIONS.PATIENT_READ },
    });
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: nurseRole.id, permissionId: nurseRead.id },
      },
      update: {},
      create: { roleId: nurseRole.id, permissionId: nurseRead.id },
    });

    const passwordHash = await hashPassword(password);
    const clinician = await prisma.user.upsert({
      where: { email: clinicianEmail },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        firstName: "Clin",
        lastName: "ThreeA",
      },
      create: {
        email: clinicianEmail,
        passwordHash,
        firstName: "Clin",
        lastName: "ThreeA",
        status: UserStatus.ACTIVE,
      },
    });
    clinicianId = clinician.id;

    const nurse = await prisma.user.upsert({
      where: { email: nurseEmail },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        firstName: "Nurse",
        lastName: "ThreeA",
      },
      create: {
        email: nurseEmail,
        passwordHash,
        firstName: "Nurse",
        lastName: "ThreeA",
        status: UserStatus.ACTIVE,
      },
    });
    nurseId = nurse.id;

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: clinicianId, roleId: clinicianRole.id } },
      update: {},
      create: { userId: clinicianId, roleId: clinicianRole.id },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: nurseId, roleId: nurseRole.id } },
      update: {},
      create: { userId: nurseId, roleId: nurseRole.id },
    });

    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: clinicianId, facilityId: facilityA } },
      update: { isPrimary: true },
      create: { userId: clinicianId, facilityId: facilityA, isPrimary: true },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: nurseId, facilityId: facilityA } },
      update: { isPrimary: true },
      create: { userId: nurseId, facilityId: facilityA, isPrimary: true },
    });

    clinicianToken = await createSessionToken({ sub: clinicianId, email: clinicianEmail });
    nurseToken = await createSessionToken({ sub: nurseId, email: nurseEmail });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("rejects unauthenticated create", async () => {
    const response = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("rejects create without PATIENT_CREATE", async () => {
    const response = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({
          firstName: "Tariro",
          surname: "Ncube",
          dateOfBirth: "1995-03-12",
          sex: "FEMALE",
          registeredFacilityId: facilityA,
        }),
      }),
    );
    expect(response.status).toBe(403);
  });

  it("rejects create for unauthorized facility", async () => {
    const response = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          firstName: "Tariro",
          surname: "Ncube",
          dateOfBirth: "1995-03-12",
          sex: "FEMALE",
          registeredFacilityId: facilityB,
        }),
      }),
    );
    expect(response.status).toBe(403);
  });

  it("rejects future date of birth", async () => {
    const response = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          firstName: "Tariro",
          surname: "Ncube",
          dateOfBirth: "2099-01-01",
          sex: "FEMALE",
          registeredFacilityId: facilityA,
        }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("creates a patient with generated MRN", async () => {
    const response = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          firstName: "Tariro",
          surname: "Ncube",
          dateOfBirth: "1995-03-12",
          sex: "FEMALE",
          registeredFacilityId: facilityA,
          nationalId: `NAT-P3A-${Date.now()}`,
        }),
      }),
    );
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.patient.id).toBeTruthy();
    expect(body.patient.identifiers.some((i: { identifierType: string }) => i.identifierType === "FACILITY_MRN")).toBe(
      true,
    );
    createdPatientId = body.patient.id;

    const audit = await prisma.auditLog.findFirst({
      where: { action: "patient.create", entityId: createdPatientId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("rejects duplicate national ID", async () => {
    const nationalId = `NAT-DUP-${Date.now()}`;
    const first = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          firstName: "One",
          surname: "Dup",
          dateOfBirth: "1990-01-01",
          sex: "MALE",
          registeredFacilityId: facilityA,
          nationalId,
        }),
      }),
    );
    expect(first.status).toBe(201);

    const second = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          firstName: "Two",
          surname: "Dup",
          dateOfBirth: "1991-01-01",
          sex: "FEMALE",
          registeredFacilityId: facilityA,
          nationalId,
        }),
      }),
    );
    expect(second.status).toBe(409);
  });

  it("lists and searches patients without national IDs in list payload", async () => {
    const response = await listPatients(
      new Request(`http://localhost/api/v1/patients?q=Ncube&facilityId=${facilityA}`, {
        headers: cookieHeader(clinicianToken),
      }),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toMatch(/NAT-/);
    expect(body.items[0].facilityMrn).toBeTruthy();
  });

  it("returns patient profile and audits view", async () => {
    const response = await getPatient(
      new Request(`http://localhost/api/v1/patients/${createdPatientId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: createdPatientId }) },
    );
    expect(response.status).toBe(200);
    const audit = await prisma.auditLog.findFirst({
      where: { action: "patient.view", entityId: createdPatientId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("updates demographics", async () => {
    const response = await patchPatient(
      new Request(`http://localhost/api/v1/patients/${createdPatientId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ phone: "+263771112233" }),
      }),
      { params: Promise.resolve({ id: createdPatientId }) },
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.patient.phone).toBe("+263771112233");
  });

  it("soft-deactivates and reactivates without hard delete", async () => {
    const deactivated = await deactivatePatient(
      new Request(`http://localhost/api/v1/patients/${createdPatientId}`, {
        method: "DELETE",
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: createdPatientId }) },
    );
    expect(deactivated.status).toBe(200);
    const deactivatedBody = await deactivated.json();
    expect(deactivatedBody.patient.isActive).toBe(false);
    expect(deactivatedBody.patient.deletedAt).toBeTruthy();

    const stillThere = await prisma.patient.findUnique({ where: { id: createdPatientId } });
    expect(stillThere).toBeTruthy();

    const reactivated = await reactivatePatient(
      new Request(`http://localhost/api/v1/patients/${createdPatientId}/reactivate`, {
        method: "POST",
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: createdPatientId }) },
    );
    expect(reactivated.status).toBe(200);
    const reactivatedBody = await reactivated.json();
    expect(reactivatedBody.patient.isActive).toBe(true);
    expect(reactivatedBody.patient.deletedAt).toBeNull();
  });

  it("nurse can read but not update", async () => {
    const list = await listPatients(
      new Request("http://localhost/api/v1/patients", {
        headers: cookieHeader(nurseToken),
      }),
    );
    expect(list.status).toBe(200);

    const update = await patchPatient(
      new Request(`http://localhost/api/v1/patients/${createdPatientId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({ phone: "+263700000000" }),
      }),
      { params: Promise.resolve({ id: createdPatientId }) },
    );
    expect(update.status).toBe(403);
  });
});
