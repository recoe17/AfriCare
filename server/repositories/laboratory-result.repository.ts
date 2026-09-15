import type { LabAbnormalFlag, Prisma } from "@prisma/client";
import { Prisma as PrismaNS } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

const userBriefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} satisfies Prisma.UserSelect;

const labInclude = {
  recordedBy: { select: userBriefSelect },
  facility: { select: { id: true, code: true, name: true } },
  encounter: {
    select: {
      id: true,
      facilityId: true,
      patientId: true,
      status: true,
      encounterAt: true,
      facility: { select: { id: true, code: true, name: true } },
    },
  },
} satisfies Prisma.LaboratoryResultInclude;

export type CreateLaboratoryResultRecordInput = {
  encounterId: string;
  patientId: string;
  facilityId: string | null;
  testName: string;
  testCode: string | null;
  numericValue: number | null;
  textualValue: string | null;
  unit: string | null;
  referenceRange: string | null;
  abnormalFlag: LabAbnormalFlag;
  resultedAt: Date;
  notes: string | null;
  recordedById: string;
};

export async function createLaboratoryResultRecord(
  input: CreateLaboratoryResultRecordInput,
) {
  return prisma.laboratoryResult.create({
    data: {
      encounterId: input.encounterId,
      patientId: input.patientId,
      facilityId: input.facilityId,
      testName: input.testName,
      testCode: input.testCode,
      numericValue:
        input.numericValue === null ? null : new PrismaNS.Decimal(input.numericValue),
      textualValue: input.textualValue,
      unit: input.unit,
      referenceRange: input.referenceRange,
      abnormalFlag: input.abnormalFlag,
      resultedAt: input.resultedAt,
      notes: input.notes,
      recordedById: input.recordedById,
    },
    include: labInclude,
  });
}

export async function findLaboratoryResultByIdInFacilities(
  resultId: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.laboratoryResult.findFirst({
    where: {
      id: resultId,
      deletedAt: null,
      encounter: {
        facilityId: { in: facilityIds },
        patient: { registeredFacilityId: { in: facilityIds } },
      },
    },
    include: labInclude,
  });
}

export async function findLaboratoryResultsForPatientPaged(input: {
  patientId: string;
  facilityIds: string[];
  encounterId?: string | undefined;
  skip: number;
  take: number;
}) {
  type ListItem = Prisma.LaboratoryResultGetPayload<{ include: typeof labInclude }>;
  if (input.facilityIds.length === 0) {
    return { total: 0, items: [] as ListItem[] };
  }

  const where: Prisma.LaboratoryResultWhereInput = {
    patientId: input.patientId,
    deletedAt: null,
    ...(input.encounterId ? { encounterId: input.encounterId } : {}),
    encounter: { facilityId: { in: input.facilityIds } },
  };

  const [total, items] = await prisma.$transaction([
    prisma.laboratoryResult.count({ where }),
    prisma.laboratoryResult.findMany({
      where,
      include: labInclude,
      orderBy: [{ resultedAt: "desc" }, { createdAt: "desc" }],
      skip: input.skip,
      take: input.take,
    }),
  ]);

  return { total, items };
}
