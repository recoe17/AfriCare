import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  GET as listEncounterDiagnoses,
  POST as createEncounterDiagnosis,
} from "@/app/api/v1/encounters/[id]/diagnoses/route";
import { GET as listPatientDiagnoses } from "@/app/api/v1/patients/[id]/diagnoses/route";
import { GET as getDiagnosis } from "@/app/api/v1/diagnoses/[id]/route";
import {
  GET as listEncounterMedications,
  POST as createEncounterMedication,
} from "@/app/api/v1/encounters/[id]/medications/route";
import { GET as listPatientMedications } from "@/app/api/v1/patients/[id]/medications/route";
import {
  GET as getMedication,
  PATCH as patchMedication,
} from "@/app/api/v1/medications/[id]/route";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase3D-Test-Password!";
const clinicianEmail = "phase3d.clinician@africare.local";
const nurseEmail = "phase3d.nurse@africare.local";
const outsiderEmail = "phase3d.outsider@africare.local";

function cookieHeader(token: string) {
  return { cookie: `${SESSION_COOKIE_NAME}=${token}` };
}

describe.runIf(runDb)("Phase 3D diagnoses & medications API (database)", () => {
  let facilityA = "";
  let facilityB = "";
  let clinicianToken = "";
  let nurseToken = "";
  let outsiderToken = "";
  let patientId = "";
  let encounterId = "";
  let cancelledEncounterId = "";
  let foreignEncounterId = "";
  let diagnosisId = "";
  let medicationId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase3d-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "P3D" },
      update: {},
      create: { code: "P3D", name: "Phase3D Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P3D-D" } },
      update: {},
      create: { provinceId: province.id, code: "P3D-D", name: "Phase3D District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "P3D-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "P3D-FAC-A", name: "Phase3D Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "P3D-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "P3D-FAC-B", name: "Phase3D Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE3D_CLINICIAN" },
      update: {},
      create: { code: "PHASE3D_CLINICIAN", name: "Phase3D Clinician", isSystem: true },
    });
    const nurseRole = await prisma.role.upsert({
      where: { code: "PHASE3D_NURSE" },
      update: {},
      create: { code: "PHASE3D_NURSE", name: "Phase3D Nurse", isSystem: true },
    });
    const outsiderRole = await prisma.role.upsert({
      where: { code: "PHASE3D_OUTSIDER" },
      update: {},
      create: { code: "PHASE3D_OUTSIDER", name: "Phase3D Outsider", isSystem: true },
    });

    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.DIAGNOSIS_CREATE,
      PERMISSIONS.MEDICATION_READ,
      PERMISSIONS.MEDICATION_CREATE,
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
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.MEDICATION_READ,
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
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.DIAGNOSIS_CREATE,
      PERMISSIONS.MEDICATION_READ,
      PERMISSIONS.MEDICATION_CREATE,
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
        lastName: "ThreeD",
      },
      create: {
        email: clinicianEmail,
        passwordHash,
        firstName: "Clin",
        lastName: "ThreeD",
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
        lastName: "ThreeD",
      },
      create: {
        email: nurseEmail,
        passwordHash,
        firstName: "Nurse",
        lastName: "ThreeD",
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
        lastName: "ThreeD",
      },
      create: {
        email: outsiderEmail,
        passwordHash,
        firstName: "Out",
        lastName: "ThreeD",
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
        firstName: "Dx",
        surname: "Patient",
        dateOfBirth: new Date("1988-06-15T00:00:00.000Z"),
        sex: "MALE",
        registeredFacilityId: facilityA,
        createdById: clinician.id,
        isActive: true,
      },
    });
    patientId = patient.id;

    const foreignPatient = await prisma.patient.create({
      data: {
        firstName: "Foreign",
        surname: "Dx",
        dateOfBirth: new Date("1975-01-01T00:00:00.000Z"),
        sex: "FEMALE",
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
        encounterAt: new Date("2026-09-10T09:00:00.000Z"),
        chiefComplaint: "Follow-up",
        status: "IN_PROGRESS",
        createdById: clinician.id,
        attendingUserId: clinician.id,
      },
    });
    encounterId = encounter.id;

    const cancelled = await prisma.encounter.create({
      data: {
        patientId,
        facilityId: facilityA,
        encounterType: "OUTPATIENT",
        encounterAt: new Date("2026-09-11T09:00:00.000Z"),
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
        encounterAt: new Date("2026-09-10T11:00:00.000Z"),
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

  it("rejects unauthenticated diagnosis create", async () => {
    const response = await createEncounterDiagnosis(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/diagnoses`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          diagnosisName: "Hypertension",
          diagnosedAt: "2026-09-10",
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(401);
  });

  it("rejects diagnosis create without DIAGNOSIS_CREATE", async () => {
    const response = await createEncounterDiagnosis(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/diagnoses`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({
          diagnosisName: "Hypertension",
          diagnosedAt: "2026-09-10",
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(403);
  });

  it("rejects diagnosis on cancelled encounter", async () => {
    const response = await createEncounterDiagnosis(
      new Request(`http://localhost/api/v1/encounters/${cancelledEncounterId}/diagnoses`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          diagnosisName: "Hypertension",
          diagnosedAt: "2026-09-10",
        }),
      }),
      { params: Promise.resolve({ id: cancelledEncounterId }) },
    );
    expect(response.status).toBe(409);
  });

  it("rejects diagnosis on inaccessible encounter", async () => {
    const response = await createEncounterDiagnosis(
      new Request(`http://localhost/api/v1/encounters/${foreignEncounterId}/diagnoses`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          diagnosisName: "Hypertension",
          diagnosedAt: "2026-09-10",
        }),
      }),
      { params: Promise.resolve({ id: foreignEncounterId }) },
    );
    expect(response.status).toBe(404);
  });

  it("creates a diagnosis", async () => {
    const response = await createEncounterDiagnosis(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/diagnoses`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          diagnosisName: "Essential hypertension",
          diagnosisCode: "I10",
          diagnosisType: "CONFIRMED",
          diagnosedAt: "2026-09-10",
          notes: "Clinician documented",
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      diagnosis: { id: string; patientId: string; diagnosisName: string };
    };
    diagnosisId = body.diagnosis.id;
    expect(body.diagnosis.patientId).toBe(patientId);
    expect(body.diagnosis.diagnosisName).toBe("Essential hypertension");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "diagnosis.create", entityId: diagnosisId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("lists and retrieves diagnoses with audit", async () => {
    const list = await listEncounterDiagnoses(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/diagnoses`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(list.status).toBe(200);
    const listBody = (await list.json()) as { total: number };
    expect(listBody.total).toBeGreaterThanOrEqual(1);

    const patientList = await listPatientDiagnoses(
      new Request(`http://localhost/api/v1/patients/${patientId}/diagnoses`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(patientList.status).toBe(200);

    const get = await getDiagnosis(
      new Request(`http://localhost/api/v1/diagnoses/${diagnosisId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: diagnosisId }) },
    );
    expect(get.status).toBe(200);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "diagnosis.view", entityId: diagnosisId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("blocks cross-facility diagnosis IDOR", async () => {
    const response = await getDiagnosis(
      new Request(`http://localhost/api/v1/diagnoses/${diagnosisId}`, {
        headers: cookieHeader(outsiderToken),
      }),
      { params: Promise.resolve({ id: diagnosisId }) },
    );
    expect(response.status).toBe(404);
  });

  it("rejects medication create without MEDICATION_CREATE", async () => {
    const response = await createEncounterMedication(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/medications`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({ medicationName: "Amlodipine" }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(403);
  });

  it("rejects medication on cancelled encounter", async () => {
    const response = await createEncounterMedication(
      new Request(`http://localhost/api/v1/encounters/${cancelledEncounterId}/medications`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ medicationName: "Amlodipine" }),
      }),
      { params: Promise.resolve({ id: cancelledEncounterId }) },
    );
    expect(response.status).toBe(409);
  });

  it("creates a medication and updates status", async () => {
    const response = await createEncounterMedication(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/medications`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          medicationName: "Amlodipine",
          dosage: "5 mg",
          route: "oral",
          frequency: "once daily",
          startDate: "2026-09-10",
          status: "ACTIVE",
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      medication: { id: string; status: string; dosage: string | null };
    };
    medicationId = body.medication.id;
    expect(body.medication.status).toBe("ACTIVE");
    expect(body.medication.dosage).toBe("5 mg");

    const createAudit = await prisma.auditLog.findFirst({
      where: { action: "medication.create", entityId: medicationId },
      orderBy: { occurredAt: "desc" },
    });
    expect(createAudit?.outcome).toBe("SUCCESS");

    const patch = await patchMedication(
      new Request(`http://localhost/api/v1/medications/${medicationId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ status: "COMPLETED" }),
      }),
      { params: Promise.resolve({ id: medicationId }) },
    );
    expect(patch.status).toBe(200);
    const patched = (await patch.json()) as { medication: { status: string; dosage: string | null } };
    expect(patched.medication.status).toBe("COMPLETED");
    expect(patched.medication.dosage).toBe("5 mg");

    const statusAudit = await prisma.auditLog.findFirst({
      where: { action: "medication.status_update", entityId: medicationId },
      orderBy: { occurredAt: "desc" },
    });
    expect(statusAudit?.outcome).toBe("SUCCESS");

    const reactivate = await patchMedication(
      new Request(`http://localhost/api/v1/medications/${medicationId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ status: "ACTIVE" }),
      }),
      { params: Promise.resolve({ id: medicationId }) },
    );
    expect(reactivate.status).toBe(409);
  });

  it("lists medications and blocks IDOR", async () => {
    const list = await listEncounterMedications(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/medications`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(list.status).toBe(200);
    const listBody = (await list.json()) as { total: number };
    expect(listBody.total).toBeGreaterThanOrEqual(1);

    const patientList = await listPatientMedications(
      new Request(`http://localhost/api/v1/patients/${patientId}/medications`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(patientList.status).toBe(200);

    const get = await getMedication(
      new Request(`http://localhost/api/v1/medications/${medicationId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: medicationId }) },
    );
    expect(get.status).toBe(200);

    const idor = await getMedication(
      new Request(`http://localhost/api/v1/medications/${medicationId}`, {
        headers: cookieHeader(outsiderToken),
      }),
      { params: Promise.resolve({ id: medicationId }) },
    );
    expect(idor.status).toBe(404);
  });

  it("does not hard-delete diagnosis or medication records", async () => {
    const diagnosis = await prisma.diagnosis.findUnique({ where: { id: diagnosisId } });
    const medication = await prisma.medication.findUnique({ where: { id: medicationId } });
    expect(diagnosis).not.toBeNull();
    expect(medication).not.toBeNull();
    expect(diagnosis?.deletedAt).toBeNull();
    expect(medication?.deletedAt).toBeNull();
  });
});
