/**
 * TEST DATA ONLY.
 * Inserts the SYNMC companion batch across AFRI-DEMO-02…06.
 * Does not touch SYN6M, demonstration chart/score patients, or surveillance alerts.
 */
import { PrismaClient, type Prisma } from "@prisma/client";

import {
  MULTI_CLINIC_DUPLICATE_IDENTIFIER,
  MULTI_CLINIC_FACILITY_PLANS,
  MULTI_CLINIC_MARKER,
  MULTI_CLINIC_NOTICE,
  MULTI_CLINIC_RANGE_END,
  MULTI_CLINIC_RANGE_START,
  buildMultiClinicPlan,
  companionFacilityIdsForCleanup,
  multiClinicPlanSummary,
} from "./multi-clinic-plan";

const prisma = new PrismaClient();

async function main() {
  const facilities = await loadCompanionFacilities();
  const clinician = await prisma.user.findUnique({ where: { email: "clinician@africare.local" } });
  if (!clinician) {
    throw new Error("Development clinician is required. No multi-clinic rows were inserted.");
  }

  const plan = buildMultiClinicPlan();
  // registeredFacilityId / facilityId are UUIDs — never pass Map keys (facility codes).
  await removePreviousMultiClinicRows(companionFacilityIdsForCleanup(facilities.values()));

  const patientIds = await insertPatients(plan, facilities, clinician.id);
  const encounterIds = await insertEncounters(plan, patientIds, facilities, clinician.id);
  await insertClinicalRows(plan, encounterIds, facilities, clinician.id);
  await insertCases(plan, patientIds, facilities, clinician.id);

  const summary = multiClinicPlanSummary(plan);
  const syn6mStillPresent = await prisma.patient.count({
    where: {
      identifiers: { some: { identifierType: "FACILITY_MRN", identifierValue: { startsWith: "SYN6M-" } } },
    },
  });
  const companionPatients = await prisma.patient.count({
    where: {
      identifiers: { some: { identifierType: "FACILITY_MRN", identifierValue: { startsWith: `${MULTI_CLINIC_MARKER}-` } } },
    },
  });
  const demoPatients = await prisma.patient.count({
    where: {
      identifiers: {
        some: {
          identifierType: "FACILITY_MRN",
          OR: [
            { identifierValue: { startsWith: "DEMO-CHART-" } },
            { identifierValue: "DEMO-SCORE-001" },
          ],
        },
      },
    },
  });
  console.log(
    `TEST DATA ONLY. Synthetic multi-clinic companion rows (${MULTI_CLINIC_MARKER}) for ${MULTI_CLINIC_RANGE_START} through ${MULTI_CLINIC_RANGE_END}.`,
  );
  console.log(
    JSON.stringify(
      {
        planned: summary,
        verified: {
          companionPatients,
          syn6mPatientsUntouched: syn6mStillPresent,
          demonstrationPatientsPresent: demoPatients,
          alertsUntouched: true,
          evaluationNotRun: true,
        },
      },
      null,
      2,
    ),
  );

  if (companionPatients !== summary.patients) {
    throw new Error(`Companion patient count ${companionPatients} did not match planned ${summary.patients}.`);
  }
  if (syn6mStillPresent < 1) {
    throw new Error("SYN6M patients are missing after the multi-clinic companion seed. Aborting with verification failure.");
  }
}

async function loadCompanionFacilities() {
  const map = new Map<
    string,
    { id: string; code: string; districtId: string; provinceId: string; districtCode: string }
  >();
  for (const definition of MULTI_CLINIC_FACILITY_PLANS) {
    const facility = await prisma.facility.findUnique({
      where: { code: definition.code },
      include: { district: true },
    });
    if (!facility || facility.district.code !== definition.districtCode) {
      throw new Error(
        `Demonstration facility ${definition.code} (${definition.districtCode}) was not found. Run npm run db:seed first. No rows were inserted.`,
      );
    }
    map.set(definition.code, {
      id: facility.id,
      code: facility.code,
      districtId: facility.districtId,
      provinceId: facility.district.provinceId,
      districtCode: facility.district.code,
    });
  }
  const host = await prisma.facility.findUnique({ where: { code: "AFRI-DEMO-01" } });
  if (!host) {
    throw new Error("AfriCare Demo Clinic (AFRI-DEMO-01) was not found. No rows were inserted.");
  }
  return map;
}

/**
 * Deletes only SYNMC-marked patients and their clinical / case rows.
 * Does not delete surveillance alerts, SYN6M patients, or demonstration patients.
 */
async function removePreviousMultiClinicRows(facilityIds: string[]) {
  // Defensive: facilityIds must already be UUIDs from companionFacilityIdsForCleanup.
  companionFacilityIdsForCleanup(facilityIds.map((id) => ({ id })));
  const patients = await prisma.patient.findMany({
    where: {
      registeredFacilityId: { in: facilityIds },
      identifiers: {
        some: { identifierType: "FACILITY_MRN", identifierValue: { startsWith: `${MULTI_CLINIC_MARKER}-` } },
      },
    },
    select: { id: true },
  });
  const ids = patients.map((patient) => patient.id);

  await prisma.surveillanceCase.deleteMany({
    where: {
      facilityId: { in: facilityIds },
      OR: [
        { notes: { contains: MULTI_CLINIC_MARKER } },
        ...(ids.length ? [{ patientId: { in: ids } }] : []),
      ],
    },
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
  plan: ReturnType<typeof buildMultiClinicPlan>,
  facilities: Map<string, { id: string; code: string }>,
  clinicianId: string,
) {
  const created = await prisma.patient.createManyAndReturn({
    data: plan.patients.map((patient) => {
      const facility = facilities.get(patient.facilityCode);
      if (!facility) throw new Error(`Missing facility ${patient.facilityCode}.`);
      return {
        registeredFacilityId: facility.id,
        firstName: patient.firstName,
        surname: patient.surname,
        dateOfBirth: new Date(`${patient.dateOfBirth}T00:00:00.000Z`),
        sex: patient.sex,
        phone: patient.phone,
        addressLine: MULTI_CLINIC_NOTICE,
        cityOrVillage: patient.area,
        createdAt: new Date(`${patient.registeredOn}T08:00:00.000Z`),
        createdById: clinicianId,
      };
    }),
  });
  if (created.length !== plan.patients.length) {
    throw new Error("Multi-clinic patient insert count did not match the plan.");
  }

  const byPhone = new Map(plan.patients.map((patient) => [patient.phone, patient]));
  const ids = new Map<number, string>();
  const identifiers: Prisma.PatientIdentifierCreateManyInput[] = [];
  for (const patient of created) {
    const planned = patient.phone ? byPhone.get(patient.phone) : undefined;
    if (!planned) throw new Error("Multi-clinic patient could not be matched by its test phone number.");
    const facility = facilities.get(planned.facilityCode);
    if (!facility) throw new Error(`Missing facility ${planned.facilityCode}.`);
    ids.set(planned.globalSlot, patient.id);
    identifiers.push({
      patientId: patient.id,
      identifierType: "FACILITY_MRN",
      identifierValue: planned.mrn,
      facilityId: facility.id,
      isPrimary: true,
    });
    if (planned.duplicateOtherIdentifier) {
      identifiers.push({
        patientId: patient.id,
        identifierType: "OTHER",
        identifierValue: MULTI_CLINIC_DUPLICATE_IDENTIFIER,
        isPrimary: false,
      });
    }
  }
  await prisma.patientIdentifier.createMany({ data: identifiers });
  return ids;
}

async function insertEncounters(
  plan: ReturnType<typeof buildMultiClinicPlan>,
  patientIds: Map<number, string>,
  facilities: Map<string, { id: string }>,
  clinicianId: string,
) {
  const created = await prisma.encounter.createManyAndReturn({
    data: plan.encounters.map((encounter) => {
      const patientId = patientIds.get(encounter.patientGlobalSlot);
      const facility = facilities.get(encounter.facilityCode);
      if (!patientId || !facility) {
        throw new Error(`Missing patient or facility for multi-clinic encounter ${encounter.index}.`);
      }
      return {
        patientId,
        facilityId: facility.id,
        attendingUserId: clinicianId,
        encounterType: encounter.encounterType,
        encounterAt: new Date(encounter.at),
        chiefComplaint: encounter.chiefComplaint,
        clinicalNotes: `${MULTI_CLINIC_NOTICE} ${MULTI_CLINIC_MARKER}-E${String(encounter.index).padStart(4, "0")}`,
        status: "COMPLETED" as const,
        createdById: clinicianId,
      };
    }),
  });

  const ids = new Map<number, { id: string; patientId: string; at: Date; facilityId: string }>();
  for (const encounter of created) {
    const marker = encounter.clinicalNotes?.match(new RegExp(`${MULTI_CLINIC_MARKER}-E(\\d{4})`));
    const index = marker?.[1] ? Number(marker[1]) : Number.NaN;
    if (!Number.isInteger(index)) throw new Error("Multi-clinic encounter marker was missing.");
    ids.set(index, {
      id: encounter.id,
      patientId: encounter.patientId,
      at: encounter.encounterAt,
      facilityId: encounter.facilityId,
    });
  }
  return ids;
}

async function insertClinicalRows(
  plan: ReturnType<typeof buildMultiClinicPlan>,
  encounterIds: Map<number, { id: string; patientId: string; at: Date; facilityId: string }>,
  facilities: Map<string, { id: string }>,
  clinicianId: string,
) {
  const linked = (encounterIndex: number) => {
    const encounter = encounterIds.get(encounterIndex);
    if (!encounter) throw new Error(`Missing multi-clinic encounter ${encounterIndex}.`);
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
        notes: MULTI_CLINIC_NOTICE,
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
        facilityId: encounter.facilityId,
        testName: lab.testName,
        textualValue: lab.textualValue,
        abnormalFlag: "UNKNOWN" as const,
        resultedAt: encounter.at,
        notes: MULTI_CLINIC_NOTICE,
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
        notes: MULTI_CLINIC_NOTICE,
        prescribedById: clinicianId,
        createdAt: encounter.at,
      };
    }),
  });

  void facilities;
}

async function insertCases(
  plan: ReturnType<typeof buildMultiClinicPlan>,
  patientIds: Map<number, string>,
  facilities: Map<string, { id: string; districtId: string; provinceId: string }>,
  clinicianId: string,
) {
  await prisma.surveillanceCase.createMany({
    data: plan.cases.map((item) => {
      const facility = facilities.get(item.facilityCode);
      if (!facility) throw new Error(`Missing facility ${item.facilityCode} for surveillance case.`);
      return {
        disease: item.disease,
        caseClassification: item.caseClassification,
        status: "OPEN" as const,
        patientId: patientIds.get(item.patientGlobalSlot) ?? null,
        facilityId: facility.id,
        districtId: facility.districtId,
        provinceId: facility.provinceId,
        reportDate: new Date(`${item.reportDate}T00:00:00.000Z`),
        onsetDate: new Date(`${item.onsetDate}T00:00:00.000Z`),
        notes: `${MULTI_CLINIC_NOTICE} Synthetic ${item.disease.toLowerCase()} case for multi-clinic chart testing. Not a real outbreak.`,
        reportedById: clinicianId,
      };
    }),
  });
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
