import type { Prisma } from "@prisma/client";
import { Prisma as PrismaNS } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

const userBriefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} satisfies Prisma.UserSelect;

const vitalInclude = {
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
} satisfies Prisma.VitalSignInclude;

export type CreateVitalSignRecordInput = {
  encounterId: string;
  patientId: string;
  recordedAt: Date;
  systolicBp: number | null;
  diastolicBp: number | null;
  heartRate: number | null;
  respiratoryRate: number | null;
  temperatureC: number | null;
  oxygenSaturation: number | null;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  recordedById: string;
};

function toDecimal(value: number | null): PrismaNS.Decimal | null {
  if (value === null) return null;
  return new PrismaNS.Decimal(value);
}

export async function createVitalSignRecord(input: CreateVitalSignRecordInput) {
  return prisma.vitalSign.create({
    data: {
      encounterId: input.encounterId,
      patientId: input.patientId,
      recordedAt: input.recordedAt,
      systolicBp: input.systolicBp,
      diastolicBp: input.diastolicBp,
      heartRate: input.heartRate,
      respiratoryRate: input.respiratoryRate,
      temperatureC: toDecimal(input.temperatureC),
      oxygenSaturation: toDecimal(input.oxygenSaturation),
      heightCm: toDecimal(input.heightCm),
      weightKg: toDecimal(input.weightKg),
      bmi: toDecimal(input.bmi),
      recordedById: input.recordedById,
    },
    include: vitalInclude,
  });
}

export async function findVitalSignByIdInFacilities(
  vitalId: string,
  facilityIds: string[],
) {
  if (facilityIds.length === 0) return null;
  return prisma.vitalSign.findFirst({
    where: {
      id: vitalId,
      encounter: {
        facilityId: { in: facilityIds },
        patient: { registeredFacilityId: { in: facilityIds } },
      },
    },
    include: vitalInclude,
  });
}

export async function findVitalsForPatientPaged(input: {
  patientId: string;
  facilityIds: string[];
  encounterId?: string | undefined;
  skip: number;
  take: number;
}) {
  type ListItem = Prisma.VitalSignGetPayload<{ include: typeof vitalInclude }>;
  if (input.facilityIds.length === 0) {
    return { total: 0, items: [] as ListItem[] };
  }

  const where: Prisma.VitalSignWhereInput = {
    patientId: input.patientId,
    ...(input.encounterId ? { encounterId: input.encounterId } : {}),
    encounter: {
      facilityId: { in: input.facilityIds },
    },
  };

  const [total, items] = await prisma.$transaction([
    prisma.vitalSign.count({ where }),
    prisma.vitalSign.findMany({
      where,
      include: vitalInclude,
      orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
      skip: input.skip,
      take: input.take,
    }),
  ]);

  return { total, items };
}

export async function findEncounterForVitalCreate(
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
