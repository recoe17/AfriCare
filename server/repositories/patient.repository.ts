import { Prisma, type IdentifierType, type Sex } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { DEMO_SCORABLE_PREFIX } from "@/lib/risk/demo-scorable-chart";

export type PatientListFilters = {
  facilityIds: string[];
  facilityId?: string | undefined;
  status: "active" | "inactive" | "all";
  scoring?: "all" | "ready" | "missing" | undefined;
  q?: string | undefined;
  skip: number;
  take: number;
};

const listSelect = {
  id: true,
  firstName: true,
  middleName: true,
  surname: true,
  dateOfBirth: true,
  sex: true,
  isActive: true,
  researchCodedFeatures: true,
  registeredFacilityId: true,
  createdAt: true,
  registeredFacility: {
    select: { id: true, code: true, name: true },
  },
  identifiers: {
    where: { identifierType: "FACILITY_MRN" as IdentifierType },
    select: {
      id: true,
      identifierType: true,
      identifierValue: true,
      facilityId: true,
      isPrimary: true,
    },
    take: 3,
  },
} satisfies Prisma.PatientSelect;

const detailInclude = {
  registeredFacility: {
    select: { id: true, code: true, name: true },
  },
  createdBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  identifiers: {
    orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }],
    select: {
      id: true,
      identifierType: true,
      identifierValue: true,
      facilityId: true,
      isPrimary: true,
      issuedAt: true,
      createdAt: true,
      facility: { select: { id: true, code: true, name: true } },
    },
  },
} satisfies Prisma.PatientInclude;

function statusWhere(
  status: PatientListFilters["status"],
): Prisma.PatientWhereInput {
  if (status === "active") return { isActive: true, deletedAt: null };
  if (status === "inactive") return { OR: [{ isActive: false }, { deletedAt: { not: null } }] };
  return {};
}

function scoringWhere(scoring: PatientListFilters["scoring"]): Prisma.PatientWhereInput {
  const ready = {
    OR: [
      { identifiers: { some: { identifierValue: { startsWith: DEMO_SCORABLE_PREFIX } } } },
      { researchCodedFeatures: { not: Prisma.DbNull } },
    ],
  };
  if (scoring === "ready") return ready;
  if (scoring === "missing") return { NOT: ready };
  return {};
}

function searchWhere(q: string): Prisma.PatientWhereInput {
  return {
    OR: [
      { surname: { contains: q, mode: "insensitive" } },
      { firstName: { contains: q, mode: "insensitive" } },
      { middleName: { contains: q, mode: "insensitive" } },
      {
        identifiers: {
          some: {
            identifierValue: { contains: q, mode: "insensitive" },
            identifierType: { in: ["FACILITY_MRN", "NATIONAL_ID", "OTHER"] },
          },
        },
      },
    ],
  };
}

export async function findPatientsPaged(filters: PatientListFilters) {
  const facilityScope =
    filters.facilityId && filters.facilityIds.includes(filters.facilityId)
      ? { registeredFacilityId: filters.facilityId }
      : { registeredFacilityId: { in: filters.facilityIds } };

  const where: Prisma.PatientWhereInput = {
    AND: [
      facilityScope,
      statusWhere(filters.status),
      scoringWhere(filters.scoring),
      ...(filters.q ? [searchWhere(filters.q)] : []),
    ],
  };

  const [total, items] = await prisma.$transaction([
    prisma.patient.count({ where }),
    prisma.patient.findMany({
      where,
      select: listSelect,
      orderBy: [{ surname: "asc" }, { firstName: "asc" }, { createdAt: "desc" }],
      skip: filters.skip,
      take: filters.take,
    }),
  ]);

  return { total, items };
}

export async function findPatientByIdInFacilities(patientId: string, facilityIds: string[]) {
  return prisma.patient.findFirst({
    where: {
      id: patientId,
      registeredFacilityId: { in: facilityIds },
    },
    include: detailInclude,
  });
}

export async function createPatientWithIdentifiers(input: {
  data: {
    registeredFacilityId: string;
    firstName: string;
    middleName?: string | null | undefined;
    surname: string;
    dateOfBirth: Date;
    sex: Sex;
    phone?: string | null | undefined;
    email?: string | null | undefined;
    addressLine?: string | null | undefined;
    cityOrVillage?: string | null | undefined;
    emergencyContactName?: string | null | undefined;
    emergencyContactPhone?: string | null | undefined;
    createdById: string;
  };
  identifiers: Array<{
    identifierType: IdentifierType;
    identifierValue: string;
    facilityId?: string | null | undefined;
    isPrimary?: boolean | undefined;
  }>;
}) {
  return prisma.$transaction(async (tx) => {
    const patient = await tx.patient.create({
      data: {
        registeredFacilityId: input.data.registeredFacilityId,
        firstName: input.data.firstName,
        middleName: input.data.middleName ?? null,
        surname: input.data.surname,
        dateOfBirth: input.data.dateOfBirth,
        sex: input.data.sex,
        phone: input.data.phone ?? null,
        email: input.data.email ?? null,
        addressLine: input.data.addressLine ?? null,
        cityOrVillage: input.data.cityOrVillage ?? null,
        emergencyContactName: input.data.emergencyContactName ?? null,
        emergencyContactPhone: input.data.emergencyContactPhone ?? null,
        createdById: input.data.createdById,
        isActive: true,
      },
    });

    for (const identifier of input.identifiers) {
      await tx.patientIdentifier.create({
        data: {
          patientId: patient.id,
          identifierType: identifier.identifierType,
          identifierValue: identifier.identifierValue,
          facilityId: identifier.facilityId ?? null,
          isPrimary: identifier.isPrimary ?? false,
        },
      });
    }

    return tx.patient.findFirstOrThrow({
      where: { id: patient.id },
      include: detailInclude,
    });
  });
}

export async function updatePatientDemographics(
  patientId: string,
  facilityIds: string[],
  data: Prisma.PatientUpdateInput,
) {
  const existing = await prisma.patient.findFirst({
    where: { id: patientId, registeredFacilityId: { in: facilityIds } },
    select: { id: true },
  });
  if (!existing) return null;

  return prisma.patient.update({
    where: { id: patientId },
    data,
    include: detailInclude,
  });
}

export async function softDeactivatePatient(patientId: string, facilityIds: string[]) {
  const existing = await prisma.patient.findFirst({
    where: { id: patientId, registeredFacilityId: { in: facilityIds } },
    select: { id: true },
  });
  if (!existing) return null;

  return prisma.patient.update({
    where: { id: patientId },
    data: {
      isActive: false,
      deletedAt: new Date(),
    },
    include: detailInclude,
  });
}

export async function reactivatePatient(patientId: string, facilityIds: string[]) {
  const existing = await prisma.patient.findFirst({
    where: { id: patientId, registeredFacilityId: { in: facilityIds } },
    select: { id: true },
  });
  if (!existing) return null;

  return prisma.patient.update({
    where: { id: patientId },
    data: {
      isActive: true,
      deletedAt: null,
    },
    include: detailInclude,
  });
}

export async function addPatientIdentifier(
  patientId: string,
  facilityIds: string[],
  data: {
    identifierType: IdentifierType;
    identifierValue: string;
    facilityId?: string | null | undefined;
    isPrimary?: boolean | undefined;
    issuedAt?: Date | null | undefined;
  },
) {
  const patient = await prisma.patient.findFirst({
    where: { id: patientId, registeredFacilityId: { in: facilityIds } },
    select: { id: true, registeredFacilityId: true },
  });
  if (!patient) return null;

  const created = await prisma.patientIdentifier.create({
    data: {
      patientId,
      identifierType: data.identifierType,
      identifierValue: data.identifierValue,
      facilityId: data.facilityId ?? null,
      isPrimary: data.isPrimary ?? false,
      issuedAt: data.issuedAt ?? null,
    },
  });

  return created;
}

export async function getFacilityCode(facilityId: string): Promise<string | null> {
  const facility = await prisma.facility.findUnique({
    where: { id: facilityId },
    select: { code: true, isActive: true },
  });
  if (!facility || !facility.isActive) return null;
  return facility.code;
}

export async function saveResearchCodedFeatures(
  patientId: string,
  facilityIds: string[],
  features: Prisma.InputJsonValue,
) {
  const existing = await prisma.patient.findFirst({
    where: { id: patientId, registeredFacilityId: { in: facilityIds } },
    select: { id: true },
  });
  if (!existing) return null;
  return prisma.patient.update({
    where: { id: patientId },
    data: { researchCodedFeatures: features },
    include: detailInclude,
  });
}

export async function mrnExistsAtFacility(facilityId: string, identifierValue: string) {
  const existing = await prisma.patientIdentifier.findFirst({
    where: {
      facilityId,
      identifierType: "FACILITY_MRN",
      identifierValue,
    },
    select: { id: true },
  });
  return Boolean(existing);
}
