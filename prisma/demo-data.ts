import type { PrismaClient } from "@prisma/client";

import {
  NCD_OVERVIEW_NOTE,
  NCD_OVERVIEW_SNAPSHOT_FLAG,
  NCD_OVERVIEW_TARGET,
  attachPatternsToRegister,
  ncdOverviewScorePatterns,
} from "../lib/research/demo-prediction-overview";
import { DEMO_SCORABLE_MRN, DEMO_SCORABLE_MRNS, DEMO_SCORABLE_PREFIX } from "../lib/risk/demo-scorable-chart";

const DEMO_NOTE =
  "DEMONSTRATION ONLY. This stored result was inserted so the screen can show a completed estimate. It was not calculated from this patient's chart, and the model service was not called.";

const CHART_MRN = DEMO_SCORABLE_MRN;
const SCORE_MRN = "DEMO-SCORE-001";

const DEMO_CHART_PEOPLE: Array<{
  firstName: string;
  surname: string;
  sex: "FEMALE" | "MALE";
  dateOfBirth: Date;
  mrn: string;
}> = [
  { firstName: "Tendai", surname: "Moyo", sex: "FEMALE", dateOfBirth: new Date("1988-03-14T00:00:00.000Z"), mrn: "DEMO-CHART-001" },
  { firstName: "Tafadzwa", surname: "Ndlovu", sex: "MALE", dateOfBirth: new Date("1979-07-21T00:00:00.000Z"), mrn: "DEMO-CHART-002" },
  { firstName: "Nyasha", surname: "Sibanda", sex: "FEMALE", dateOfBirth: new Date("1991-01-09T00:00:00.000Z"), mrn: "DEMO-CHART-003" },
  { firstName: "Farai", surname: "Ncube", sex: "MALE", dateOfBirth: new Date("1984-11-30T00:00:00.000Z"), mrn: "DEMO-CHART-004" },
  { firstName: "Chipo", surname: "Dube", sex: "FEMALE", dateOfBirth: new Date("1972-05-18T00:00:00.000Z"), mrn: "DEMO-CHART-005" },
  { firstName: "Tinashe", surname: "Mpofu", sex: "MALE", dateOfBirth: new Date("1968-09-04T00:00:00.000Z"), mrn: "DEMO-CHART-006" },
  { firstName: "Rumbidzai", surname: "Khumalo", sex: "FEMALE", dateOfBirth: new Date("1995-12-12T00:00:00.000Z"), mrn: "DEMO-CHART-007" },
  { firstName: "Kudzai", surname: "Zhou", sex: "MALE", dateOfBirth: new Date("1982-02-28T00:00:00.000Z"), mrn: "DEMO-CHART-008" },
  { firstName: "Precious", surname: "Nyathi", sex: "FEMALE", dateOfBirth: new Date("1977-08-07T00:00:00.000Z"), mrn: "DEMO-CHART-009" },
  { firstName: "Blessing", surname: "Phiri", sex: "MALE", dateOfBirth: new Date("1965-04-16T00:00:00.000Z"), mrn: "DEMO-CHART-010" },
];
const EXTRA_DEMO_CHARTS = DEMO_CHART_PEOPLE.filter((chart) => chart.mrn !== CHART_MRN);

export async function seedDemonstrationData(
  prisma: PrismaClient,
  input: {
    clinicianId: string;
    facilityId: string;
    districtId: string;
    provinceId: string;
  },
) {
  await removePreviousDemo(prisma);

  const chartPerson = DEMO_CHART_PEOPLE[0];
  if (!chartPerson) throw new Error("DEMO-CHART-001 identity is missing.");
  const chart = await createPatient(prisma, input, chartPerson);
  const scored = await createPatient(prisma, input, {
    firstName: "Rudo",
    surname: "Chari",
    sex: "MALE",
    dateOfBirth: new Date("1976-11-02T00:00:00.000Z"),
    mrn: SCORE_MRN,
  });

  const visitAt = daysAgo(2);
  const chartEncounter = await createVisit(prisma, input, chart.id, visitAt, "DEMO chart visit");
  const scoredEncounter = await createVisit(prisma, input, scored.id, visitAt, "DEMO scored visit");

  await prisma.vitalSign.create({
    data: {
      encounterId: chartEncounter,
      patientId: chart.id,
      recordedAt: visitAt,
      systolicBp: 128,
      diastolicBp: 82,
      heartRate: 76,
      weightKg: 72,
      heightCm: 168,
      bmi: 25.51,
      recordedById: input.clinicianId,
    },
  });
  await prisma.diagnosis.create({
    data: {
      encounterId: chartEncounter,
      patientId: chart.id,
      diagnosisName: "Demonstration observation",
      diagnosisType: "PROVISIONAL",
      diagnosedAt: dateOnly(visitAt),
      notes: "Dummy clinical text for the demonstration chart.",
      recordedById: input.clinicianId,
    },
  });
  await prisma.medication.create({
    data: {
      encounterId: chartEncounter,
      patientId: chart.id,
      medicationName: "Demonstration tablet",
      dosage: "1 tablet",
      frequency: "Once daily",
      prescribedById: input.clinicianId,
    },
  });
  await prisma.patientAllergy.create({
    data: {
      patientId: chart.id,
      allergen: "Demonstration allergen",
      reaction: "Rash",
      severity: "MILD",
      recordedById: input.clinicianId,
    },
  });
  await prisma.laboratoryResult.create({
    data: {
      encounterId: chartEncounter,
      patientId: chart.id,
      facilityId: input.facilityId,
      testName: "Demonstration panel",
      textualValue: "No result of clinical concern in this dummy row",
      resultedAt: visitAt,
      recordedById: input.clinicianId,
    },
  });
  await ensureExtraDemoCharts(prisma, input, visitAt);

  const assessment = await prisma.riskAssessment.create({
    data: {
      patientId: scored.id,
      requestedById: input.clinicianId,
      encounterId: scoredEncounter,
      assessedAt: visitAt,
      status: "COMPLETED",
      notes: DEMO_NOTE,
    },
  });
  await prisma.riskAssessmentDisease.createMany({
    data: [
      { riskAssessmentId: assessment.id, disease: "DIABETES" },
      { riskAssessmentId: assessment.id, disease: "HYPERTENSION" },
    ],
  });
  await prisma.riskPrediction.createMany({
    data: [
      prediction(assessment.id, scored.id, "DIABETES", "LOGISTIC_REGRESSION", "LR-DIABETES-001", "HIGH", "0.720000", visitAt),
      prediction(assessment.id, scored.id, "HYPERTENSION", "LOGISTIC_REGRESSION", "LR-HYPERTENSION-001", "LOW", "0.310000", visitAt),
    ],
  });

  for (let offset = 0; offset < 5; offset += 1) {
    await prisma.surveillanceCase.create({
      data: {
        disease: "CHOLERA",
        caseClassification: "SUSPECTED",
        status: "OPEN",
        facilityId: input.facilityId,
        districtId: input.districtId,
        provinceId: input.provinceId,
        reportDate: dateOnly(daysAgo(offset)),
        notes: "Dummy cholera case for the demonstration workspace. Not a real outbreak record.",
        reportedById: input.clinicianId,
      },
    });
  }
  await prisma.surveillanceCase.create({
    data: {
      disease: "TYPHOID",
      caseClassification: "PROBABLE",
      status: "UNDER_INVESTIGATION",
      facilityId: input.facilityId,
      districtId: input.districtId,
      provinceId: input.provinceId,
      reportDate: dateOnly(daysAgo(1)),
      notes: "Dummy typhoid case for the demonstration workspace.",
      reportedById: input.clinicianId,
    },
  });
  await prisma.surveillanceAlert.create({
    data: {
      disease: "CHOLERA",
      geoLevel: "DISTRICT",
      districtId: input.districtId,
      provinceId: input.provinceId,
      alertLevel: "MODERATE",
      triggerReason: "Demonstration signal. Not a confirmed outbreak.",
      observedCaseCount: 5,
      thresholdValue: 5,
      detectedAt: new Date(),
      status: "ACTIVE",
      metadata: {
        demonstration: true,
        signalLabel: "Potential surveillance signal requiring public-health review. This is not a confirmed outbreak.",
      },
    },
  });
}

export async function assignNcdOverviewToExistingPatients(
  prisma: PrismaClient,
  input: { clinicianId: string; facilityId: string },
) {
  const poc = await prisma.patient.findMany({
    where: { identifiers: { some: { identifierValue: { startsWith: "POC-" } } } },
    select: { id: true },
  });
  await deletePatientsByIds(prisma, poc.map((patient) => patient.id));

  const previous = await prisma.riskPrediction.findMany({
    where: { featureSnapshot: { path: [NCD_OVERVIEW_SNAPSHOT_FLAG], equals: true } },
    select: { riskAssessmentId: true, patientId: true },
  });
  const previousAssessmentIds = [...new Set(previous.map((row) => row.riskAssessmentId))];
  if (previousAssessmentIds.length > 0) {
    await prisma.riskPrediction.deleteMany({ where: { riskAssessmentId: { in: previousAssessmentIds } } });
    await prisma.riskAssessmentDisease.deleteMany({ where: { riskAssessmentId: { in: previousAssessmentIds } } });
    await prisma.riskAssessment.deleteMany({ where: { id: { in: previousAssessmentIds } } });
  }

  const register = await prisma.patient.findMany({
    where: {
      registeredFacilityId: input.facilityId,
      isActive: true,
      identifiers: {
        some: {
          identifierType: "FACILITY_MRN",
          identifierValue: { startsWith: "SYN6M-" },
        },
      },
    },
    include: { identifiers: { where: { identifierType: "FACILITY_MRN", isPrimary: true } } },
    orderBy: [{ surname: "asc" }, { firstName: "asc" }],
    take: NCD_OVERVIEW_TARGET,
  });
  if (register.length === 0) {
    throw new Error("No SYN6M clinic records were found. Seed the synthetic clinic dataset first.");
  }

  const people = attachPatternsToRegister(
    register.map((patient) => ({
      code: patient.identifiers[0]?.identifierValue ?? patient.id,
      firstName: patient.firstName,
      surname: patient.surname,
      sex: patient.sex === "MALE" ? "MALE" : "FEMALE",
    })),
  );
  const assessedAt = new Date("2026-06-15T09:00:00.000Z");
  const patterns = ncdOverviewScorePatterns();
  for (const [index, patient] of register.entries()) {
    const person = people[index];
    const scores = person?.scores ?? patterns[index];
    if (!scores) continue;
    const assessment = await prisma.riskAssessment.create({
      data: {
        patientId: patient.id,
        requestedById: input.clinicianId,
        assessedAt,
        status: "COMPLETED",
        notes: NCD_OVERVIEW_NOTE,
      },
    });
    const diseases = ["DIABETES", "HYPERTENSION", "CARDIOVASCULAR_DISEASE"] as const;
    await prisma.riskAssessmentDisease.createMany({
      data: diseases.map((disease) => ({ riskAssessmentId: assessment.id, disease })),
    });
    await prisma.riskPrediction.createMany({
      data: diseases.map((disease) =>
        prediction(
          assessment.id,
          patient.id,
          disease,
          "LOGISTIC_REGRESSION",
          scores[disease].modelId,
          scores[disease].predictedClass === 1 ? "HIGH" : "LOW",
          scores[disease].probability.toFixed(6),
          assessedAt,
          true,
        ),
      ),
    });
  }
  return register.length;
}

function prediction(
  riskAssessmentId: string,
  patientId: string,
  disease: "DIABETES" | "HYPERTENSION" | "CARDIOVASCULAR_DISEASE",
  algorithm: "LOGISTIC_REGRESSION",
  modelName: string,
  riskClassification: "HIGH" | "LOW",
  probabilityScore: string,
  predictedAt: Date,
  ncdOverviewAssignment = false,
) {
  return {
    riskAssessmentId,
    patientId,
    disease,
    algorithm,
    modelName,
    modelVersion: "demonstration",
    riskClassification,
    probabilityScore,
    predictedAt,
    featureSnapshot: {
      demonstration: true,
      notice: "Not extracted from the AfriCare chart and not sent to the model service.",
      ...(ncdOverviewAssignment ? { [NCD_OVERVIEW_SNAPSHOT_FLAG]: true } : {}),
    },
    featureSchemaVersion: "demonstration",
    disclaimerCode: "DECISION_SUPPORT_NOT_DIAGNOSIS",
  };
}

async function deletePatientsByIds(prisma: PrismaClient, ids: string[]) {
  if (ids.length === 0) return;
  await prisma.riskPrediction.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.riskAssessmentDisease.deleteMany({ where: { riskAssessment: { patientId: { in: ids } } } });
  await prisma.riskAssessment.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.laboratoryResult.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.medication.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.diagnosis.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.vitalSign.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.patientAllergy.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.surveillanceCase.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.encounter.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.patientIdentifier.deleteMany({ where: { patientId: { in: ids } } });
  await prisma.patient.deleteMany({ where: { id: { in: ids } } });
}

async function createPatient(
  prisma: PrismaClient,
  input: { clinicianId: string; facilityId: string },
  patient: {
    firstName: string;
    surname: string;
    sex: "FEMALE" | "MALE";
    dateOfBirth: Date;
    mrn: string;
  },
) {
  return prisma.patient.create({
    data: {
      registeredFacilityId: input.facilityId,
      firstName: patient.firstName,
      surname: patient.surname,
      dateOfBirth: patient.dateOfBirth,
      sex: patient.sex,
      createdById: input.clinicianId,
      identifiers: {
        create: {
          identifierType: "FACILITY_MRN",
          identifierValue: patient.mrn,
          facilityId: input.facilityId,
          isPrimary: true,
        },
      },
    },
  });
}

async function createVisit(
  prisma: PrismaClient,
  input: { clinicianId: string; facilityId: string },
  patientId: string,
  encounterAt: Date,
  chiefComplaint: string,
) {
  const encounter = await prisma.encounter.create({
    data: {
      patientId,
      facilityId: input.facilityId,
      attendingUserId: input.clinicianId,
      encounterType: "OUTPATIENT",
      encounterAt,
      chiefComplaint,
      status: "COMPLETED",
      createdById: input.clinicianId,
    },
  });
  return encounter.id;
}

export async function ensureExtraDemoCharts(
  prisma: PrismaClient,
  input: { clinicianId: string; facilityId: string },
  visitAt = daysAgo(2),
) {
  const existing = await prisma.patientIdentifier.findMany({
    where: { identifierValue: { in: DEMO_SCORABLE_MRNS } },
    select: { identifierValue: true },
  });
  const have = new Set(existing.map((row) => row.identifierValue));
  for (const person of DEMO_CHART_PEOPLE) {
    await prisma.patient.updateMany({
      where: { identifiers: { some: { identifierValue: person.mrn } } },
      data: { firstName: person.firstName, surname: person.surname, sex: person.sex },
    });
  }
  await prisma.patient.updateMany({
    where: { identifiers: { some: { identifierValue: SCORE_MRN } } },
    data: { firstName: "Rudo", surname: "Chari" },
  });
  for (const chart of EXTRA_DEMO_CHARTS) {
    if (have.has(chart.mrn)) continue;
    const patient = await createPatient(prisma, input, chart);
    const encounterId = await createVisit(prisma, input, patient.id, visitAt, "DEMO chart visit");
    await prisma.vitalSign.create({
      data: {
        encounterId,
        patientId: patient.id,
        recordedAt: visitAt,
        systolicBp: 128,
        diastolicBp: 82,
        heartRate: 76,
        weightKg: 72,
        heightCm: 168,
        bmi: 25.51,
        recordedById: input.clinicianId,
      },
    });
  }
}

async function removePreviousDemo(prisma: PrismaClient) {
  const patients = await prisma.patient.findMany({
    where: {
      identifiers: {
        some: {
          OR: [
            { identifierValue: { in: [CHART_MRN, SCORE_MRN, ...DEMO_SCORABLE_MRNS] } },
            { identifierValue: { startsWith: DEMO_SCORABLE_PREFIX } },
            { identifierValue: { startsWith: "POC-" } },
          ],
        },
      },
    },
    select: { id: true },
  });
  await deletePatientsByIds(prisma, patients.map((patient) => patient.id));
  await prisma.surveillanceCase.deleteMany({
    where: { notes: { contains: "Dummy" }, facility: { code: "AFRI-DEMO-01" } },
  });
  await prisma.surveillanceAlert.deleteMany({
    where: { triggerReason: { startsWith: "Demonstration signal" }, district: { code: "HRE-CEN" } },
  });
}

function daysAgo(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(9, 0, 0, 0);
  return date;
}

function dateOnly(value: Date) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}
