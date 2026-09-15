import type { MedicationStatus, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

const userBriefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} satisfies Prisma.UserSelect;

const medicationInclude = {
  prescribedBy: { select: userBriefSelect },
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
} satisfies Prisma.MedicationInclude;

export type CreateMedicationRecordInput = {
  encounterId: string;
  patientId: string;
  medicationName: string;
  dosage: string | null;
  frequency: string | null;
  route: string | null;
  durationText: string | null;
  startDate: Date | null;
  endDate: Date | null;
  status: MedicationStatus;
  notes: string | null;
  prescribedById: string;
};

export async function createMedicationRecord(input: CreateMedicationRecordInput) {
  return prisma.medication.create({
    data: {
      encounterId: input.encounterId,
      patientId: input.patientId,
      medicationName: input.medicationName,
      dosage: input.dosage,
      frequency: input.frequency,
      route: input.route,
      durationText: input.durationText,
      startDate: input.startDate,
      endDate: input.endDate,
      status: input.status,
      notes: input.notes,
      prescribedById: input.prescribedById,
    },
    include: medicationInclude,
  });
}

export async function findMedicationByIdInFacilities(
  medicationId: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.medication.findFirst({
    where: {
      id: medicationId,
      deletedAt: null,
      encounter: {
        facilityId: { in: facilityIds },
        patient: { registeredFacilityId: { in: facilityIds } },
      },
    },
    include: medicationInclude,
  });
}

export async function findMedicationsForPatientPaged(input: {
  patientId: string;
  facilityIds: string[];
  encounterId?: string | undefined;
  status?: MedicationStatus | undefined;
  skip: number;
  take: number;
}) {
  type ListItem = Prisma.MedicationGetPayload<{ include: typeof medicationInclude }>;
  if (input.facilityIds.length === 0) {
    return { total: 0, items: [] as ListItem[] };
  }

  const where: Prisma.MedicationWhereInput = {
    patientId: input.patientId,
    deletedAt: null,
    ...(input.encounterId ? { encounterId: input.encounterId } : {}),
    ...(input.status ? { status: input.status } : {}),
    encounter: { facilityId: { in: input.facilityIds } },
  };

  const [total, items] = await prisma.$transaction([
    prisma.medication.count({ where }),
    prisma.medication.findMany({
      where,
      include: medicationInclude,
      orderBy: [{ createdAt: "desc" }, { startDate: "desc" }],
      skip: input.skip,
      take: input.take,
    }),
  ]);

  return { total, items };
}

export async function updateMedicationStatusRecord(
  medicationId: string,
  status: MedicationStatus,
) {
  return prisma.medication.update({
    where: { id: medicationId },
    data: { status },
    include: medicationInclude,
  });
}
