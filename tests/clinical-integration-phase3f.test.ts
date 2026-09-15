import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { GET as listPatients, POST as createPatient } from "@/app/api/v1/patients/route";
import { GET as getPatient } from "@/app/api/v1/patients/[id]/route";
import { GET as getClinicalSummary } from "@/app/api/v1/patients/[id]/clinical-summary/route";
import {
  GET as listPatientEncounters,
  POST as createEncounter,
} from "@/app/api/v1/patients/[id]/encounters/route";
import { GET as getEncounter } from "@/app/api/v1/encounters/[id]/route";
import {
  GET as listEncounterVitals,
  POST as createEncounterVital,
} from "@/app/api/v1/encounters/[id]/vitals/route";
import { GET as listPatientVitals } from "@/app/api/v1/patients/[id]/vitals/route";
import {
  GET as listEncounterDiagnoses,
  POST as createEncounterDiagnosis,
} from "@/app/api/v1/encounters/[id]/diagnoses/route";
import { GET as listPatientDiagnoses } from "@/app/api/v1/patients/[id]/diagnoses/route";
import {
  GET as listEncounterMedications,
  POST as createEncounterMedication,
} from "@/app/api/v1/encounters/[id]/medications/route";
import { GET as listPatientMedications } from "@/app/api/v1/patients/[id]/medications/route";
import {
  GET as listPatientAllergies,
  POST as createPatientAllergy,
} from "@/app/api/v1/patients/[id]/allergies/route";
import {
  GET as listEncounterLabs,
  POST as createEncounterLab,
} from "@/app/api/v1/encounters/[id]/laboratory-results/route";
import { GET as listPatientLabs } from "@/app/api/v1/patients/[id]/laboratory-results/route";
import { GET as getVital } from "@/app/api/v1/vitals/[id]/route";
import { GET as getDiagnosis } from "@/app/api/v1/diagnoses/[id]/route";
import { GET as getMedication } from "@/app/api/v1/medications/[id]/route";
import { GET as getAllergy } from "@/app/api/v1/allergies/[id]/route";
import { GET as getLabResult } from "@/app/api/v1/laboratory-results/[id]/route";

const runDb =
  process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase3F-Test-Password!";
const clinicianEmail = "phase3f.clinician@africare.local";
const outsiderEmail = "phase3f.outsider@africare.local";

const CLINICAL_PERMISSIONS = [
  PERMISSIONS.PATIENT_READ,
  PERMISSIONS.PATIENT_CREATE,
  PERMISSIONS.PATIENT_UPDATE,
  PERMISSIONS.ENCOUNTER_READ,
  PERMISSIONS.ENCOUNTER_CREATE,
  PERMISSIONS.ENCOUNTER_UPDATE,
  PERMISSIONS.VITAL_READ,
  PERMISSIONS.VITAL_CREATE,
  PERMISSIONS.DIAGNOSIS_READ,
  PERMISSIONS.DIAGNOSIS_CREATE,
  PERMISSIONS.MEDICATION_READ,
  PERMISSIONS.MEDICATION_CREATE,
  PERMISSIONS.ALLERGY_READ,
  PERMISSIONS.ALLERGY_CREATE,
  PERMISSIONS.ALLERGY_UPDATE,
  PERMISSIONS.LAB_RESULT_READ,
  PERMISSIONS.LAB_RESULT_CREATE,
  PERMISSIONS.AUTH_SESSION_READ,
  PERMISSIONS.AUDIT_LOG_READ,
] as const;

function cookieHeader(token: string) {
  return { cookie: `${SESSION_COOKIE_NAME}=${token}` };
}

async function attachPermissions(roleId: string, codes: readonly string[]) {
  for (const code of codes) {
    const permission = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, name: code },
    });
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId, permissionId: permission.id },
      },
      update: {},
      create: { roleId, permissionId: permission.id },
    });
  }
}

describe.runIf(runDb)("Phase 3F clinical record integration (database)", () => {
  let facilityA = "";
  let facilityB = "";
  let clinicianToken = "";
  let outsiderToken = "";

  let patientId = "";
  let encounterId = "";
  let vitalId = "";
  let diagnosisId = "";
  let medicationId = "";
  let allergyId = "";
  let labResultId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase3f-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "P3F" },
      update: {},
      create: { code: "P3F", name: "Phase3F Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P3F-D" } },
      update: {},
      create: { provinceId: province.id, code: "P3F-D", name: "Phase3F District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "P3F-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "P3F-FAC-A", name: "Phase3F Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "P3F-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "P3F-FAC-B", name: "Phase3F Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE3F_CLINICIAN" },
      update: {},
      create: { code: "PHASE3F_CLINICIAN", name: "Phase3F Clinician", isSystem: true },
    });
    const outsiderRole = await prisma.role.upsert({
      where: { code: "PHASE3F_OUTSIDER" },
      update: {},
      create: { code: "PHASE3F_OUTSIDER", name: "Phase3F Outsider", isSystem: true },
    });

    await attachPermissions(clinicianRole.id, CLINICAL_PERMISSIONS);
    await attachPermissions(outsiderRole.id, CLINICAL_PERMISSIONS);

    const passwordHash = await hashPassword(password);

    const clinician = await prisma.user.upsert({
      where: { email: clinicianEmail },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        firstName: "Phase3F",
        lastName: "Clinician",
      },
      create: {
        email: clinicianEmail,
        passwordHash,
        firstName: "Phase3F",
        lastName: "Clinician",
        status: UserStatus.ACTIVE,
      },
    });
    const outsider = await prisma.user.upsert({
      where: { email: outsiderEmail },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        firstName: "Phase3F",
        lastName: "Outsider",
      },
      create: {
        email: outsiderEmail,
        passwordHash,
        firstName: "Phase3F",
        lastName: "Outsider",
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: clinician.id, roleId: clinicianRole.id } },
      update: {},
      create: { userId: clinician.id, roleId: clinicianRole.id },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: outsider.id, roleId: outsiderRole.id } },
      update: {},
      create: { userId: outsider.id, roleId: outsiderRole.id },
    });

    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: clinician.id, facilityId: facilityA } },
      update: {},
      create: { userId: clinician.id, facilityId: facilityA },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: outsider.id, facilityId: facilityB } },
      update: {},
      create: { userId: outsider.id, facilityId: facilityB },
    });

    clinicianToken = await createSessionToken({ sub: clinician.id, email: clinicianEmail });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsiderEmail });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("workflow 1–7: full clinical record associations + clinical summary", async () => {
    // 1. Register patient
    const createPatientResponse = await createPatient(
      new Request("http://localhost/api/v1/patients", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          firstName: "Tendai",
          surname: "Integration",
          dateOfBirth: "1988-04-12",
          sex: "FEMALE",
          registeredFacilityId: facilityA,
        }),
      }),
    );
    expect(createPatientResponse.status).toBe(201);
    const createdPatient = await createPatientResponse.json();
    patientId = createdPatient.patient.id as string;

    const listResponse = await listPatients(
      new Request(`http://localhost/api/v1/patients?q=Integration&facilityId=${facilityA}`, {
        headers: cookieHeader(clinicianToken),
      }),
    );
    expect(listResponse.status).toBe(200);
    const listed = await listResponse.json();
    expect(listed.items.some((p: { id: string }) => p.id === patientId)).toBe(true);

    const profileResponse = await getPatient(
      new Request(`http://localhost/api/v1/patients/${patientId}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(profileResponse.status).toBe(200);

    // 2. Create encounter
    const createEncounterResponse = await createEncounter(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          facilityId: facilityA,
          encounterType: "OUTPATIENT",
          encounterAt: new Date("2026-09-15T10:30:00.000Z").toISOString(),
          chiefComplaint: "Routine review",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(createEncounterResponse.status).toBe(201);
    const createdEncounter = await createEncounterResponse.json();
    encounterId = createdEncounter.encounter.id as string;
    expect(createdEncounter.encounter.patientId).toBe(patientId);

    const patientEncounters = await listPatientEncounters(
      new Request(`http://localhost/api/v1/patients/${patientId}/encounters`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(patientEncounters.status).toBe(200);
    const encounterList = await patientEncounters.json();
    expect(encounterList.items.some((e: { id: string }) => e.id === encounterId)).toBe(true);

    // 3. Vital signs
    const vitalResponse = await createEncounterVital(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/vitals`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          recordedAt: new Date("2026-09-15T10:34:00.000Z").toISOString(),
          systolicBp: 138,
          diastolicBp: 88,
          heartRate: 82,
          oxygenSaturation: 97,
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(vitalResponse.status).toBe(201);
    const vitalBody = await vitalResponse.json();
    vitalId = vitalBody.vital.id as string;
    expect(vitalBody.vital.patientId).toBe(patientId);
    expect(vitalBody.vital.encounterId).toBe(encounterId);

    const encounterVitals = await listEncounterVitals(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/vitals`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect((await encounterVitals.json()).items.some((v: { id: string }) => v.id === vitalId)).toBe(
      true,
    );

    const patientVitals = await listPatientVitals(
      new Request(`http://localhost/api/v1/patients/${patientId}/vitals`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect((await patientVitals.json()).items.some((v: { id: string }) => v.id === vitalId)).toBe(
      true,
    );

    // 4. Diagnosis
    const diagnosisResponse = await createEncounterDiagnosis(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/diagnoses`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          diagnosisName: "Essential hypertension",
          diagnosisType: "PROVISIONAL",
          diagnosedAt: "2026-09-15",
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(diagnosisResponse.status).toBe(201);
    const diagnosisBody = await diagnosisResponse.json();
    diagnosisId = diagnosisBody.diagnosis.id as string;
    expect(diagnosisBody.diagnosis.patientId).toBe(patientId);
    expect(diagnosisBody.diagnosis.encounterId).toBe(encounterId);

    expect(
      (
        await (
          await listEncounterDiagnoses(
            new Request(`http://localhost/api/v1/encounters/${encounterId}/diagnoses`, {
              headers: cookieHeader(clinicianToken),
            }),
            { params: Promise.resolve({ id: encounterId }) },
          )
        ).json()
      ).items.some((d: { id: string }) => d.id === diagnosisId),
    ).toBe(true);
    expect(
      (
        await (
          await listPatientDiagnoses(
            new Request(`http://localhost/api/v1/patients/${patientId}/diagnoses`, {
              headers: cookieHeader(clinicianToken),
            }),
            { params: Promise.resolve({ id: patientId }) },
          )
        ).json()
      ).items.some((d: { id: string }) => d.id === diagnosisId),
    ).toBe(true);

    // 5. Medication
    const medicationResponse = await createEncounterMedication(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/medications`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          medicationName: "Amlodipine",
          dosage: "5 mg",
          frequency: "once daily",
          startDate: "2026-09-15",
          status: "ACTIVE",
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(medicationResponse.status).toBe(201);
    const medicationBody = await medicationResponse.json();
    medicationId = medicationBody.medication.id as string;
    expect(medicationBody.medication.patientId).toBe(patientId);
    expect(medicationBody.medication.encounterId).toBe(encounterId);

    expect(
      (
        await (
          await listEncounterMedications(
            new Request(`http://localhost/api/v1/encounters/${encounterId}/medications`, {
              headers: cookieHeader(clinicianToken),
            }),
            { params: Promise.resolve({ id: encounterId }) },
          )
        ).json()
      ).items.some((m: { id: string }) => m.id === medicationId),
    ).toBe(true);
    expect(
      (
        await (
          await listPatientMedications(
            new Request(`http://localhost/api/v1/patients/${patientId}/medications`, {
              headers: cookieHeader(clinicianToken),
            }),
            { params: Promise.resolve({ id: patientId }) },
          )
        ).json()
      ).items.some((m: { id: string }) => m.id === medicationId),
    ).toBe(true);

    // 6. Allergy (patient-level)
    const allergyResponse = await createPatientAllergy(
      new Request(`http://localhost/api/v1/patients/${patientId}/allergies`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          allergen: "Penicillin",
          reaction: "Rash",
          severity: "MODERATE",
          status: "ACTIVE",
          recordedAt: new Date("2026-09-15T09:00:00.000Z").toISOString(),
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(allergyResponse.status).toBe(201);
    const allergyBody = await allergyResponse.json();
    allergyId = allergyBody.allergy.id as string;
    expect(allergyBody.allergy.patientId).toBe(patientId);

    const allergyList = await listPatientAllergies(
      new Request(`http://localhost/api/v1/patients/${patientId}/allergies`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect((await allergyList.json()).items.some((a: { id: string }) => a.id === allergyId)).toBe(
      true,
    );

    // 7. Laboratory result
    const labResponse = await createEncounterLab(
      new Request(`http://localhost/api/v1/encounters/${encounterId}/laboratory-results`, {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          testName: "Blood glucose",
          numericValue: 5.6,
          unit: "mmol/L",
          resultedAt: new Date("2026-09-15T11:05:00.000Z").toISOString(),
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(labResponse.status).toBe(201);
    const labBody = await labResponse.json();
    labResultId = labBody.laboratoryResult.id as string;
    expect(labBody.laboratoryResult.patientId).toBe(patientId);
    expect(labBody.laboratoryResult.encounterId).toBe(encounterId);

    expect(
      (
        await (
          await listEncounterLabs(
            new Request(`http://localhost/api/v1/encounters/${encounterId}/laboratory-results`, {
              headers: cookieHeader(clinicianToken),
            }),
            { params: Promise.resolve({ id: encounterId }) },
          )
        ).json()
      ).items.some((r: { id: string }) => r.id === labResultId),
    ).toBe(true);
    expect(
      (
        await (
          await listPatientLabs(
            new Request(`http://localhost/api/v1/patients/${patientId}/laboratory-results`, {
              headers: cookieHeader(clinicianToken),
            }),
            { params: Promise.resolve({ id: patientId }) },
          )
        ).json()
      ).items.some((r: { id: string }) => r.id === labResultId),
    ).toBe(true);

    // Clinical summary + timeline
    const summaryResponse = await getClinicalSummary(
      new Request(`http://localhost/api/v1/patients/${patientId}/clinical-summary`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(summaryResponse.status).toBe(200);
    const summaryBody = await summaryResponse.json();
    const summary = summaryBody.summary;
    expect(summary.patient.id).toBe(patientId);
    expect(summary.activeAllergies.some((a: { id: string }) => a.id === allergyId)).toBe(true);
    expect(summary.recentEncounters.some((e: { id: string }) => e.id === encounterId)).toBe(true);
    expect(summary.recentVitals.some((v: { id: string }) => v.id === vitalId)).toBe(true);
    expect(summary.recentDiagnoses.some((d: { id: string }) => d.id === diagnosisId)).toBe(true);
    expect(summary.recentMedications.some((m: { id: string }) => m.id === medicationId)).toBe(true);
    expect(
      summary.recentLaboratoryResults.some((r: { id: string }) => r.id === labResultId),
    ).toBe(true);

    const kinds = new Set(summary.timeline.map((e: { kind: string }) => e.kind));
    expect(kinds.has("encounter")).toBe(true);
    expect(kinds.has("vital")).toBe(true);
    expect(kinds.has("diagnosis")).toBe(true);
    expect(kinds.has("medication")).toBe(true);
    expect(kinds.has("laboratory_result")).toBe(true);
    expect(kinds.has("allergy")).toBe(true);

    // No cross-patient association
    const [vital, diagnosis, medication, lab] = await Promise.all([
      prisma.vitalSign.findUniqueOrThrow({ where: { id: vitalId } }),
      prisma.diagnosis.findUniqueOrThrow({ where: { id: diagnosisId } }),
      prisma.medication.findUniqueOrThrow({ where: { id: medicationId } }),
      prisma.laboratoryResult.findUniqueOrThrow({ where: { id: labResultId } }),
    ]);
    expect(vital.patientId).toBe(patientId);
    expect(vital.encounterId).toBe(encounterId);
    expect(diagnosis.patientId).toBe(patientId);
    expect(diagnosis.encounterId).toBe(encounterId);
    expect(medication.patientId).toBe(patientId);
    expect(medication.encounterId).toBe(encounterId);
    expect(lab.patientId).toBe(patientId);
    expect(lab.encounterId).toBe(encounterId);
  });

  it("workflow 8 + facility isolation: outsider cannot access Facility A clinical record", async () => {
    expect(patientId).toBeTruthy();
    expect(encounterId).toBeTruthy();

    const attempts = await Promise.all([
      getPatient(
        new Request(`http://localhost/api/v1/patients/${patientId}`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: patientId }) },
      ),
      getEncounter(
        new Request(`http://localhost/api/v1/encounters/${encounterId}`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: encounterId }) },
      ),
      getVital(
        new Request(`http://localhost/api/v1/vitals/${vitalId}`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: vitalId }) },
      ),
      getDiagnosis(
        new Request(`http://localhost/api/v1/diagnoses/${diagnosisId}`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: diagnosisId }) },
      ),
      getMedication(
        new Request(`http://localhost/api/v1/medications/${medicationId}`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: medicationId }) },
      ),
      getAllergy(
        new Request(`http://localhost/api/v1/allergies/${allergyId}`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: allergyId }) },
      ),
      getLabResult(
        new Request(`http://localhost/api/v1/laboratory-results/${labResultId}`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: labResultId }) },
      ),
      getClinicalSummary(
        new Request(`http://localhost/api/v1/patients/${patientId}/clinical-summary`, {
          headers: cookieHeader(outsiderToken),
        }),
        { params: Promise.resolve({ id: patientId }) },
      ),
    ]);

    for (const response of attempts) {
      expect([403, 404]).toContain(response.status);
    }
  });

  it("audit integration: complete workflow produces expected audit actions", async () => {
    expect(patientId).toBeTruthy();

    const actions = [
      "patient.create",
      "patient.view",
      "encounter.create",
      "vital.create",
      "diagnosis.create",
      "medication.create",
      "allergy.create",
      "laboratory_result.create",
    ];

    for (const action of actions) {
      const event = await prisma.auditLog.findFirst({
        where: {
          action,
          OR: [
            { entityId: patientId },
            { entityId: encounterId },
            { entityId: vitalId },
            { entityId: diagnosisId },
            { entityId: medicationId },
            { entityId: allergyId },
            { entityId: labResultId },
          ],
        },
        orderBy: { occurredAt: "desc" },
      });
      expect(event, `expected audit action ${action}`).toBeTruthy();
      expect(event?.outcome).toBe("SUCCESS");
    }
  });
});
