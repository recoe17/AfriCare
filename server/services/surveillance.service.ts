import { PERMISSIONS } from "@/lib/auth/constants";
import {
  SIGNAL_LABEL,
  SURVEILLANCE_APPROVAL,
  isoDate,
  observationWindow,
  rulesFor,
  thresholdReached,
  utcDate,
  type SurveillanceDiseaseId,
} from "@/lib/surveillance/rules";
import { periodBounds } from "@/lib/dashboard/period";
import type {
  CreateSurveillanceCaseInput,
  EvaluateSurveillanceInput,
  ListSurveillanceAlertsQuery,
  ListSurveillanceCasesQuery,
  ReviewAlertInput,
  UpdateSurveillanceCaseInput,
} from "@/lib/validation/surveillance";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import {
  countEligibleCases,
  createSurveillanceAlertRecord,
  createSurveillanceCaseRecord,
  facilityGeography,
  findActiveSignal,
  findSurveillanceAlertInScope,
  findSurveillanceCaseInScope,
  listSurveillanceAlerts,
  listSurveillanceCases,
  updateSurveillanceAlertRecord,
  updateSurveillanceCaseRecord,
} from "@/server/repositories/surveillance.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";

function parseDate(value: string, field: string) {
  const parsed = utcDate(new Date(`${value}T00:00:00.000Z`));
  if (Number.isNaN(parsed.getTime()) || isoDate(parsed) !== value) {
    throw new SurveillanceServiceError(`Invalid ${field}.`, 400, "SURVEILLANCE_INVALID_DATE");
  }
  return parsed;
}

function todayUtc() {
  return utcDate(new Date());
}

async function geographyFor(user: AuthenticatedUser) {
  const facilityIds = authorizedFacilityIds(user);
  const facilities = await facilityGeography(facilityIds);
  const districtIds = [...new Set(facilities.map((facility) => facility.districtId))];
  const provinceIds = [...new Set(facilities.map((facility) => facility.district.provinceId))];
  return { facilityIds, facilities, districtIds, provinceIds };
}

function caseScope(districtIds: string[], facilityIds: string[]) {
  return {
    OR: [{ facilityId: { in: facilityIds } }, { districtId: { in: districtIds } }],
  };
}

function alertScope(districtIds: string[], provinceIds: string[]) {
  return {
    OR: [{ districtId: { in: districtIds } }, { provinceId: { in: provinceIds } }],
  };
}

function toCaseDto(record: {
  id: string;
  disease: string;
  caseClassification: string;
  status: string;
  patientId: string | null;
  facilityId: string;
  districtId: string;
  provinceId: string;
  reportDate: Date;
  onsetDate: Date | null;
  notes: string | null;
  createdAt: Date;
  facility: { id: string; code: string; name: string };
  district: { id: string; code: string; name: string };
  province: { id: string; code: string; name: string };
  patient: { id: string; firstName: string; surname: string } | null;
  reportedBy: { id: string; firstName: string; lastName: string } | null;
}) {
  return {
    id: record.id,
    disease: record.disease,
    caseClassification: record.caseClassification,
    status: record.status,
    patientId: record.patientId,
    facilityId: record.facilityId,
    districtId: record.districtId,
    provinceId: record.provinceId,
    reportDate: isoDate(record.reportDate),
    onsetDate: record.onsetDate ? isoDate(record.onsetDate) : null,
    notes: record.notes,
    facility: record.facility,
    district: record.district,
    province: record.province,
    patient: record.patient,
    reportedBy: record.reportedBy,
    createdAt: record.createdAt.toISOString(),
    boundary:
      "Recorded surveillance case. This is not an automatic diagnosis or a confirmed outbreak.",
  };
}

function toAlertDto(record: {
  id: string;
  disease: string;
  geoLevel: string;
  facilityId: string | null;
  districtId: string | null;
  provinceId: string | null;
  alertLevel: string;
  triggerReason: string;
  observedCaseCount: number;
  thresholdValue: number;
  detectedAt: Date;
  status: string;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  metadata: unknown;
  district: { id: string; code: string; name: string } | null;
  province: { id: string; code: string; name: string } | null;
  acknowledgedBy: { id: string; firstName: string; lastName: string } | null;
}) {
  return {
    id: record.id,
    disease: record.disease,
    geoLevel: record.geoLevel,
    facilityId: record.facilityId,
    districtId: record.districtId,
    provinceId: record.provinceId,
    alertLevel: record.alertLevel,
    triggerReason: record.triggerReason,
    observedCaseCount: record.observedCaseCount,
    thresholdValue: record.thresholdValue,
    detectedAt: record.detectedAt.toISOString(),
    status: record.status,
    acknowledgedAt: record.acknowledgedAt?.toISOString() ?? null,
    resolvedAt: record.resolvedAt?.toISOString() ?? null,
    metadata: record.metadata,
    district: record.district,
    province: record.province,
    acknowledgedBy: record.acknowledgedBy,
    signalLabel: SIGNAL_LABEL,
    approval: SURVEILLANCE_APPROVAL,
  };
}

export async function createSurveillanceCase(
  user: AuthenticatedUser,
  input: CreateSurveillanceCaseInput,
  meta: AuthzMeta = {},
) {
  const reportDate = parseDate(input.reportDate, "report date");
  if (reportDate > todayUtc()) {
    throw new SurveillanceServiceError(
      "Report date cannot be in the future.",
      400,
      "SURVEILLANCE_INVALID_DATE",
    );
  }
  const onsetDate = input.onsetDate ? parseDate(input.onsetDate, "onset date") : null;
  if (onsetDate && onsetDate > reportDate) {
    throw new SurveillanceServiceError(
      "Onset date cannot be after the report date.",
      400,
      "SURVEILLANCE_INVALID_DATE",
    );
  }

  const geo = await geographyFor(user);
  const facility = geo.facilities.find((item) => item.id === input.facilityId);
  if (!facility) {
    throw new SurveillanceServiceError("Facility not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  await requirePermissionInFacility(user, PERMISSIONS.SURVEILLANCE_CREATE, facility.id, meta);

  if (input.patientId) {
    const patient = await findPatientByIdInFacilities(input.patientId, geo.facilityIds);
    if (!patient) {
      throw new SurveillanceServiceError("Patient not found.", 404, "SURVEILLANCE_NOT_FOUND");
    }
  }

  const created = await createSurveillanceCaseRecord({
    disease: input.disease,
    caseClassification: input.caseClassification ?? "SUSPECTED",
    status: "OPEN",
    ...(input.patientId ? { patient: { connect: { id: input.patientId } } } : {}),
    facility: { connect: { id: facility.id } },
    district: { connect: { id: facility.districtId } },
    province: { connect: { id: facility.district.provinceId } },
    reportDate,
    onsetDate,
    notes: input.notes?.trim() || null,
    reportedBy: { connect: { id: user.id } },
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "surveillance_case.create",
    entityType: "SurveillanceCase",
    entityId: created.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { disease: created.disease, facilityId: created.facilityId },
  });

  return { case: toCaseDto(created) };
}

export async function listSurveillanceCasePage(
  user: AuthenticatedUser,
  query: ListSurveillanceCasesQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.SURVEILLANCE_READ, meta);
  const geo = await geographyFor(user);
  if (query.facilityId && !geo.facilityIds.includes(query.facilityId)) {
    throw new SurveillanceServiceError("Surveillance case not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  if (query.districtId && !geo.districtIds.includes(query.districtId)) {
    throw new SurveillanceServiceError("Surveillance case not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  if (query.provinceId && !geo.provinceIds.includes(query.provinceId)) {
    throw new SurveillanceServiceError("Surveillance case not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  const from = query.from ? parseDate(query.from, "from date") : undefined;
  const to = query.to ? parseDate(query.to, "to date") : undefined;
  if (from && to && from > to) {
    throw new SurveillanceServiceError("Date range is invalid.", 400, "SURVEILLANCE_INVALID_DATE");
  }

  const { total, items } = await listSurveillanceCases({
    where: {
      ...caseScope(geo.districtIds, geo.facilityIds),
      ...(query.disease ? { disease: query.disease } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.facilityId ? { facilityId: query.facilityId } : {}),
      ...(query.districtId ? { districtId: query.districtId } : {}),
      ...(query.provinceId ? { provinceId: query.provinceId } : {}),
      ...(from || to
        ? { reportDate: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {}),
    },
    skip: (query.page - 1) * query.pageSize,
    take: query.pageSize,
  });
  return {
    items: items.map((item) => toCaseDto(item)),
    page: query.page,
    pageSize: query.pageSize,
    total,
    approval: SURVEILLANCE_APPROVAL,
  };
}

export async function getSurveillanceCase(
  user: AuthenticatedUser,
  id: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.SURVEILLANCE_READ, meta);
  const geo = await geographyFor(user);
  const found = await findSurveillanceCaseInScope(id, caseScope(geo.districtIds, geo.facilityIds));
  if (!found) {
    throw new SurveillanceServiceError("Surveillance case not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  return { case: toCaseDto(found) };
}

export async function updateSurveillanceCase(
  user: AuthenticatedUser,
  id: string,
  input: UpdateSurveillanceCaseInput,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.SURVEILLANCE_CREATE, meta);
  const geo = await geographyFor(user);
  const found = await findSurveillanceCaseInScope(id, caseScope(geo.districtIds, geo.facilityIds));
  if (!found) {
    throw new SurveillanceServiceError("Surveillance case not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  await requirePermissionInFacility(user, PERMISSIONS.SURVEILLANCE_CREATE, found.facilityId, meta);
  const onsetDate =
    input.onsetDate === undefined
      ? undefined
      : input.onsetDate
        ? parseDate(input.onsetDate, "onset date")
        : null;
  if (onsetDate && onsetDate > utcDate(found.reportDate)) {
    throw new SurveillanceServiceError(
      "Onset date cannot be after the report date.",
      400,
      "SURVEILLANCE_INVALID_DATE",
    );
  }
  const updated = await updateSurveillanceCaseRecord(found.id, {
    ...(input.caseClassification ? { caseClassification: input.caseClassification } : {}),
    ...(input.status ? { status: input.status } : {}),
    ...(onsetDate !== undefined ? { onsetDate } : {}),
    ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
  });
  await recordAuditEvent({
    actorUserId: user.id,
    action: "surveillance_case.update",
    entityType: "SurveillanceCase",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { status: updated.status, caseClassification: updated.caseClassification },
  });
  return { case: toCaseDto(updated) };
}

export async function evaluateSurveillance(
  user: AuthenticatedUser,
  input: EvaluateSurveillanceInput,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.SURVEILLANCE_CREATE, meta);
  const geo = await geographyFor(user);
  const asOf = input.asOf ? parseDate(input.asOf, "as of date") : todayUtc();
  if (asOf > todayUtc()) {
    throw new SurveillanceServiceError("Evaluation date cannot be in the future.", 400, "SURVEILLANCE_INVALID_DATE");
  }
  const rules = rulesFor(input.disease as SurveillanceDiseaseId | undefined);
  const results = [];

  for (const rule of rules) {
    const { start, end } = observationWindow(asOf, rule.windowDays);
    const areas =
      rule.geoLevel === "DISTRICT"
        ? geo.districtIds.map((id) => ({ districtId: id, provinceId: null as string | null }))
        : geo.provinceIds.map((id) => ({ districtId: null as string | null, provinceId: id }));

    for (const area of areas) {
      const observedCaseCount = await countEligibleCases({
        disease: rule.disease,
        from: start,
        to: end,
        ...(area.districtId ? { districtId: area.districtId } : {}),
        ...(area.provinceId ? { provinceId: area.provinceId } : {}),
      });
      const triggered = thresholdReached(observedCaseCount, rule.threshold);
      if (!triggered) {
        results.push({
          ruleId: rule.id,
          disease: rule.disease,
          geoLevel: rule.geoLevel,
          districtId: area.districtId,
          provinceId: area.provinceId,
          observedCaseCount,
          threshold: rule.threshold,
          triggered: false,
          alert: null,
        });
        continue;
      }
      const windowStart = isoDate(start);
      const windowEnd = isoDate(end);
      const existing = await findActiveSignal({
        disease: rule.disease,
        geoLevel: rule.geoLevel,
        districtId: area.districtId,
        provinceId: area.provinceId,
        ruleId: rule.id,
        windowStart,
        windowEnd,
        threshold: rule.threshold,
      });
      const alert =
        existing ??
        (await createSurveillanceAlertRecord({
          disease: rule.disease,
          geoLevel: rule.geoLevel,
          ...(area.districtId ? { district: { connect: { id: area.districtId } } } : {}),
          ...(area.provinceId ? { province: { connect: { id: area.provinceId } } } : {}),
          alertLevel: rule.alertLevel,
          triggerReason: SIGNAL_LABEL,
          observedCaseCount,
          thresholdValue: rule.threshold,
          status: "ACTIVE",
          metadata: {
            ruleId: rule.id,
            windowStart,
            windowEnd,
            windowDays: rule.windowDays,
            provisional: true,
            approval: SURVEILLANCE_APPROVAL,
            signalLabel: SIGNAL_LABEL,
          },
        }));
      if (!existing) {
        await recordAuditEvent({
          actorUserId: user.id,
          action: "surveillance_alert.generate",
          entityType: "SurveillanceAlert",
          entityId: alert.id,
          outcome: "SUCCESS",
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            ruleId: rule.id,
            disease: rule.disease,
            observedCaseCount,
            threshold: rule.threshold,
          },
        });
      }
      results.push({
        ruleId: rule.id,
        disease: rule.disease,
        geoLevel: rule.geoLevel,
        districtId: area.districtId,
        provinceId: area.provinceId,
        observedCaseCount,
        threshold: rule.threshold,
        triggered: true,
        duplicate: Boolean(existing),
        alert: toAlertDto(alert),
      });
    }
  }

  return { asOf: isoDate(asOf), approval: SURVEILLANCE_APPROVAL, signalLabel: SIGNAL_LABEL, results };
}

export async function listSurveillanceAlertPage(
  user: AuthenticatedUser,
  query: ListSurveillanceAlertsQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.SURVEILLANCE_READ, meta);
  const geo = await geographyFor(user);
  const from = query.from ? parseDate(query.from, "from date") : undefined;
  const to = query.to ? parseDate(query.to, "to date") : undefined;
  if (from && to && from > to) {
    throw new SurveillanceServiceError("Date range is invalid.", 400, "SURVEILLANCE_INVALID_DATE");
  }
  const detectedAt =
    from || to
      ? {
          ...(from ? { gte: from } : {}),
          ...(to ? { lte: periodBounds(to, to).end } : {}),
        }
      : undefined;
  const { total, items } = await listSurveillanceAlerts({
    where: {
      ...alertScope(geo.districtIds, geo.provinceIds),
      ...(query.disease ? { disease: query.disease } : {}),
      ...(detectedAt ? { detectedAt } : {}),
    },
    skip: (query.page - 1) * query.pageSize,
    take: query.pageSize,
  });
  return {
    items: items.map((item) => toAlertDto(item)),
    page: query.page,
    pageSize: query.pageSize,
    total,
    signalLabel: SIGNAL_LABEL,
    approval: SURVEILLANCE_APPROVAL,
  };
}

export async function getSurveillanceAlert(
  user: AuthenticatedUser,
  id: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.SURVEILLANCE_READ, meta);
  const geo = await geographyFor(user);
  const found = await findSurveillanceAlertInScope(id, alertScope(geo.districtIds, geo.provinceIds));
  if (!found) {
    throw new SurveillanceServiceError("Surveillance alert not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  const metadata = (found.metadata ?? {}) as { windowStart?: string; windowEnd?: string };
  const related = await listSurveillanceCases({
    where: {
      disease: found.disease,
      caseClassification: { not: "DISCARDED" },
      ...(found.districtId ? { districtId: found.districtId } : {}),
      ...(found.provinceId && !found.districtId ? { provinceId: found.provinceId } : {}),
      ...(metadata.windowStart && metadata.windowEnd
        ? {
            reportDate: {
              gte: parseDate(metadata.windowStart, "window start"),
              lte: parseDate(metadata.windowEnd, "window end"),
            },
          }
        : {}),
      ...caseScope(geo.districtIds, geo.facilityIds),
    },
    skip: 0,
    take: 50,
  });
  return {
    alert: toAlertDto(found),
    cases: related.items.map((item) => toCaseDto(item)),
    signalLabel: SIGNAL_LABEL,
  };
}

export async function reviewSurveillanceAlert(
  user: AuthenticatedUser,
  id: string,
  input: ReviewAlertInput,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.SURVEILLANCE_CREATE, meta);
  const geo = await geographyFor(user);
  const found = await findSurveillanceAlertInScope(id, alertScope(geo.districtIds, geo.provinceIds));
  if (!found) {
    throw new SurveillanceServiceError("Surveillance alert not found.", 404, "SURVEILLANCE_NOT_FOUND");
  }
  const now = new Date();
  const updated = await updateSurveillanceAlertRecord(found.id, {
    status: input.action === "ACKNOWLEDGE" ? "ACKNOWLEDGED" : input.action === "RESOLVE" ? "RESOLVED" : "DISMISSED",
    acknowledgedBy: { connect: { id: user.id } },
    acknowledgedAt: now,
    ...(input.action === "ACKNOWLEDGE" ? {} : { resolvedAt: now }),
  });
  await recordAuditEvent({
    actorUserId: user.id,
    action: "surveillance_alert.review",
    entityType: "SurveillanceAlert",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { action: input.action, status: updated.status },
  });
  return { alert: toAlertDto(updated), signalLabel: SIGNAL_LABEL };
}
