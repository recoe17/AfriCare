import { PrismaClient, type Prisma } from "@prisma/client";

import { toAuthenticatedUser } from "../server/domain/auth-context";
import { findUserByEmailForAuth } from "../server/repositories/user.repository";
import { askAfriCare } from "../server/services/assistant.service";
import { getDashboardReport } from "../server/services/dashboard.service";
import { evaluateSurveillance } from "../server/services/surveillance.service";
import { SIGNAL_LABEL } from "../lib/surveillance/rules";
import {
  RANGE_END,
  RANGE_START,
  SYNTHETIC_NOTICE,
  buildSyntheticPlan,
  planSummary,
} from "./synthetic-clinic-plan";

const prisma = new PrismaClient();
const DUPLICATE_IDENTIFIER = "SYN6M-DUPLICATE-CHECK";

async function main() {
  const facility = await prisma.facility.findUnique({
    where: { code: "AFRI-DEMO-01" },
    include: { district: true },
  });
  if (!facility || facility.name !== "AfriCare Demo Clinic" || facility.district.code !== "HRE-CEN") {
    throw new Error("AfriCare Demo Clinic (AFRI-DEMO-01, Harare Central) was not found. Run the development seed first. No rows were inserted.");
  }

  const clinician = await prisma.user.findUnique({ where: { email: "clinician@africare.local" } });
  const adminRecord = await findUserByEmailForAuth("admin@africare.local");
  const clinicianRecord = await findUserByEmailForAuth("clinician@africare.local");
  if (!clinician || !adminRecord || !clinicianRecord) {
    throw new Error("Development admin and clinician users are required. No rows were inserted.");
  }
  const admin = toAuthenticatedUser(adminRecord);
  const clinicianUser = toAuthenticatedUser(clinicianRecord);
  if (!admin.facilities.some((item) => item.code === "AFRI-DEMO-01")) {
    throw new Error("The development admin is not assigned to AfriCare Demo Clinic. No rows were inserted.");
  }

  const plan = buildSyntheticPlan();
  await removePreviousSyntheticRows(facility.id);
  const patientIds = await insertPatients(plan, facility.id, clinician.id);
  const encounterIds = await insertEncounters(plan, patientIds, facility.id, clinician.id);
  await insertClinicalRows(plan, patientIds, encounterIds, facility.id, clinician.id);
  await insertCases(plan, patientIds, facility, clinician.id);
  const alerts = await evaluateWindows(admin);

  const summary = planSummary(plan);
  const report = await getDashboardReport(admin, { from: RANGE_START, to: RANGE_END, facilityId: facility.id });
  const clinicianReport = await getDashboardReport(clinicianUser, { from: RANGE_START, to: RANGE_END, facilityId: facility.id });
  const visits = await askAfriCare(admin, {
    question: "How many visits were recorded?",
    from: RANGE_START,
    to: RANGE_END,
    facilityId: facility.id,
  });
  const cholera = await askAfriCare(admin, {
    question: "How many cholera cases were recorded?",
    from: RANGE_START,
    to: RANGE_END,
    facilityId: facility.id,
  });

  console.log("TEST DATA ONLY. Synthetic AfriCare Demo Clinic rows for 1 April 2026 through 30 September 2026.");
  console.log(JSON.stringify({
    planned: summary,
    alertsCreatedByExistingRules: alerts.created,
    alertEvaluations: alerts.evaluations,
    dashboard: {
      registrations: report.analytics?.registrations,
      visits: report.analytics?.visits,
      laboratories: report.analytics?.laboratories,
      medications: report.analytics?.medications,
        surveillance: report.surveillance?.byDisease ?? null,
        months: {
          registrations: report.analytics?.registrations?.length ?? 0,
          visits: report.analytics?.visits?.length ?? 0,
        },
      clinicianSurveillanceHidden: clinicianReport.surveillance == null,
    },
    ask: {
      visits: visits.counts.recorded,
      cholera: cholera.counts.recorded,
    },
  }, null, 2));

  if (visits.counts.recorded !== summary.encounters) {
    throw new Error(`Ask AfriCare visits ${visits.counts.recorded} did not match planned encounters ${summary.encounters}.`);
  }
  if (cholera.counts.recorded !== summary.cholera) {
    throw new Error(`Ask AfriCare cholera ${cholera.counts.recorded} did not match planned cholera cases ${summary.cholera}.`);
  }
  const choleraRow = report.surveillance?.byDisease.find((row) => row.disease === "CHOLERA");
  const typhoidRow = report.surveillance?.byDisease.find((row) => row.disease === "TYPHOID");
  if (choleraRow?.eligibleCount !== summary.choleraEligible || choleraRow.recordedCount !== summary.cholera) {
    throw new Error("Dashboard cholera totals did not match the synthetic cases.");
  }
  if (typhoidRow?.eligibleCount !== summary.typhoidEligible || typhoidRow.recordedCount !== summary.typhoid) {
    throw new Error("Dashboard typhoid totals did not match the synthetic cases.");
  }
  if ((report.analytics?.registrations?.length ?? 0) < 6 || (report.analytics?.visits?.length ?? 0) < 6) {
    throw new Error("Dashboard monthly series did not include all six months.");
  }
  if (clinicianReport.surveillance != null) {
    throw new Error("Clinician dashboard exposed surveillance.");
  }
}

async function removePreviousSyntheticRows(facilityId: string) {
  await prisma.$executeRaw`
    DELETE FROM surveillance_alerts
    WHERE trigger_reason = ${SIGNAL_LABEL}
      AND metadata->>'windowStart' >= ${RANGE_START}
      AND metadata->>'windowEnd' <= ${RANGE_END}
  `;
  const patients = await prisma.patient.findMany({
    where: {
      registeredFacilityId: facilityId,
      identifiers: { some: { identifierType: "FACILITY_MRN", identifierValue: { startsWith: "SYN6M-" } } },
    },
    select: { id: true },
  });
  const ids = patients.map((patient) => patient.id);
  await prisma.surveillanceCase.deleteMany({
    where: { facilityId, OR: [{ notes: { contains: "SYN6M" } }, ...(ids.length ? [{ patientId: { in: ids } }] : [])] },
  });
  if (ids.length === 0) return;
  await prisma.riskPrediction.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.riskAssessmentDisease.deleteMany({ where: { riskAssessment: { patientId: { in: ids } } } });
  await prisma.riskAssessment.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.laboratoryResult.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.medication.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.diagnosis.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.vitalSign.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.patientAllergy.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.encounter.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.patientIdentifier.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.patient.deleteMany({ where: { id: { in: ids } } });
}

async function insertPatients(
  plan: ReturnType<typeof buildSyntheticPlan>,
  facilityId: string,
  clinicianId: string,
) {
  const created = await prisma.patient.createManyAndReturn({
    data: plan.patients.map((patient) => ({
      registeredFacilityId: facilityId,
      firstName: patient.firstName,
      surname: patient.surname,
      dateOfBirth: new Date(`${patient.dateOfBirth}T00:00:00.000Z`),
      sex: patient.sex,
      phone: patient.phone,
      addressLine: SYNTHETIC_NOTICE,
      cityOrVillage: patient.area,
      createdAt: new Date(`${patient.registeredOn}T08:00:00.000Z`),
      createdById: clinicianId,
    })),
  });
  if (created.length !== plan.patients.length) throw new Error("Patient insert count did not match the plan.");
  const byPhone = new Map(plan.patients.map((patient) => [patient.phone, patient]));
  const ids = new Map<number, string>();
  const identifiers: Prisma.PatientIdentifierCreateManyInput[] = [];
  for (const patient of created) {
    const planned = patient.phone ? byPhone.get(patient.phone) : undefined;
    if (!planned) throw new Error("Synthetic patient could not be matched by its test phone number.");
    ids.set(planned.slot, patient.id);
    identifiers.push({
      patientId: patient.id,
      identifierType: "FACILITY_MRN",
      identifierValue: planned.mrn,
      facilityId,
      isPrimary: true,
    });
    if (planned.duplicateOtherIdentifier) {
      identifiers.push({
        patientId: patient.id,
        identifierType: "OTHER",
        identifierValue: DUPLICATE_IDENTIFIER,
        isPrimary: false,
      });
    }
  }
  await prisma.patientIdentifier.createMany({ data: identifiers });
  return ids;
}

async function insertEncounters(
  plan: ReturnType<typeof buildSyntheticPlan>,
  patientIds: Map<number, string>,
  facilityId: string,
  clinicianId: string,
) {
  const created = await prisma.encounter.createManyAndReturn({
    data: plan.encounters.map((encounter) => {
      const patientId = patientIds.get(encounter.patientSlot);
      if (!patientId) throw new Error(`Missing patient for slot ${encounter.patientSlot}.`);
      return {
        patientId,
        facilityId,
        attendingUserId: clinicianId,
        encounterType: encounter.encounterType,
        encounterAt: new Date(encounter.at),
        chiefComplaint: encounter.chiefComplaint,
        clinicalNotes: `${SYNTHETIC_NOTICE} SYN6M-E${String(encounter.index).padStart(4, "0")}`,
        status: "COMPLETED" as const,
        createdById: clinicianId,
      };
    }),
  });
  const ids = new Map<number, { id: string; patientId: string; at: Date }>();
  for (const encounter of created) {
    const marker = encounter.clinicalNotes?.match(/SYN6M-E(\d{4})/);
    const index = marker?.[1] ? Number(marker[1]) : Number.NaN;
    if (!Number.isInteger(index)) throw new Error("Synthetic encounter marker was missing.");
    ids.set(index, { id: encounter.id, patientId: encounter.patientId, at: encounter.encounterAt });
  }
  return ids;
}

async function insertClinicalRows(
  plan: ReturnType<typeof buildSyntheticPlan>,
  patientIds: Map<number, string>,
  encounterIds: Map<number, { id: string; patientId: string; at: Date }>,
  facilityId: string,
  clinicianId: string,
) {
  const linked = (encounterIndex: number) => {
    const encounter = encounterIds.get(encounterIndex);
    if (!encounter) throw new Error(`Missing encounter ${encounterIndex}.`);
    return encounter;
  };
  await prisma.diagnosis.createMany({
    data: plan.diagnoses.map((diagnosis) => {
      const encounter = linked(diagnosis.encounterIndex);
      return {
        encounterId: encounter.id,
        patientId: encounter.patientId,
        diagnosisName: diagnosis.name,
        diagnosisCode: diagnosis.code,
        diagnosisType: diagnosis.diagnosisType,
        diagnosedAt: new Date(`${encounter.at.toISOString().slice(0, 10)}T00:00:00.000Z`),
        notes: SYNTHETIC_NOTICE,
        recordedById: clinicianId,
      };
    }),
  });
  await prisma.vitalSign.createMany({
    data: plan.vitals.map((vital) => {
      const encounter = linked(vital.encounterIndex);
      return {
        encounterId: encounter.id,
        patientId: encounter.patientId,
        recordedAt: encounter.at,
        systolicBp: vital.systolicBp,
        diastolicBp: vital.diastolicBp,
        heartRate: vital.heartRate,
        temperatureC: vital.temperatureC,
        weightKg: vital.weightKg,
        heightCm: vital.heightCm,
        bmi: vital.bmi,
        recordedById: clinicianId,
      };
    }),
  });
  await prisma.laboratoryResult.createMany({
    data: plan.laboratories.map((lab) => {
      const encounter = linked(lab.encounterIndex);
      return {
        encounterId: encounter.id,
        patientId: encounter.patientId,
        facilityId,
        testName: lab.testName,
        textualValue: lab.textualValue,
        abnormalFlag: "UNKNOWN" as const,
        resultedAt: encounter.at,
        notes: SYNTHETIC_NOTICE,
        recordedById: clinicianId,
      };
    }),
  });
  await prisma.medication.createMany({
    data: plan.medications.map((medication) => {
      const encounter = linked(medication.encounterIndex);
      return {
        encounterId: encounter.id,
        patientId: encounter.patientId,
        medicationName: medication.medicationName,
        dosage: medication.dosage,
        status: "ACTIVE" as const,
        notes: SYNTHETIC_NOTICE,
        prescribedById: clinicianId,
        createdAt: encounter.at,
      };
    }),
  });
  void patientIds;
}

async function insertCases(
  plan: ReturnType<typeof buildSyntheticPlan>,
  patientIds: Map<number, string>,
  facility: { id: string; districtId: string; district: { provinceId: string } },
  clinicianId: string,
) {
  await prisma.surveillanceCase.createMany({
    data: plan.cases.map((item) => ({
      disease: item.disease,
      caseClassification: item.caseClassification,
      status: "OPEN" as const,
      patientId: patientIds.get(item.patientSlot) ?? null,
      facilityId: facility.id,
      districtId: facility.districtId,
      provinceId: facility.district.provinceId,
      reportDate: new Date(`${item.reportDate}T00:00:00.000Z`),
      onsetDate: new Date(`${item.onsetDate}T00:00:00.000Z`),
      notes: `${SYNTHETIC_NOTICE} Synthetic ${item.disease.toLowerCase()} case for chart testing. Not a real outbreak.`,
      reportedById: clinicianId,
    })),
  });
}

async function evaluateWindows(admin: ReturnType<typeof toAuthenticatedUser>) {
  let created = 0;
  let evaluations = 0;
  for (let cursor = new Date(`${RANGE_START}T00:00:00.000Z`); cursor <= new Date(`${RANGE_END}T00:00:00.000Z`); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const result = await evaluateSurveillance(admin, { asOf: cursor.toISOString().slice(0, 10) });
    evaluations += 1;
    created += result.results.filter((row) => row.triggered && row.duplicate !== true).length;
  }
  return { created, evaluations };
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    await prisma.$disconnect();
    process.exit(1);
  });
