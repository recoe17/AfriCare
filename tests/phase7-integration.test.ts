import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { POST as createAllergy } from "@/app/api/v1/patients/[id]/allergies/route";
import { GET as getClinicalSummary } from "@/app/api/v1/patients/[id]/clinical-summary/route";
import { POST as createEncounter } from "@/app/api/v1/patients/[id]/encounters/route";
import { GET as getPatient } from "@/app/api/v1/patients/[id]/route";
import { POST as createPatient } from "@/app/api/v1/patients/route";
import { POST as createDiagnosis } from "@/app/api/v1/encounters/[id]/diagnoses/route";
import { POST as createLab } from "@/app/api/v1/encounters/[id]/laboratory-results/route";
import { POST as createMedication } from "@/app/api/v1/encounters/[id]/medications/route";
import { POST as createVital } from "@/app/api/v1/encounters/[id]/vitals/route";
import { GET as dashboardRoute } from "@/app/api/v1/dashboard/route";
import { GET as exportRoute } from "@/app/api/v1/dashboard/export/route";
import { POST as createRisk } from "@/app/api/v1/risk-assessments/route";
import { POST as createCase, GET as listCases } from "@/app/api/v1/surveillance/cases/route";
import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

describe.skipIf(!runDb)("Phase 7 cross-module integration (database)", () => {
  const clinicianEmail = "phase7.clinician@africare.local";
  const officerEmail = "phase7.officer@africare.local";
  const outsiderEmail = "phase7.outsider@africare.local";
  const surname = "Phase7Synthetic";
  let clinicianToken = "";
  let officerToken = "";
  let outsiderToken = "";
  let facilityId = "";
  let otherFacilityId = "";
  let patientId = "";

  beforeAll(async () => {
    const province = await prisma.province.upsert({
      where: { code: "P7" },
      update: {},
      create: { code: "P7", name: "Phase7 Province" },
    });
    const otherProvince = await prisma.province.upsert({
      where: { code: "P7B" },
      update: {},
      create: { code: "P7B", name: "Phase7 Other Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P7-D" } },
      update: {},
      create: { provinceId: province.id, code: "P7-D", name: "Phase7 District" },
    });
    const otherDistrict = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: otherProvince.id, code: "P7-D2" } },
      update: {},
      create: { provinceId: otherProvince.id, code: "P7-D2", name: "Phase7 Other District" },
    });
    const facility = await prisma.facility.upsert({
      where: { code: "P7-FAC" },
      update: {},
      create: { districtId: district.id, code: "P7-FAC", name: "Phase7 Facility" },
    });
    const other = await prisma.facility.upsert({
      where: { code: "P7-FAC-B" },
      update: {},
      create: { districtId: otherDistrict.id, code: "P7-FAC-B", name: "Phase7 Other Facility" },
    });
    facilityId = facility.id;
    otherFacilityId = other.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE7_CLINICIAN" },
      update: {},
      create: { code: "PHASE7_CLINICIAN", name: "Phase7 Clinician", isSystem: true },
    });
    const officerRole = await prisma.role.upsert({
      where: { code: "PHASE7_OFFICER" },
      update: {},
      create: { code: "PHASE7_OFFICER", name: "Phase7 Officer", isSystem: true },
    });
    const outsiderRole = await prisma.role.upsert({
      where: { code: "PHASE7_OUTSIDER" },
      update: {},
      create: { code: "PHASE7_OUTSIDER", name: "Phase7 Outsider", isSystem: true },
    });

    async function grant(roleId: string, codes: string[]) {
      for (const code of codes) {
        const permission = await prisma.permission.upsert({
          where: { code },
          update: {},
          create: { code, name: code },
        });
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId, permissionId: permission.id } },
          update: {},
          create: { roleId, permissionId: permission.id },
        });
      }
    }
    await grant(clinicianRole.id, [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.PATIENT_CREATE,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ENCOUNTER_CREATE,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.VITAL_CREATE,
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.DIAGNOSIS_CREATE,
      PERMISSIONS.MEDICATION_READ,
      PERMISSIONS.MEDICATION_CREATE,
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.ALLERGY_CREATE,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.LAB_RESULT_CREATE,
      PERMISSIONS.RISK_ASSESSMENT_READ,
      PERMISSIONS.RISK_ASSESSMENT_CREATE,
      PERMISSIONS.AUTH_SESSION_READ,
    ]);
    await grant(officerRole.id, [
      PERMISSIONS.SURVEILLANCE_READ,
      PERMISSIONS.SURVEILLANCE_CREATE,
      PERMISSIONS.AUTH_SESSION_READ,
    ]);
    await grant(outsiderRole.id, [PERMISSIONS.PATIENT_READ, PERMISSIONS.AUTH_SESSION_READ]);

    const passwordHash = await hashPassword("AfriCare-Phase7-Test-Password!");
    const clinician = await prisma.user.upsert({
      where: { email: clinicianEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: clinicianEmail, passwordHash, firstName: "Phase7", lastName: "Clinician", status: "ACTIVE" },
    });
    const officer = await prisma.user.upsert({
      where: { email: officerEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: officerEmail, passwordHash, firstName: "Phase7", lastName: "Officer", status: "ACTIVE" },
    });
    const outsider = await prisma.user.upsert({
      where: { email: outsiderEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: outsiderEmail, passwordHash, firstName: "Phase7", lastName: "Outsider", status: "ACTIVE" },
    });
    for (const [person, roleId, assigned] of [
      [clinician, clinicianRole.id, facilityId],
      [officer, officerRole.id, facilityId],
      [outsider, outsiderRole.id, otherFacilityId],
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
    clinicianToken = await createSessionToken({ sub: clinician.id, email: clinician.email });
    officerToken = await createSessionToken({ sub: officer.id, email: officer.email });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsider.email });
  }, 60_000);

  afterAll(async () => {
    const codes = ["P7-FAC", "P7-FAC-B"];
    await prisma.riskPrediction.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.riskAssessmentDisease.deleteMany({
      where: { riskAssessment: { patient: { registeredFacility: { code: { in: codes } } } } },
    });
    await prisma.riskAssessment.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.laboratoryResult.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.medication.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.diagnosis.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.vitalSign.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.patientAllergy.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.surveillanceAlert.deleteMany({ where: { district: { code: { in: ["P7-D", "P7-D2"] } } } });
    await prisma.surveillanceCase.deleteMany({ where: { facility: { code: { in: codes } } } });
    await prisma.encounter.deleteMany({ where: { facility: { code: { in: codes } } } });
    await prisma.patientIdentifier.deleteMany({ where: { patient: { registeredFacility: { code: { in: codes } } } } });
    await prisma.patient.deleteMany({ where: { registeredFacility: { code: { in: codes } } } });
  });

  function authed(token: string, path: string, init?: RequestInit) {
    const headers = new Headers(init?.headers);
    headers.set("cookie", `${SESSION_COOKIE_NAME}=${token}`);
    if (init?.body) headers.set("content-type", "application/json");
    return new Request(`http://localhost${path}`, { ...init, headers });
  }

  it("keeps a synthetic chart, a missing-feature risk request, and a surveillance case in their own scopes", async () => {
    const created = await createPatient(
      authed(clinicianToken, "/api/v1/patients", {
        method: "POST",
        body: JSON.stringify({
          firstName: "Synthetic",
          surname,
          dateOfBirth: "1990-04-02",
          sex: "FEMALE",
          registeredFacilityId: facilityId,
        }),
      }),
    );
    expect(created.status).toBe(201);
    const patient = (await created.json()) as { patient: { id: string } };
    patientId = patient.patient.id;

    const encounterResponse = await createEncounter(
      authed(clinicianToken, `/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        body: JSON.stringify({
          facilityId,
          encounterType: "OUTPATIENT",
          encounterAt: "2026-06-15T12:00:00.000Z",
          chiefComplaint: "Phase 7 synthetic visit",
        }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(encounterResponse.status).toBe(201);
    const encounter = (await encounterResponse.json()) as { encounter: { id: string } };
    const encounterId = encounter.encounter.id;

    const vital = await createVital(
      authed(clinicianToken, `/api/v1/encounters/${encounterId}/vitals`, {
        method: "POST",
        body: JSON.stringify({ heartRate: 72, recordedAt: "2026-06-15T12:05:00.000Z" }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(vital.status).toBe(201);

    const diagnosis = await createDiagnosis(
      authed(clinicianToken, `/api/v1/encounters/${encounterId}/diagnoses`, {
        method: "POST",
        body: JSON.stringify({ diagnosisName: "Synthetic observation", diagnosedAt: "2026-06-15" }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(diagnosis.status).toBe(201);

    const medication = await createMedication(
      authed(clinicianToken, `/api/v1/encounters/${encounterId}/medications`, {
        method: "POST",
        body: JSON.stringify({ medicationName: "Synthetic tablet", dosage: "1 tab" }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(medication.status).toBe(201);

    const allergy = await createAllergy(
      authed(clinicianToken, `/api/v1/patients/${patientId}/allergies`, {
        method: "POST",
        body: JSON.stringify({ allergen: "Synthetic allergen" }),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(allergy.status).toBe(201);

    const lab = await createLab(
      authed(clinicianToken, `/api/v1/encounters/${encounterId}/laboratory-results`, {
        method: "POST",
        body: JSON.stringify({
          testName: "Synthetic panel",
          textualValue: "not detected",
          resultedAt: "2026-06-15T12:10:00.000Z",
        }),
      }),
      { params: Promise.resolve({ id: encounterId }) },
    );
    expect(lab.status).toBe(201);

    const summary = await getClinicalSummary(
      authed(clinicianToken, `/api/v1/patients/${patientId}/clinical-summary`),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(summary.status).toBe(200);
    const summaryBody = await summary.json();
    expect(JSON.stringify(summaryBody)).toContain("Synthetic observation");

    const risk = await createRisk(
      authed(clinicianToken, "/api/v1/risk-assessments", {
        method: "POST",
        body: JSON.stringify({ patientId, diseases: ["DIABETES"] }),
      }),
    );
    expect(risk.status).toBe(422);
    const riskBody = (await risk.json()) as { code: string };
    expect(riskBody.code).toBe("RISK_MISSING_FEATURES");
    expect(await prisma.riskAssessment.count({ where: { patientId } })).toBe(0);

    const hidden = await getPatient(authed(outsiderToken, `/api/v1/patients/${patientId}`), {
      params: Promise.resolve({ id: patientId }),
    });
    expect(hidden.status).toBe(404);

    const surveillance = await createCase(
      authed(officerToken, "/api/v1/surveillance/cases", {
        method: "POST",
        body: JSON.stringify({
          disease: "CHOLERA",
          patientId,
          facilityId,
          reportDate: "2026-06-15",
        }),
      }),
    );
    expect(surveillance.status).toBe(201);
    const listed = await listCases(
      authed(outsiderToken, "/api/v1/surveillance/cases?disease=CHOLERA"),
    );
    expect(listed.status).toBe(403);

    const dashboard = await dashboardRoute(
      authed(clinicianToken, "/api/v1/dashboard?from=2026-06-15&to=2026-06-15"),
    );
    expect(dashboard.status).toBe(200);
    const report = await dashboard.json();
    expect(report.clinical.encounters.recordedInPeriod).toBe(1);
    expect(report.clinical.vitalSignRecords.recordedInPeriod).toBe(1);
    expect(report.clinical.diagnoses.recordedInPeriod).toBe(1);
    expect(report.clinical.laboratoryResults.recordedInPeriod).toBe(1);
    expect(report.ncd.assessmentsInPeriod).toBe(0);
    expect(report.surveillance).toBeUndefined();
    expect(JSON.stringify(report)).not.toContain(surname);

    const officerDash = await dashboardRoute(
      authed(officerToken, "/api/v1/dashboard?from=2026-06-15&to=2026-06-15"),
    );
    const officerBody = await officerDash.json();
    expect(officerBody.clinical).toBeUndefined();
    expect(officerBody.surveillance.byDisease.find((row: { disease: string }) => row.disease === "CHOLERA").eligibleCount).toBe(1);
    expect(officerBody.surveillance.signalLabel).toContain("not a confirmed outbreak");

    const exported = await exportRoute(
      authed(clinicianToken, "/api/v1/dashboard/export?from=2026-06-15&to=2026-06-15"),
    );
    expect(exported.status).toBe(200);
    const csv = await exported.text();
    expect(csv).toContain("vital_records_in_period");
    expect(csv).not.toContain(surname);
    const denied = await exportRoute(new Request("http://localhost/api/v1/dashboard/export"));
    expect(denied.status).toBe(401);
    const otherFacility = await dashboardRoute(
      authed(clinicianToken, `/api/v1/dashboard?facilityId=${otherFacilityId}&from=2026-06-15&to=2026-06-15`),
    );
    expect(otherFacility.status).toBe(404);
  }, 60_000);
});
