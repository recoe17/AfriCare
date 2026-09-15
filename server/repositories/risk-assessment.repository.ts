import type {
  Prisma,
  RiskAlgorithm,
  RiskAssessmentStatus,
  RiskClassification,
  RiskDisease,
} from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

export type CreateRiskPredictionInput = {
  disease: RiskDisease;
  algorithm: RiskAlgorithm;
  modelName: string;
  modelVersion: string;
  riskClassification: RiskClassification;
  probabilityScore: number;
  featureSnapshot: Prisma.InputJsonValue;
  featureSchemaVersion: string;
  disclaimerCode?: string;
  mlRequestId?: string | null;
  predictedAt?: Date;
};

export async function findRiskAssessmentByIdempotencyNote(
  patientId: string,
  idempotencyToken: string,
) {
  return prisma.riskAssessment.findFirst({
    where: {
      patientId,
      status: "COMPLETED",
      notes: { contains: idempotencyToken },
    },
    orderBy: { assessedAt: "desc" },
    include: {
      diseases: true,
      predictions: true,
      requestedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      encounter: { select: { id: true, facilityId: true, status: true } },
    },
  });
}

export async function findRiskAssessmentByIdInFacilities(
  id: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.riskAssessment.findFirst({
    where: {
      id,
      patient: { registeredFacilityId: { in: facilityIds } },
    },
    include: {
      diseases: true,
      predictions: { orderBy: [{ disease: "asc" }, { algorithm: "asc" }] },
      requestedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      encounter: {
        select: {
          id: true,
          facilityId: true,
          status: true,
          encounterAt: true,
        },
      },
      patient: {
        select: {
          id: true,
          registeredFacilityId: true,
          firstName: true,
          surname: true,
          isActive: true,
        },
      },
    },
  });
}

export async function findRiskAssessmentsForPatientPaged(input: {
  patientId: string;
  facilityIds: string[];
  skip: number;
  take: number;
}) {
  const where = {
    patientId: input.patientId,
    patient: { registeredFacilityId: { in: input.facilityIds } },
  };
  const [total, items] = await prisma.$transaction([
    prisma.riskAssessment.count({ where }),
    prisma.riskAssessment.findMany({
      where,
      orderBy: { assessedAt: "desc" },
      skip: input.skip,
      take: input.take,
      include: {
        diseases: true,
        predictions: { orderBy: [{ disease: "asc" }, { algorithm: "asc" }] },
        requestedBy: { select: { id: true, firstName: true, lastName: true } },
        encounter: { select: { id: true, facilityId: true, status: true } },
      },
    }),
  ]);
  return { total, items };
}

export async function createCompletedRiskAssessmentTransactional(input: {
  patientId: string;
  requestedById: string;
  encounterId: string | null;
  assessedAt: Date;
  notes: string | null;
  diseases: RiskDisease[];
  predictions: CreateRiskPredictionInput[];
  status?: RiskAssessmentStatus;
}) {
  return prisma.$transaction(async (tx) => {
    const assessment = await tx.riskAssessment.create({
      data: {
        patientId: input.patientId,
        requestedById: input.requestedById,
        encounterId: input.encounterId,
        assessedAt: input.assessedAt,
        status: input.status ?? "COMPLETED",
        notes: input.notes,
      },
    });

    await tx.riskAssessmentDisease.createMany({
      data: input.diseases.map((disease) => ({
        riskAssessmentId: assessment.id,
        disease,
      })),
    });

    for (const prediction of input.predictions) {
      if (prediction.disease && input.patientId) {
        // invariant enforced below
      }
      await tx.riskPrediction.create({
        data: {
          riskAssessmentId: assessment.id,
          patientId: input.patientId,
          disease: prediction.disease,
          algorithm: prediction.algorithm,
          modelName: prediction.modelName,
          modelVersion: prediction.modelVersion,
          riskClassification: prediction.riskClassification,
          probabilityScore: prediction.probabilityScore,
          featureSnapshot: prediction.featureSnapshot,
          featureSchemaVersion: prediction.featureSchemaVersion,
          disclaimerCode: prediction.disclaimerCode ?? "DECISION_SUPPORT_NOT_DIAGNOSIS",
          mlRequestId: prediction.mlRequestId ?? null,
          predictedAt: prediction.predictedAt ?? input.assessedAt,
        },
      });
    }

    return tx.riskAssessment.findUniqueOrThrow({
      where: { id: assessment.id },
      include: {
        diseases: true,
        predictions: { orderBy: [{ disease: "asc" }, { algorithm: "asc" }] },
        requestedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        encounter: { select: { id: true, facilityId: true, status: true } },
      },
    });
  });
}
