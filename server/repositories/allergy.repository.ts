import type { AllergySeverity, AllergyStatus, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

const userBriefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} satisfies Prisma.UserSelect;

const allergyInclude = {
  recordedBy: { select: userBriefSelect },
  patient: {
    select: {
      id: true,
      registeredFacilityId: true,
      isActive: true,
      firstName: true,
      surname: true,
    },
  },
} satisfies Prisma.PatientAllergyInclude;

export type CreateAllergyRecordInput = {
  patientId: string;
  allergen: string;
  reaction: string | null;
  severity: AllergySeverity;
  status: AllergyStatus;
  recordedAt: Date;
  notes: string | null;
  recordedById: string;
};

export type UpdateAllergyRecordInput = {
  reaction?: string | null;
  severity?: AllergySeverity;
  status?: AllergyStatus;
  notes?: string | null;
};

export async function createAllergyRecord(input: CreateAllergyRecordInput) {
  return prisma.patientAllergy.create({
    data: {
      patientId: input.patientId,
      allergen: input.allergen,
      reaction: input.reaction,
      severity: input.severity,
      status: input.status,
      recordedAt: input.recordedAt,
      notes: input.notes,
      recordedById: input.recordedById,
    },
    include: allergyInclude,
  });
}

export async function findAllergyByIdInFacilities(
  allergyId: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.patientAllergy.findFirst({
    where: {
      id: allergyId,
      deletedAt: null,
      patient: { registeredFacilityId: { in: facilityIds } },
    },
    include: allergyInclude,
  });
}

export async function findAllergiesForPatientPaged(input: {
  patientId: string;
  facilityIds: string[];
  status?: AllergyStatus | undefined;
  skip: number;
  take: number;
}) {
  type ListItem = Prisma.PatientAllergyGetPayload<{ include: typeof allergyInclude }>;
  if (input.facilityIds.length === 0) {
    return { total: 0, items: [] as ListItem[] };
  }

  const where: Prisma.PatientAllergyWhereInput = {
    patientId: input.patientId,
    deletedAt: null,
    ...(input.status ? { status: input.status } : {}),
    patient: { registeredFacilityId: { in: input.facilityIds } },
  };

  const [total, items] = await prisma.$transaction([
    prisma.patientAllergy.count({ where }),
    prisma.patientAllergy.findMany({
      where,
      include: allergyInclude,
      orderBy: [
        { status: "asc" },
        { recordedAt: "desc" },
        { createdAt: "desc" },
      ],
      skip: input.skip,
      take: input.take,
    }),
  ]);

  return { total, items };
}

export async function updateAllergyRecord(
  allergyId: string,
  data: UpdateAllergyRecordInput,
) {
  const updateData: Prisma.PatientAllergyUpdateInput = {};
  if (data.reaction !== undefined) updateData.reaction = data.reaction;
  if (data.severity !== undefined) updateData.severity = data.severity;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.notes !== undefined) updateData.notes = data.notes;

  return prisma.patientAllergy.update({
    where: { id: allergyId },
    data: updateData,
    include: allergyInclude,
  });
}
