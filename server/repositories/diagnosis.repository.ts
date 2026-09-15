import type { DiagnosisType, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

const userBriefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} satisfies Prisma.UserSelect;

const diagnosisInclude = {
  recordedBy: { select: userBriefSelect },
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
} satisfies Prisma.DiagnosisInclude;

export type CreateDiagnosisRecordInput = {
  encounterId: string;
  patientId: string;
  diagnosisName: string;
  diagnosisCode: string | null;
  diagnosisType: DiagnosisType;
  diagnosedAt: Date;
  notes: string | null;
  recordedById: string;
};

export async function createDiagnosisRecord(input: CreateDiagnosisRecordInput) {
  return prisma.diagnosis.create({
    data: {
      encounterId: input.encounterId,
      patientId: input.patientId,
      diagnosisName: input.diagnosisName,
      diagnosisCode: input.diagnosisCode,
      diagnosisType: input.diagnosisType,
      diagnosedAt: input.diagnosedAt,
      notes: input.notes,
      recordedById: input.recordedById,
    },
    include: diagnosisInclude,
  });
}

export async function findDiagnosisByIdInFacilities(
  diagnosisId: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.diagnosis.findFirst({
    where: {
      id: diagnosisId,
      deletedAt: null,
      encounter: {
        facilityId: { in: facilityIds },
        patient: { registeredFacilityId: { in: facilityIds } },
      },
    },
    include: diagnosisInclude,
  });
}

export async function findDiagnosesForPatientPaged(input: {
  patientId: string;
  facilityIds: string[];
  encounterId?: string | undefined;
  skip: number;
  take: number;
}) {
  type ListItem = Prisma.DiagnosisGetPayload<{ include: typeof diagnosisInclude }>;
  if (input.facilityIds.length === 0) {
    return { total: 0, items: [] as ListItem[] };
  }

  const where: Prisma.DiagnosisWhereInput = {
    patientId: input.patientId,
    deletedAt: null,
    ...(input.encounterId ? { encounterId: input.encounterId } : {}),
    encounter: { facilityId: { in: input.facilityIds } },
  };

  const [total, items] = await prisma.$transaction([
    prisma.diagnosis.count({ where }),
    prisma.diagnosis.findMany({
      where,
      include: diagnosisInclude,
      orderBy: [{ diagnosedAt: "desc" }, { createdAt: "desc" }],
      skip: input.skip,
      take: input.take,
    }),
  ]);

  return { total, items };
}
