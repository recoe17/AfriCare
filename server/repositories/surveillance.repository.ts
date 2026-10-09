import type { Prisma, SurveillanceDisease } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

const caseInclude = {
  facility: { select: { id: true, code: true, name: true, districtId: true } },
  district: { select: { id: true, code: true, name: true, provinceId: true } },
  province: { select: { id: true, code: true, name: true } },
  patient: { select: { id: true, firstName: true, surname: true, registeredFacilityId: true } },
  reportedBy: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.SurveillanceCaseInclude;

export async function facilityGeography(facilityIds: string[]) {
  if (facilityIds.length === 0) return [];
  return prisma.facility.findMany({
    where: { id: { in: facilityIds }, isActive: true },
    select: {
      id: true,
      districtId: true,
      district: { select: { id: true, provinceId: true } },
    },
  });
}

export async function createSurveillanceCaseRecord(data: Prisma.SurveillanceCaseCreateInput) {
  return prisma.surveillanceCase.create({ data, include: caseInclude });
}

export async function findSurveillanceCaseInScope(id: string, scope: Prisma.SurveillanceCaseWhereInput) {
  return prisma.surveillanceCase.findFirst({
    where: { id, deletedAt: null, AND: [scope] },
    include: caseInclude,
  });
}

export async function updateSurveillanceCaseRecord(
  id: string,
  data: Prisma.SurveillanceCaseUpdateInput,
) {
  return prisma.surveillanceCase.update({ where: { id }, data, include: caseInclude });
}

export async function listSurveillanceCases(input: {
  where: Prisma.SurveillanceCaseWhereInput;
  skip: number;
  take: number;
}) {
  const where = { deletedAt: null, AND: [input.where] };
  const [total, items] = await prisma.$transaction([
    prisma.surveillanceCase.count({ where }),
    prisma.surveillanceCase.findMany({
      where,
      orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
      skip: input.skip,
      take: input.take,
      include: caseInclude,
    }),
  ]);
  return { total, items };
}

export async function countEligibleCases(input: {
  disease: SurveillanceDisease;
  from: Date;
  to: Date;
  districtId?: string;
  provinceId?: string;
}) {
  return prisma.surveillanceCase.count({
    where: {
      deletedAt: null,
      disease: input.disease,
      caseClassification: { not: "DISCARDED" },
      reportDate: { gte: input.from, lte: input.to },
      ...(input.districtId ? { districtId: input.districtId } : {}),
      ...(input.provinceId ? { provinceId: input.provinceId } : {}),
    },
  });
}

const alertInclude = {
  facility: { select: { id: true, code: true, name: true } },
  district: { select: { id: true, code: true, name: true } },
  province: { select: { id: true, code: true, name: true } },
  acknowledgedBy: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.SurveillanceAlertInclude;

export async function findActiveSignal(input: {
  disease: SurveillanceDisease;
  geoLevel: "DISTRICT" | "PROVINCE";
  districtId?: string | null;
  provinceId?: string | null;
  ruleId: string;
  windowStart: string;
  windowEnd: string;
  threshold: number;
}) {
  return prisma.surveillanceAlert.findFirst({
    where: {
      disease: input.disease,
      geoLevel: input.geoLevel,
      districtId: input.districtId ?? null,
      provinceId: input.provinceId ?? null,
      thresholdValue: input.threshold,
      status: { in: ["ACTIVE", "ACKNOWLEDGED"] },
      AND: [
        { metadata: { path: ["ruleId"], equals: input.ruleId } },
        { metadata: { path: ["windowStart"], equals: input.windowStart } },
        { metadata: { path: ["windowEnd"], equals: input.windowEnd } },
      ],
    },
    include: alertInclude,
  });
}

export async function createSurveillanceAlertRecord(data: Prisma.SurveillanceAlertCreateInput) {
  return prisma.surveillanceAlert.create({ data, include: alertInclude });
}

export async function findSurveillanceAlertInScope(id: string, scope: Prisma.SurveillanceAlertWhereInput) {
  return prisma.surveillanceAlert.findFirst({
    where: { id, AND: [scope] },
    include: alertInclude,
  });
}

export async function listSurveillanceAlerts(input: {
  where: Prisma.SurveillanceAlertWhereInput;
  skip: number;
  take: number;
}) {
  const [total, items] = await prisma.$transaction([
    prisma.surveillanceAlert.count({ where: input.where }),
    prisma.surveillanceAlert.findMany({
      where: input.where,
      orderBy: { detectedAt: "desc" },
      skip: input.skip,
      take: input.take,
      include: alertInclude,
    }),
  ]);
  return { total, items };
}

export async function updateSurveillanceAlertRecord(
  id: string,
  data: Prisma.SurveillanceAlertUpdateInput,
) {
  return prisma.surveillanceAlert.update({ where: { id }, data, include: alertInclude });
}
