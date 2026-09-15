import type { EncounterStatus, EncounterType, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

const userBriefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} satisfies Prisma.UserSelect;

const facilityBriefSelect = {
  id: true,
  code: true,
  name: true,
} satisfies Prisma.FacilitySelect;

const patientBriefSelect = {
  id: true,
  firstName: true,
  middleName: true,
  surname: true,
  dateOfBirth: true,
  sex: true,
  registeredFacilityId: true,
  isActive: true,
} satisfies Prisma.PatientSelect;

const encounterDetailInclude = {
  facility: { select: facilityBriefSelect },
  attendingUser: { select: userBriefSelect },
  createdBy: { select: userBriefSelect },
  patient: { select: patientBriefSelect },
} satisfies Prisma.EncounterInclude;

const encounterListInclude = {
  facility: { select: facilityBriefSelect },
  attendingUser: { select: userBriefSelect },
} satisfies Prisma.EncounterInclude;

export type CreateEncounterRecordInput = {
  patientId: string;
  facilityId: string;
  attendingUserId: string | null;
  encounterType: EncounterType;
  encounterAt: Date;
  chiefComplaint: string | null;
  clinicalNotes: string | null;
  status: EncounterStatus;
  createdById: string;
};

export type UpdateEncounterRecordInput = {
  encounterType?: EncounterType;
  encounterAt?: Date;
  chiefComplaint?: string | null;
  clinicalNotes?: string | null;
  attendingUserId?: string | null;
  status?: EncounterStatus;
};

export async function createEncounterRecord(input: CreateEncounterRecordInput) {
  return prisma.encounter.create({
    data: {
      patientId: input.patientId,
      facilityId: input.facilityId,
      attendingUserId: input.attendingUserId,
      encounterType: input.encounterType,
      encounterAt: input.encounterAt,
      chiefComplaint: input.chiefComplaint,
      clinicalNotes: input.clinicalNotes,
      status: input.status,
      createdById: input.createdById,
    },
    include: encounterDetailInclude,
  });
}

export async function findEncounterByIdInFacilities(
  encounterId: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.encounter.findFirst({
    where: {
      id: encounterId,
      deletedAt: null,
      facilityId: { in: facilityIds },
      patient: { registeredFacilityId: { in: facilityIds } },
    },
    include: encounterDetailInclude,
  });
}

export async function findEncountersForPatientPaged(input: {
  patientId: string;
  facilityIds: string[];
  status?: EncounterStatus | undefined;
  skip: number;
  take: number;
}) {
  type ListItem = Prisma.EncounterGetPayload<{ include: typeof encounterListInclude }>;

  if (input.facilityIds.length === 0) {
    return { total: 0, items: [] as ListItem[] };
  }

  const where: Prisma.EncounterWhereInput = {
    patientId: input.patientId,
    deletedAt: null,
    facilityId: { in: input.facilityIds },
    ...(input.status ? { status: input.status } : {}),
  };

  const [total, items] = await prisma.$transaction([
    prisma.encounter.count({ where }),
    prisma.encounter.findMany({
      where,
      include: encounterListInclude,
      orderBy: [{ encounterAt: "desc" }, { createdAt: "desc" }],
      skip: input.skip,
      take: input.take,
    }),
  ]);

  return { total, items };
}

export async function updateEncounterRecord(
  encounterId: string,
  data: UpdateEncounterRecordInput,
) {
  const updateData: Prisma.EncounterUpdateInput = {};
  if (data.encounterType !== undefined) updateData.encounterType = data.encounterType;
  if (data.encounterAt !== undefined) updateData.encounterAt = data.encounterAt;
  if (data.chiefComplaint !== undefined) updateData.chiefComplaint = data.chiefComplaint;
  if (data.clinicalNotes !== undefined) updateData.clinicalNotes = data.clinicalNotes;
  if (data.attendingUserId !== undefined) {
    updateData.attendingUser =
      data.attendingUserId === null
        ? { disconnect: true }
        : { connect: { id: data.attendingUserId } };
  }
  if (data.status !== undefined) updateData.status = data.status;

  return prisma.encounter.update({
    where: { id: encounterId },
    data: updateData,
    include: encounterDetailInclude,
  });
}

export async function setEncounterStatus(
  encounterId: string,
  status: EncounterStatus,
) {
  return prisma.encounter.update({
    where: { id: encounterId },
    data: { status },
    include: encounterDetailInclude,
  });
}

/** Facility-scoped encounter lookup for clinical child records (vitals, diagnoses, meds). */
export async function findEncounterForClinicalChild(
  encounterId: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.encounter.findFirst({
    where: {
      id: encounterId,
      deletedAt: null,
      facilityId: { in: facilityIds },
      patient: { registeredFacilityId: { in: facilityIds } },
    },
    select: {
      id: true,
      patientId: true,
      facilityId: true,
      status: true,
      deletedAt: true,
      patient: {
        select: {
          id: true,
          isActive: true,
          deletedAt: true,
          registeredFacilityId: true,
        },
      },
    },
  });
}
