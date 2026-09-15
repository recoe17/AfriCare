import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  GET as listPatientAllergies,
  POST as createPatientAllergy,
} from "@/app/api/v1/patients/[id]/allergies/route";
import {
  GET as getAllergy,
  PATCH as patchAllergy,
} from "@/app/api/v1/allergies/[id]/route";
import {
  GET as listEncounterLabs,
  POST as createEncounterLab,
} from "@/app/api/v1/encounters/[id]/laboratory-results/route";
import { GET as listPatientLabs } from "@/app/api/v1/patients/[id]/laboratory-results/route";
import { GET as getLabResult } from "@/app/api/v1/laboratory-results/[id]/route";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase3E-Test-Password!";
const clinicianEmail = "phase3e.clinician@africare.local";
const nurseEmail = "phase3e.nurse@africare.local";
const outsiderEmail = "phase3e.outsider@africare.local";

function cookieHeader(token: string) {
  return { cookie: `${SESSION_COOKIE_NAME}=${token}` };
}

describe.runIf(runDb)("Phase 3E allergies & laboratory results API (database)", () => {
  let facilityA = "";
  let facilityB = "";
  let clinicianToken = "";
  let nurseToken = "";
  let outsiderToken = "";
  let patientId = "";
  let encounterId = "";
  let cancelledEncounterId = "";
  let foreignEncounterId = "";
  let allergyId = "";
  let labResultId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase3e-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "P3E" },
      update: {},
      create: { code: "P3E", name: "Phase3E Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P3E-D" } },
      update: {},
      create: { provinceId: province.id, code: "P3E-D", name: "Phase3E District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "P3E-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "P3E-FAC-A", name: "Phase3E Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "P3E-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "P3E-FAC-B", name: "Phase3E Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE3E_CLINICIAN" },
      update: {},
      create: { code: "PHASE3E_CLINICIAN", name: "Phase3E Clinician", isSystem: true },
    });
    const nurseRole = await prisma.role.upsert({
      where: { code: "PHASE3E_NURSE" },
      update: {},
      create: { code: "PHASE3E_NURSE", name: "Phase3E Nurse", isSystem: true },
    });
    const outsiderRole = await prisma.role.upsert({
      where: { code: "PHASE3E_OUTSIDER" },
      update: {},
      create: { code: "PHASE3E_OUTSIDER", name: "Phase3E Outsider", isSystem: true },
    });

    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.ALLERGY_CREATE,
      PERMISSIONS.ALLERGY_UPDATE,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.LAB_RESULT_CREATE,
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

    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ]) {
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
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.ALLERGY_CREATE,
      PERMISSIONS.ALLERGY_UPDATE,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.LAB_RESULT_CREATE,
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
        lastName: "ThreeE",
      },
      create: {
        email: clinicianEmail,
        passwordHash,
        firstName: "Clin",
        lastName: "ThreeE",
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
        lastName: "ThreeE",
      },
      create: {
        email: nurseEmail,
        passwordHash,
        firstName: "Nurse",
        lastName: "ThreeE",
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
        lastName: "ThreeE",
      },
      create: {
        email: outsiderEmail,
        passwordHash,
        firstName: "Out",
        lastName: "ThreeE",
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
        firstName: "Allergy",
        surname: "Patient",
        dateOfBirth: new Date("1991-02-02T00:00:00.000Z"),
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
        surname: "Allergy",
        dateOfBirth: new Date("1980-01-01T00:00:00.000Z"),
        sex: "MALE",
        registeredFacilityId: facilityB,
        createdById: outsider.id,
        isActive: true,
      },
    });

    const encounter = await prisma.encounter.create({
      data: {
        patientId,
        facilityId: facilityA,
        encounterType: "OUTPATIENT",
        encounterAt: new Date("2026-09-12T09:00:00.000Z"),
        status: "IN_PROGRESS",
        createdById: clinician.id,
      },
    });
    encounterId = encounter.id;

    const cancelled = await prisma.encounter.create({
      data: {
        patientId,
        facilityId: facilityA,
        encounterType: "OUTPATIENT",
        encounterAt: new Date("2026-09-13T09:00:00.000Z"),
        status: "CANCELLED",
        createdById: clinician.id,
      },
    });
    cancelledEncounterId = cancelled.id;

    const foreignEncounter = await prisma.encounter.create({
      data: {
        patientId: foreignPatient.id,
        facilityId: facilityB,
        encounterType: "OUTPATIENT",
        encounterAt: new Date("2026-09-12T10:00:00.000Z"),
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

  it("rejects unauthenticated allergy create", async () => {
    const response = await createPatientAllergy(
      new Request(`http://localhost/api/v1/patients/${patientId}/allergies`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ allergen: "Penicillin" }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(401);
  });

  it("rejects allergy create without ALLERGY_CREATE", async () => {
    const response = await createPatientAllergy(
      new Request(`http://localhost/api/v1/patients/${patientId}/allergies`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({ allergen: "Penicillin" }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(403);
  });

  it("creates and updates an allergy", async () => {
    const response = await createPatientAllergy(
      new Request(`http://localhost/api/v1/patients/${patientId}/allergies`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          allergen: "Penicillin",
          reaction: "Rash",
          severity: "SEVERE",
          status: "ACTIVE",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      allergy: { id: string; allergen: string; status: string };
    };
    allergyId = body.allergy.id;
    expect(body.allergy.allergen).toBe("Penicillin");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "allergy.create", entityId: allergyId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");

    const patch = await patchAllergy(
      new Request(`http://localhost/api/v1/allergies/${allergyId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ status: "RESOLVED" }),
      }),
      { params: Promise.resolve({ id: allergyId }) },
    );
    expect(patch.status).toBe(200);
    const patched = (await patch.json()) as { allergy: { status: string; allergen: string } };
    expect(patched.allergy.status).toBe("RESOLVED");
    expect(patched.allergy.allergen).toBe("Penicillin");
  });

  it("lists and retrieves allergies with IDOR protection", async () => {
    const list = await listPatientAllergies(
      new Request(`http://localhost/api/v1/patients/${patientId}/allergies`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(list.status).toBe(200);
    const listBody = (await list.json()) as { total: number };
    expect(listBody.total).toBeGreaterThanOrEqual(1);

    const get = await getAllergy(
      new Request(`http://localhost/api/v1/allergies/${allergyId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: allergyId }) },
    );
    expect(get.status).toBe(200);

    const idor = await getAllergy(
      new Request(`http://localhost/api/v1/allergies/${allergyId}`, {
        headers: cookieHeader(outsiderToken),
      }),
      { params: Promise.resolve({ id: allergyId }) },
    );
    expect(idor.status).toBe(404);
  });

  it("rejects unauthenticated lab create", async () => {
    const response = await createEncounterLab(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/laboratory-results`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          testName: "Glucose",
          numericValue: 6.2,
          resultedAt: new Date().toISOString(),
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(401);
  });

  it("rejects lab create without LAB_RESULT_CREATE", async () => {
    const response = await createEncounterLab(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/laboratory-results`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({
          testName: "Glucose",
          numericValue: 6.2,
          resultedAt: new Date().toISOString(),
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(403);
  });

  it("rejects lab on cancelled encounter", async () => {
    const response = await createEncounterLab(
      new Request(
        `http://localhost/api/v1/encounters/${cancelledEncounterId}/laboratory-results`,
        {
          method: "POST",
          headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
          body: JSON.stringify({
            testName: "Glucose",
            numericValue: 6.2,
            resultedAt: new Date().toISOString(),
          }),
        },
      ),
      { params: Promise.resolve({ id: cancelledEncounterId }) },
    );
    expect(response.status).toBe(409);
  });

  it("rejects lab on inaccessible encounter", async () => {
    const response = await createEncounterLab(
      new Request(
        `http://localhost/api/v1/encounters/${foreignEncounterId}/laboratory-results`,
        {
          method: "POST",
          headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
          body: JSON.stringify({
            testName: "Glucose",
            numericValue: 6.2,
            resultedAt: new Date().toISOString(),
          }),
        },
      ),
      { params: Promise.resolve({ id: foreignEncounterId }) },
    );
    expect(response.status).toBe(404);
  });

  it("creates a laboratory result and preserves history", async () => {
    const response = await createEncounterLab(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/laboratory-results`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          testName: "Blood Glucose",
          testCode: "GLU",
          numericValue: 6.2,
          unit: "mmol/L",
          referenceRange: "3.9-6.1",
          abnormalFlag: "HIGH",
          resultedAt: new Date("2026-09-12T10:30:00.000Z").toISOString(),
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      laboratoryResult: {
        id: string;
        patientId: string;
        numericValue: number | null;
        abnormalFlag: string;
      };
    };
    labResultId = body.laboratoryResult.id;
    expect(body.laboratoryResult.patientId).toBe(patientId);
    expect(body.laboratoryResult.numericValue).toBe(6.2);
    expect(body.laboratoryResult.abnormalFlag).toBe("HIGH");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "laboratory_result.create", entityId: labResultId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");

    const row = await prisma.laboratoryResult.findUnique({ where: { id: labResultId } });
    expect(row?.deletedAt).toBeNull();
  });

  it("lists and retrieves laboratory results with IDOR protection", async () => {
    const encounterList = await listEncounterLabs(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/laboratory-results`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(encounterList.status).toBe(200);

    const patientList = await listPatientLabs(
      new Request(`http://localhost/api/v1/patients/${patientId}/laboratory-results`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(patientList.status).toBe(200);
    const listBody = (await patientList.json()) as {
      items: Array<{ resultedAt: string }>;
      total: number;
    };
    expect(listBody.total).toBeGreaterThanOrEqual(1);

    const get = await getLabResult(
      new Request(`http://localhost/api/v1/laboratory-results/${labResultId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: labResultId }) },
    );
    expect(get.status).toBe(200);

    const viewAudit = await prisma.auditLog.findFirst({
      where: { action: "laboratory_result.view", entityId: labResultId },
      orderBy: { occurredAt: "desc" },
    });
    expect(viewAudit?.outcome).toBe("SUCCESS");

    const idor = await getLabResult(
      new Request(`http://localhost/api/v1/laboratory-results/${labResultId}`, {
        headers: cookieHeader(outsiderToken),
      }),
      { params: Promise.resolve({ id: labResultId }) },
    );
    expect(idor.status).toBe(404);
  });
});
