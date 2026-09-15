import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  GET as listEncounters,
  POST as createEncounter,
} from "@/app/api/v1/patients/[id]/encounters/route";
import {
  GET as getEncounter,
  PATCH as patchEncounter,
} from "@/app/api/v1/encounters/[id]/route";
import { POST as completeEncounter } from "@/app/api/v1/encounters/[id]/complete/route";
import { POST as cancelEncounter } from "@/app/api/v1/encounters/[id]/cancel/route";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase3B-Test-Password!";
const clinicianEmail = "phase3b.clinician@africare.local";
const nurseEmail = "phase3b.nurse@africare.local";
const outsiderEmail = "phase3b.outsider@africare.local";

function cookieHeader(token: string) {
  return { cookie: `${SESSION_COOKIE_NAME}=${token}` };
}

describe.runIf(runDb)("Phase 3B encounter API (database)", () => {
  let facilityA = "";
  let facilityB = "";
  let clinicianId = "";
  let clinicianToken = "";
  let nurseToken = "";
  let outsiderToken = "";
  let patientId = "";
  let foreignPatientId = "";
  let encounterId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase3b-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "P3B" },
      update: {},
      create: { code: "P3B", name: "Phase3B Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P3B-D" } },
      update: {},
      create: { provinceId: province.id, code: "P3B-D", name: "Phase3B District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "P3B-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "P3B-FAC-A", name: "Phase3B Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "P3B-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "P3B-FAC-B", name: "Phase3B Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE3B_CLINICIAN" },
      update: {},
      create: { code: "PHASE3B_CLINICIAN", name: "Phase3B Clinician", isSystem: true },
    });
    const nurseRole = await prisma.role.upsert({
      where: { code: "PHASE3B_NURSE" },
      update: {},
      create: { code: "PHASE3B_NURSE", name: "Phase3B Nurse", isSystem: true },
    });
    const outsiderRole = await prisma.role.upsert({
      where: { code: "PHASE3B_OUTSIDER" },
      update: {},
      create: { code: "PHASE3B_OUTSIDER", name: "Phase3B Outsider", isSystem: true },
    });

    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.PATIENT_CREATE,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ENCOUNTER_CREATE,
      PERMISSIONS.ENCOUNTER_UPDATE,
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
      PERMISSIONS.ENCOUNTER_CREATE,
      PERMISSIONS.ENCOUNTER_UPDATE,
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
        lastName: "ThreeB",
      },
      create: {
        email: clinicianEmail,
        passwordHash,
        firstName: "Clin",
        lastName: "ThreeB",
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
        lastName: "ThreeB",
      },
      create: {
        email: nurseEmail,
        passwordHash,
        firstName: "Nurse",
        lastName: "ThreeB",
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
        lastName: "ThreeB",
      },
      create: {
        email: outsiderEmail,
        passwordHash,
        firstName: "Out",
        lastName: "ThreeB",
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
        firstName: "Tariro",
        surname: "Moyo",
        dateOfBirth: new Date("1990-05-01T00:00:00.000Z"),
        sex: "FEMALE",
        registeredFacilityId: facilityA,
        createdById: clinicianId,
        isActive: true,
      },
    });
    patientId = patient.id;

    const foreignPatient = await prisma.patient.create({
      data: {
        firstName: "Foreign",
        surname: "Patient",
        dateOfBirth: new Date("1988-01-01T00:00:00.000Z"),
        sex: "MALE",
        registeredFacilityId: facilityB,
        createdById: outsider.id,
        isActive: true,
      },
    });
    foreignPatientId = foreignPatient.id;

    clinicianToken = await createSessionToken({ sub: clinicianId, email: clinicianEmail });
    nurseToken = await createSessionToken({ sub: nurse.id, email: nurseEmail });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsiderEmail });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("rejects unauthenticated create", async () => {
    const response = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(401);
  });

  it("rejects create without ENCOUNTER_CREATE", async () => {
    const response = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({
          facilityId: facilityA,
          encounterType: "OUTPATIENT",
          encounterAt: new Date().toISOString(),
          chiefComplaint: "Fever",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(403);
  });

  it("rejects create for unauthorized facility", async () => {
    const response = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          facilityId: facilityB,
          encounterType: "OUTPATIENT",
          encounterAt: new Date().toISOString(),
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(403);
  });

  it("rejects create for inaccessible patient", async () => {
    const response = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${foreignPatientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          facilityId: facilityA,
          encounterType: "OUTPATIENT",
          encounterAt: new Date().toISOString(),
        }),
      }),
      { params: Promise.resolve({ id: foreignPatientId }) },
    );
    expect(response.status).toBe(404);
  });

  it("rejects invalid payload", async () => {
    const response = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          facilityId: facilityA,
          encounterType: "NOT_A_TYPE",
          encounterAt: "bad",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(400);
  });

  it("creates an encounter for an authorized patient", async () => {
    const response = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          facilityId: facilityA,
          encounterType: "OUTPATIENT",
          encounterAt: new Date("2026-03-01T09:30:00.000Z").toISOString(),
          chiefComplaint: "Chest discomfort",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      encounter: { id: string; status: string; attendingUserId: string | null };
    };
    encounterId = body.encounter.id;
    expect(body.encounter.status).toBe("IN_PROGRESS");
    expect(body.encounter.attendingUserId).toBe(clinicianId);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "encounter.create", entityId: encounterId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("lists encounters newest-first with pagination", async () => {
    await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          facilityId: facilityA,
          encounterType: "FOLLOW_UP",
          encounterAt: new Date("2026-04-01T10:00:00.000Z").toISOString(),
          chiefComplaint: "Follow-up visit",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );

    const response = await listEncounters(
      new Request(
        `http://localhost/api/v1/patients/${patientId}/encounters?page=1&pageSize=10`,
        { headers: cookieHeader(clinicianToken) },
      ),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      items: Array<{ id: string; encounterAt: string; chiefComplaint: string | null }>;
      total: number;
    };
    expect(body.total).toBeGreaterThanOrEqual(2);
    const newest = body.items[0];
    const previous = body.items[1];
    expect(newest).toBeDefined();
    expect(previous).toBeDefined();
    if (!newest || !previous) {
      throw new Error("Expected the encounter list to contain two rows.");
    }
    expect(newest.encounterAt >= previous.encounterAt).toBe(true);
    expect(body.items.some((i) => i.chiefComplaint === "Chest discomfort")).toBe(true);
  });

  it("retrieves an encounter and audits the view", async () => {
    const response = await getEncounter(
      new Request(`http://localhost/api/v1/encounters/${encounterId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      encounter: { id: string; patient: { id: string } };
    };
    expect(body.encounter.id).toBe(encounterId);
    expect(body.encounter.patient.id).toBe(patientId);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "encounter.view", entityId: encounterId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("blocks cross-facility IDOR access", async () => {
    const response = await getEncounter(
      new Request(`http://localhost/api/v1/encounters/${encounterId}`, {
        headers: cookieHeader(outsiderToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(404);
  });

  it("updates an open encounter", async () => {
    const response = await patchEncounter(
      new Request(`http://localhost/api/v1/encounters/${encounterId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ chiefComplaint: "Updated complaint" }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      encounter: { chiefComplaint: string | null };
    };
    expect(body.encounter.chiefComplaint).toBe("Updated complaint");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "encounter.update", entityId: encounterId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("completes an encounter and locks further edits", async () => {
    const complete = await completeEncounter(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/complete`, {
        method: "POST",
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(complete.status).toBe(200);
    const completedBody = (await complete.json()) as {
      encounter: { status: string };
    };
    expect(completedBody.encounter.status).toBe("COMPLETED");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "encounter.complete", entityId: encounterId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");

    const locked = await patchEncounter(
      new Request(`http://localhost/api/v1/encounters/${encounterId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ chiefComplaint: "Should fail" }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(locked.status).toBe(409);
  });

  it("cancels an open encounter", async () => {
    const create = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          facilityId: facilityA,
          encounterType: "EMERGENCY",
          encounterAt: new Date().toISOString(),
          chiefComplaint: "To cancel",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    const created = (await create.json()) as { encounter: { id: string } };

    const cancel = await cancelEncounter(
      new Request(`http://localhost/api/v1/encounters/${created.encounter.id}/cancel`, {
        method: "POST",
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: created.encounter.id }) },
    );
    expect(cancel.status).toBe(200);
    const body = (await cancel.json()) as { encounter: { status: string } };
    expect(body.encounter.status).toBe("CANCELLED");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "encounter.cancel", entityId: created.encounter.id },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("does not hard-delete encounters", async () => {
    const row = await prisma.encounter.findUnique({ where: { id: encounterId } });
    expect(row).not.toBeNull();
    expect(row?.status).toBe("COMPLETED");
  });
});
