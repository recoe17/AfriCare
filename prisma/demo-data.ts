import type { PrismaClient } from "@prisma/client";

const DEMO_NOTE =
  "DEMONSTRATION ONLY. This stored result was inserted so the screen can show a completed estimate. It was not calculated from this patient's chart, and the model service was not called.";

const CHART_MRN = "DEMO-CHART-001";
const SCORE_MRN = "DEMO-SCORE-001";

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

  const chart = await createPatient(prisma, input, {
    firstName: "Tendai",
    surname: "DemoChart",
    sex: "FEMALE",
    dateOfBirth: new Date("1988-03-14T00:00:00.000Z"),
    mrn: CHART_MRN,
  });
  const scored = await createPatient(prisma, input, {
    firstName: "Rudo",
    surname: "DemoScore",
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

function prediction(
  riskAssessmentId: string,
  patientId: string,
  disease: "DIABETES" | "HYPERTENSION",
  algorithm: "LOGISTIC_REGRESSION",
  modelName: string,
  riskClassification: "HIGH" | "LOW",
  probabilityScore: string,
  predictedAt: Date,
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
    },
    featureSchemaVersion: "demonstration",
    disclaimerCode: "DECISION_SUPPORT_NOT_DIAGNOSIS",
  };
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

async function removePreviousDemo(prisma: PrismaClient) {
  const patients = await prisma.patient.findMany({
    where: { identifiers: { some: { identifierValue: { in: [CHART_MRN, SCORE_MRN] } } } },
    select: { id: true },
  });
  const ids = patients.map((patient) => patient.id);
  if (ids.length > 0) {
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
